/* Divine Essence — comportamento do site. Sem dependências.
   Segurança: todo dado é inserido com textContent/setAttribute; nunca innerHTML com dados. */
(function () {
  'use strict';

  var CFG = window.DIVINE_CONFIG || {};
  var CHAVE_SACOLA = 'divine_sacola';
  var MAX_QTD = 10;
  var produtos = [];
  var porId = {};

  /* ---------- utilitários ---------- */
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

  function el(tag, attrs) {
    var no = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') no.textContent = v;
      else if (k === 'class') no.className = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') no.addEventListener(k.slice(2), v);
      else no.setAttribute(k, v === true ? '' : String(v));
    });
    for (var i = 2; i < arguments.length; i++) {
      var filho = arguments[i];
      if (filho === null || filho === undefined) continue;
      no.appendChild(typeof filho === 'string' ? document.createTextNode(filho) : filho);
    }
    return no;
  }

  function corValida(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c); }

  function arte(produto, classeExtra) {
    var div = el('div', { class: 'arte arco' + (classeExtra ? ' ' + classeExtra : ''), 'aria-hidden': 'true' },
      el('span', { class: 'arte__monograma', text: 'DE' }));
    var tom = produto && Array.isArray(produto.tom) ? produto.tom : [];
    if (corValida(tom[0])) div.style.setProperty('--tom-a', tom[0]);
    if (corValida(tom[1])) div.style.setProperty('--tom-b', tom[1]);
    return div;
  }

  function urlProduto(p) { return 'produto.html?id=' + encodeURIComponent(p.id); }

  /* ---------- catálogo ---------- */
  function produtoValido(p) {
    return p && typeof p.id === 'string' && /^[a-z0-9-]{1,60}$/.test(p.id) &&
      typeof p.nome === 'string' && typeof p.categoria === 'string' &&
      Array.isArray(p.tamanhos);
  }

  function carregarProdutos() {
    return fetch('data/produtos.json', { cache: 'no-cache', credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (lista) {
        produtos = Array.isArray(lista) ? lista.filter(produtoValido) : [];
        porId = {};
        produtos.forEach(function (p) { porId[p.id] = p; });
        return produtos;
      });
  }

  function cartao(p) {
    var midia = el('div', { class: 'cartao__midia' }, arte(p));
    if (p.novidade) midia.appendChild(el('span', { class: 'selo-novo', text: 'Novo' }));
    return el('article', { class: 'cartao revela' },
      el('a', { href: urlProduto(p) },
        midia,
        el('div', { class: 'cartao__info' },
          el('h3', { class: 'cartao__nome', text: p.nome }),
          el('p', { class: 'cartao__meta', text: p.categoria + ' · Sob consulta' }))));
  }

  function mensagemErro(alvo, texto) {
    alvo.replaceChildren(el('p', { class: 'vazio', text: texto }));
  }

  /* ---------- sacola ---------- */
  var sacola = {
    ler: function () {
      var dados;
      try { dados = JSON.parse(localStorage.getItem(CHAVE_SACOLA) || '[]'); } catch (e) { dados = []; }
      if (!Array.isArray(dados)) return [];
      return dados.filter(function (i) {
        return i && typeof i.id === 'string' && typeof i.tamanho === 'string' &&
          Number.isInteger(i.qtd) && i.qtd >= 1 && i.qtd <= MAX_QTD &&
          (!produtos.length || (porId[i.id] && porId[i.id].tamanhos.indexOf(i.tamanho) !== -1));
      });
    },
    salvar: function (itens) {
      try { localStorage.setItem(CHAVE_SACOLA, JSON.stringify(itens)); } catch (e) { /* modo privado */ }
      atualizarSacola();
    },
    adicionar: function (id, tamanho, qtd) {
      var itens = this.ler();
      var existente = itens.filter(function (i) { return i.id === id && i.tamanho === tamanho; })[0];
      if (existente) existente.qtd = Math.min(MAX_QTD, existente.qtd + qtd);
      else itens.push({ id: id, tamanho: tamanho, qtd: Math.min(MAX_QTD, qtd) });
      this.salvar(itens);
    },
    alterar: function (indice, delta) {
      var itens = this.ler();
      if (!itens[indice]) return;
      itens[indice].qtd += delta;
      if (itens[indice].qtd < 1) itens.splice(indice, 1);
      else if (itens[indice].qtd > MAX_QTD) itens[indice].qtd = MAX_QTD;
      this.salvar(itens);
    },
    remover: function (indice) {
      var itens = this.ler();
      itens.splice(indice, 1);
      this.salvar(itens);
    },
    total: function () { return this.ler().reduce(function (s, i) { return s + i.qtd; }, 0); }
  };

  var gaveta, lista, rodapeGaveta, statusGaveta, ultimoFoco;

  function montarGaveta() {
    var veu = el('div', { class: 'veu', 'data-fechar-sacola': '' });
    lista = el('ul', { class: 'gaveta__lista', 'aria-live': 'polite' });
    statusGaveta = el('p', { class: 'status', role: 'status' });
    rodapeGaveta = el('div', { class: 'gaveta__rodape' },
      el('p', { text: 'Os pedidos são finalizados pelo Direct do Instagram. Ao continuar, o resumo é copiado para você colar na conversa.' }),
      el('button', { class: 'botao', type: 'button', id: 'finalizar', onclick: finalizarPedido, text: 'Enviar pedido pelo Instagram' }),
      statusGaveta);
    gaveta = el('aside', { class: 'gaveta', id: 'sacola', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sacola-titulo', tabindex: '-1' },
      el('div', { class: 'gaveta__topo' },
        el('h2', { id: 'sacola-titulo', text: 'Sua sacola' }),
        el('button', { class: 'icone-botao', type: 'button', 'data-fechar-sacola': '', 'aria-label': 'Fechar sacola', text: 'Fechar ✕' })),
      lista, rodapeGaveta);
    document.body.appendChild(veu);
    document.body.appendChild(gaveta);

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-abrir-sacola]')) { e.preventDefault(); abrirSacola(); }
      else if (e.target.closest('[data-fechar-sacola]')) fecharSacola();
    });
    document.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('sacola-aberta')) return;
      if (e.key === 'Escape') fecharSacola();
      if (e.key === 'Tab') prenderFoco(e);
    });
  }

  function prenderFoco(e) {
    var focaveis = $$('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', gaveta);
    if (!focaveis.length) return;
    var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  }

  function abrirSacola() {
    ultimoFoco = document.activeElement;
    statusGaveta.textContent = '';
    renderSacola();
    document.body.classList.add('sacola-aberta');
    gaveta.focus();
  }
  function fecharSacola() {
    document.body.classList.remove('sacola-aberta');
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  function renderSacola() {
    var itens = sacola.ler();
    lista.replaceChildren();
    rodapeGaveta.hidden = !itens.length;
    if (!itens.length) {
      lista.appendChild(el('li', { class: 'gaveta__vazia' },
        el('p', { text: 'Sua sacola está vazia' }),
        el('p', null, el('a', { class: 'link-sublinhado', href: 'colecao.html', text: 'Ver a coleção' }))));
      return;
    }
    itens.forEach(function (item, i) {
      var p = porId[item.id] || { nome: item.id, tom: [] };
      lista.appendChild(el('li', { class: 'item' },
        arte(p),
        el('div', null,
          el('p', { class: 'item__nome', text: p.nome }),
          el('p', { class: 'item__meta', text: 'Tamanho ' + item.tamanho + (p.cor ? ' · ' + p.cor : '') }),
          el('div', { class: 'item__controles' },
            el('div', { class: 'qtd' },
              el('button', { type: 'button', 'aria-label': 'Diminuir quantidade de ' + p.nome, text: '−', onclick: function () { sacola.alterar(i, -1); renderSacola(); } }),
              el('span', { text: String(item.qtd), 'aria-label': 'Quantidade ' + item.qtd }),
              el('button', { type: 'button', 'aria-label': 'Aumentar quantidade de ' + p.nome, text: '+', disabled: item.qtd >= MAX_QTD, onclick: function () { sacola.alterar(i, 1); renderSacola(); } })),
            el('button', { type: 'button', class: 'remover', text: 'Remover', onclick: function () { sacola.remover(i); renderSacola(); } })))));
    });
  }

  function atualizarSacola() {
    var total = sacola.total();
    $$('[data-contador]').forEach(function (c) { c.textContent = String(total); });
  }

  function resumoPedido() {
    var linhas = ['Olá, Divine Essence! Gostaria de fazer este pedido:', ''];
    sacola.ler().forEach(function (item) {
      var p = porId[item.id];
      if (!p) return;
      linhas.push('• ' + item.qtd + 'x ' + p.nome + ' — tam. ' + item.tamanho + (p.cor ? ' — ' + p.cor : ''));
    });
    linhas.push('', 'Pode me passar valores e disponibilidade?');
    return linhas.join('\n');
  }

  function finalizarPedido() {
    var texto = resumoPedido();
    var abrir = function (msg) {
      statusGaveta.textContent = msg;
      window.open(CFG.directUrl, '_blank', 'noopener,noreferrer');
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto)
        .then(function () { abrir('Resumo copiado. Cole na conversa do Instagram que acabou de abrir.'); })
        .catch(function () { abrir('Não foi possível copiar. Conte no Direct o que escolheu.'); });
    } else {
      abrir('Conte no Direct as peças e tamanhos que escolheu.');
    }
  }

  /* ---------- interface comum ---------- */
  function iniciarMenu() {
    var botao = $('.menu-botao'), nav = $('.nav');
    if (!botao || !nav) return;
    var topo = $('.topo');
    var medir = function () {
      var r = topo.getBoundingClientRect();
      document.documentElement.style.setProperty('--altura-topo', r.bottom + 'px');
    };
    botao.addEventListener('click', function () {
      medir();
      var aberto = nav.classList.toggle('aberto');
      botao.setAttribute('aria-expanded', String(aberto));
      botao.textContent = aberto ? 'Fechar' : 'Menu';
    });
  }

  var observador = ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    ? new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('visivel'); observador.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px' })
    : null;

  function revelar(raiz) {
    $$('.revela:not(.visivel)', raiz).forEach(function (n, i) {
      if (observador) { n.style.transitionDelay = Math.min(i % 4, 3) * 90 + 'ms'; observador.observe(n); }
      else n.classList.add('visivel');
    });
  }

  function preencherLinksInstagram() {
    $$('[data-instagram]').forEach(function (a) {
      a.href = a.getAttribute('data-instagram') === 'direct' ? CFG.directUrl : CFG.instagramUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    });
    var ano = $('#ano');
    if (ano) ano.textContent = String(new Date().getFullYear());
  }

  /* ---------- páginas ---------- */
  function paginaInicio() {
    var alvo = $('#novidades');
    if (!alvo) return;
    var novos = produtos.filter(function (p) { return p.novidade; }).slice(0, 4);
    if (!novos.length) novos = produtos.slice(0, 4);
    alvo.replaceChildren.apply(alvo, novos.map(cartao));
    revelar(alvo);
  }

  function paginaColecao() {
    var alvo = $('#colecao'), chips = $('#chips'), ordem = $('#ordem'), contagem = $('#contagem');
    if (!alvo) return;
    var categorias = produtos.map(function (p) { return p.categoria; })
      .filter(function (c, i, a) { return a.indexOf(c) === i; });
    var params = new URLSearchParams(location.search);
    var atual = categorias.indexOf(params.get('categoria')) !== -1 ? params.get('categoria') : 'Todas';

    function desenharChips() {
      chips.replaceChildren.apply(chips, ['Todas'].concat(categorias).map(function (c) {
        return el('button', { type: 'button', class: 'chip', 'aria-pressed': String(c === atual), text: c,
          onclick: function () { atual = c; atualizar(); } });
      }));
    }

    function atualizar() {
      desenharChips();
      var lista = produtos.filter(function (p) { return atual === 'Todas' || p.categoria === atual; });
      if (ordem.value === 'az') lista = lista.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
      if (ordem.value === 'novos') lista = lista.slice().sort(function (a, b) { return (b.novidade ? 1 : 0) - (a.novidade ? 1 : 0); });
      contagem.textContent = lista.length + (lista.length === 1 ? ' peça' : ' peças');
      if (!lista.length) mensagemErro(alvo, 'Nenhuma peça nesta categoria por enquanto.');
      else alvo.replaceChildren.apply(alvo, lista.map(cartao));
      revelar(alvo);
      var url = new URL(location.href);
      if (atual === 'Todas') url.searchParams.delete('categoria'); else url.searchParams.set('categoria', atual);
      history.replaceState(null, '', url);
    }

    ordem.addEventListener('change', atualizar);
    atualizar();
  }

  function paginaProduto() {
    var alvo = $('#produto');
    if (!alvo) return;
    var id = new URLSearchParams(location.search).get('id');
    var p = id && porId[id];
    if (!p) {
      document.title = 'Peça não encontrada | Divine Essence';
      alvo.replaceChildren(el('div', { class: 'vazio' },
        el('p', { class: 'titulo-m', text: 'Não encontramos esta peça.' }),
        el('p', null, el('a', { class: 'link-sublinhado', href: 'colecao.html', text: 'Voltar para a coleção' }))));
      return;
    }

    document.title = p.nome + ' | Divine Essence';
    var desc = $('meta[name="description"]');
    if (desc && p.descricao) desc.setAttribute('content', p.descricao.slice(0, 155));
    $('#migalha-atual').textContent = p.nome;

    var erro = el('p', { class: 'mensagem-erro', role: 'alert' });
    var tamanhos = el('div', { class: 'tamanhos' });
    p.tamanhos.forEach(function (t, i) {
      var idCampo = 'tam-' + i;
      tamanhos.appendChild(el('input', { type: 'radio', name: 'tamanho', id: idCampo, value: t }));
      tamanhos.appendChild(el('label', { for: idCampo, text: t }));
    });

    var form = el('form', { class: 'produto__comprar', novalidate: true },
      el('fieldset', { class: 'campo' }, el('legend', { text: 'Tamanho' }), tamanhos, erro),
      el('button', { class: 'botao', type: 'submit', text: 'Adicionar à sacola' }),
      el('a', { class: 'botao botao--claro', 'data-instagram': 'direct', href: CFG.directUrl, text: 'Tirar dúvidas no Direct' }));

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var marcado = form.querySelector('input[name="tamanho"]:checked');
      if (!marcado) { erro.textContent = 'Escolha um tamanho para continuar.'; tamanhos.querySelector('input').focus(); return; }
      erro.textContent = '';
      sacola.adicionar(p.id, marcado.value, 1);
      abrirSacola();
    });

    var medidas = [['PP', '80–84', '62–66', '88–92'], ['P', '85–89', '67–71', '93–97'], ['M', '90–94', '72–76', '98–102'], ['G', '95–100', '77–82', '103–108'], ['GG', '101–106', '83–88', '109–114']];
    var corpo = el('tbody');
    medidas.forEach(function (m) { corpo.appendChild(el('tr', null, el('td', { text: m[0] }), el('td', { text: m[1] }), el('td', { text: m[2] }), el('td', { text: m[3] }))); });
    var tabela = el('table', { class: 'tabela' },
      el('caption', { class: 'sobrelinha', text: 'Medidas de referência — confirme no Direct' }),
      el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Tam.' }), el('th', { scope: 'col', text: 'Busto' }), el('th', { scope: 'col', text: 'Cintura' }), el('th', { scope: 'col', text: 'Quadril' }))),
      corpo);

    alvo.replaceChildren(
      el('div', { class: 'produto__galeria' }, arte(p), arte(p), arte(p)),
      el('div', { class: 'produto__info' },
        el('p', { class: 'sobrelinha', text: p.categoria }),
        el('h1', { class: 'titulo-l', text: p.nome }),
        el('p', { class: 'produto__preco', text: 'Preço sob consulta' + (p.cor ? ' · ' + p.cor : '') }),
        el('p', { class: 'produto__desc', text: p.descricao || '' }),
        form,
        el('div', { class: 'detalhes' },
          el('details', null, el('summary', { text: 'Guia de medidas (cm)' }), el('div', { class: 'conteudo' }, tabela)),
          el('details', null, el('summary', { text: 'Cuidados' }), el('div', { class: 'conteudo', text: 'Lavar à mão com água fria, secar à sombra e passar em temperatura baixa.' })),
          el('details', null, el('summary', { text: 'Como comprar' }), el('div', { class: 'conteudo', text: 'Adicione as peças à sacola e envie o pedido pelo Direct do Instagram. Respondemos com valores, disponibilidade, formas de pagamento e entrega.' })))));
    preencherLinksInstagram();
  }

  /* ---------- início ---------- */
  function iniciar() {
    montarGaveta();
    iniciarMenu();
    preencherLinksInstagram();
    revelar(document);
    atualizarSacola();

    var precisaCatalogo = $('#novidades') || $('#colecao') || $('#produto');
    if (!precisaCatalogo) return;
    carregarProdutos().then(function () {
      atualizarSacola();
      paginaInicio();
      paginaColecao();
      paginaProduto();
    }).catch(function () {
      ['#novidades', '#colecao', '#produto'].forEach(function (s) {
        var n = $(s);
        if (n) mensagemErro(n, 'Não foi possível carregar as peças agora. Tente atualizar a página.');
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
