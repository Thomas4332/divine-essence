"use strict";

(() => {
  const cfg = window.DIVINE_CLIENTES;
  const by = (id) => document.getElementById(id);
  const emailForm = by("conta-email");
  const codigoForm = by("conta-codigo");
  const emailCampos = emailForm.querySelector("fieldset");
  const codigoCampos = codigoForm.querySelector("fieldset");
  const google = by("conta-google");
  const sair = by("conta-sair");
  const status = by("conta-status");
  const callback = new URL(location.pathname, location.origin).href;
  const pkceKey = "divine-essence:cliente:pkce";
  let token, expira, email, ocupado = false;
  // A CSP em meta tag não impede outro site de enquadrar esta página: dentro de um
  // quadro de outra origem o acesso fica desligado (clickjacking).
  const enquadrada = (() => {
    if (window.top === window.self) return false;
    try { return window.top.location.origin !== location.origin; } catch { return true; }
  })();
  const publica = !enquadrada && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg?.url || "")
    && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg?.chavePublicavel || "");
  const emailAtivo = publica && cfg.email === true;
  const googleAtivo = publica && cfg.google === true && !!globalThis.crypto?.subtle;
  const mensagem = (texto) => { status.textContent = texto; };

  function controles() {
    emailCampos.disabled = ocupado || !emailAtivo;
    codigoCampos.disabled = ocupado || !emailAtivo;
    google.disabled = ocupado || !googleAtivo;
    sair.disabled = ocupado;
  }
  if (emailAtivo || googleAtivo) {
    by("conta-indisponivel").hidden = true;
    by("conta-intro").hidden = false;
    by("conta-acesso").hidden = false;
  }
  emailForm.hidden = !emailAtivo;
  by("conta-divisor").hidden = !emailAtivo || !googleAtivo;
  if (emailAtivo) by("conta-email-ajuda").textContent = "Enviaremos um código para criar ou acessar sua conta, sem senha.";
  if (googleAtivo) by("conta-google-ajuda").textContent = "O Google compartilha os dados básicos do perfil para identificar sua conta, sem acesso ao conteúdo do Gmail. O Google pode exibir um aviso de teste.";

  async function api(caminho, dados, sessao) {
    const resposta = await fetch(cfg.url + "/auth/v1/" + caminho, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      // Sem limite, uma rede travada deixaria os botões bloqueados para sempre.
      signal: globalThis.AbortSignal?.timeout?.(15000),
      headers: {
        apikey: cfg.chavePublicavel,
        ...(sessao ? { Authorization: "Bearer " + sessao } : {}),
        "Content-Type": "application/json"
      },
      body: JSON.stringify(dados)
    });
    if (!resposta.ok) throw new Error(resposta.status === 429 ? "limite" : "falha");
    return resposta.status === 204 ? null : resposta.json();
  }

  function sessao(resultado) {
    const duracao = Number(resultado?.expires_in);
    if (!resultado?.access_token || !resultado?.user?.email || !(duracao > 0)) throw new Error("falha");
    token = resultado.access_token;
    by("conta-identidade").textContent = "Conectada como " + resultado.user.email + ".";
    by("conta-acesso").hidden = true;
    by("conta-sessao").hidden = false;
    by("email").value = "";
    by("codigo").value = "";
    email = "";
    mensagem("Você entrou na sua conta.");
    clearTimeout(expira);
    expira = setTimeout(() => limparSessao("Sua sessão terminou. Entre novamente."), Math.min(duracao, 3600) * 1000);
  }

  function limparSessao(texto) {
    token = null;
    clearTimeout(expira);
    by("conta-identidade").textContent = "";
    by("conta-sessao").hidden = true;
    by("conta-acesso").hidden = false;
    emailForm.hidden = !emailAtivo;
    codigoForm.hidden = true;
    mensagem(texto);
  }

  async function executar(acao, erro) {
    if (ocupado) return;
    ocupado = true;
    controles();
    try { await acao(); }
    catch (e) { mensagem(e.message === "limite" ? "Aguarde um pouco antes de tentar novamente." : erro); }
    finally { ocupado = false; controles(); }
  }

  emailForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!emailAtivo) return;
    const destino = by("email").value.trim();
    executar(async () => {
      await api("otp", { email: destino, create_user: true });
      email = destino;
      emailForm.hidden = true;
      codigoForm.hidden = false;
      mensagem("Confira sua caixa de entrada e o spam. Insira o código enviado, se recebido.");
    }, "Não foi possível solicitar o código. Confira o e-mail e tente novamente.")
      .then(() => { if (!codigoForm.hidden) by("codigo").focus(); });
  });

  codigoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!emailAtivo || !email) return;
    const codigo = by("codigo").value;
    if (!/^[0-9]{6}$/.test(codigo)) return;
    executar(async () => {
      sessao(await api("verify", { email, token: codigo, type: "email" }));
    }, "Não foi possível confirmar o código. Confira se ele está correto e ainda é válido.")
      .then(() => { if (!by("conta-sessao").hidden) sair.focus(); });
  });

  by("conta-voltar").addEventListener("click", () => {
    email = "";
    by("codigo").value = "";
    emailForm.hidden = !emailAtivo;
    codigoForm.hidden = true;
    mensagem("");
    by("email").focus();
  });

  const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  google.addEventListener("click", () => {
    if (!googleAtivo) return;
    executar(async () => {
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
      sessionStorage.setItem(pkceKey, JSON.stringify({ verifier, em: Date.now() }));
      const url = new URL(cfg.url + "/auth/v1/authorize");
      url.search = new URLSearchParams({
        provider: "google", redirect_to: callback, code_challenge: challenge, code_challenge_method: "s256"
      });
      mensagem("Abrindo o Google…");
      location.assign(url.href);
    }, "Não foi possível abrir o Google nesta aba. Tente novamente.");
  });

  // Voltar do Google pelo botão do navegador pode restaurar a página como estava.
  window.addEventListener("pageshow", (e) => { if (e.persisted && !token) mensagem(""); });

  sair.addEventListener("click", () => {
    executar(async () => {
      try { if (token) await api("logout?scope=local", {}, token); }
      finally { limparSessao("Você saiu da sua conta nesta página."); }
    }, "Você saiu desta página, mas não foi possível confirmar o encerramento no servidor.")
      .then(() => { if (emailAtivo) by("email").focus(); else if (googleAtivo) google.focus(); });
  });

  controles();
  const params = new URLSearchParams(location.search);
  if (params.has("code") || params.has("error") || location.hash.includes("access_token=")) {
    const code = params.get("code");
    const cancelou = params.get("error") === "access_denied";
    history.replaceState(null, "", callback);
    if (googleAtivo) executar(async () => {
      const anterior = sessionStorage.getItem(pkceKey);
      sessionStorage.removeItem(pkceKey);
      const salvo = JSON.parse(anterior);
      if (!code || params.has("error") || !/^[\w-]{43}$/.test(salvo?.verifier || "") || Date.now() - salvo.em > 900000) throw new Error("falha");
      sessao(await api("token?grant_type=pkce", { auth_code: code, code_verifier: salvo.verifier }));
    }, cancelou
      ? "Você cancelou a entrada com o Google. Se quiser, tente de novo."
      : "A entrada com Google não foi concluída. Tente novamente na mesma aba.");
  }
})();
