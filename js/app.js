/* Divine Essence — comportamento do site. Sem dependências.
   Segurança: todo dado é inserido com textContent/setAttribute; nunca innerHTML com dados. */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  // Raiz do site a partir do próprio script (…/js/app.js → …/), para a 404 em qualquer caminho.
  var BASE = (function () {
    try { return new URL('..', document.currentScript.src).href; } catch (e) { return ''; }
  })();

  var CFG = window.DIVINE_CONFIG || {};
  var CHAVE_SACOLA = 'divine_sacola';
  var MAX_QTD = 10;
  var TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'Único'];
  // Vídeos locais conferidos; nenhum endereço é lido da URL ou do catálogo.
  var PROVADORES = Object.freeze({
    'wh-midi-risca': ['vestido-midi', 864, 648],
    'wh-lpeasy-top-short': ['lp-easy', 960, 548],
    'wh-mft-vestido': ['mft', 704, 528],
    'wh-maria-blusa': ['maria', 704, 528]
  });
  var ID_OK = /^[a-z0-9-]{1,60}$/;
  var FOTO_OK = /^[A-Za-z0-9_-]{5,20}$/;
  // Foto enviada pelo painel: nome sorteado, guardada no Supabase.
  var FOTO_PAINEL = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
  var CATALOGO_OK = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CFG.catalogoUrl || '') &&
    /^sb_publishable_[A-Za-z0-9_-]+$/.test(CFG.catalogoChave || '');
  // Marcas da casa (ordem de exibição) e lojas oficiais aceitas como fonte das fotos autorizadas.
  var MARCAS = ['Lança Perfume', 'LP Easy', 'My Favorite Things', 'Shoulder'];
  var FONTE_OK = /^https:\/\/www\.(lancaperfume|myfavorite|shoulder)\.com\.br\/[a-z0-9\/-]+$/;
  var produtos = [];
  var porId = Object.create(null);
  var catalogo = null;           // promessa do catálogo, carregado em todas as páginas
  var armazenamentoOk = true;    // false quando o navegador recusa o localStorage
  var memoria = [];              // seleção em memória quando não há armazenamento
  var catalogoFalhou = false;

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

  function srcFoto(codigo, mini) {
    if (FOTO_PAINEL.test(codigo)) return CFG.catalogoUrl + '/storage/v1/object/public/divine-fotos/' + codigo;
    return BASE + 'img/' + (mini ? 'mini/' : '') + codigo + '.jpg';
  }

  /* Foto dentro da moldura em arco; o degradê do CSS aparece enquanto carrega ou se faltar a imagem. */
  function arte(produto, indice, opcoes) {
    opcoes = opcoes || {};
    var div = el('div', { class: 'arte arco' + (opcoes.classe ? ' ' + opcoes.classe : '') });
    var fotos = produto && Array.isArray(produto.fotos) ? produto.fotos : [];
    var codigo = fotos[indice || 0];
    if (codigo) {
      div.appendChild(el('img', {
        src: srcFoto(codigo, opcoes.mini),
        alt: opcoes.decorativa ? '' : produto.nome + (fotos.length > 1 ? ', foto ' + ((indice || 0) + 1) + ' de ' + fotos.length : ''),
        loading: opcoes.prioridade ? 'eager' : 'lazy',
        decoding: 'async',
        width: opcoes.mini ? '160' : '480', height: opcoes.mini ? '213' : '640'
      }));
    } else {
      div.appendChild(el('span', { class: 'arte__monograma', 'aria-hidden': 'true', text: 'DE' }));
    }
    return div;
  }

  function iconeFechar() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'icone'); svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('aria-hidden', 'true');
    var linha = document.createElementNS(NS, 'path');
    linha.setAttribute('d', 'M3.5 3.5l9 9M12.5 3.5l-9 9');
    svg.appendChild(linha);
    return svg;
  }

  function urlPost(p) { return 'https://www.instagram.com/p/' + encodeURIComponent(p.post) + '/'; }

  function urlProduto(p) { return BASE + 'produto.html?id=' + encodeURIComponent(p.id); }

  var moedaBR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function textoPreco(p) {
    if (!p || !Array.isArray(p.precos) || !p.precos.length || p.precos.length > 2) return '';
    return p.precos.every(function (item) {
      return item && Number.isSafeInteger(item.centavos) && item.centavos > 0 && item.centavos < 1000000 &&
        (p.precos.length === 1 ? item.rotulo === undefined : ['Top', 'Short'].indexOf(item.rotulo) !== -1);
    }) ? p.precos.map(function (item) {
      return (item.rotulo ? item.rotulo + ' ' : '') + moedaBR.format(item.centavos / 100);
    }).join(' · ') : '';
  }

  function tamanhosDaPeca(p) {
    if (!p || !Array.isArray(p.tamanhos) || p.tamanhos.length === 0 ||
        p.tamanhos.length > TAMANHOS.length) return [];
    var vistos = new Set();
    return p.tamanhos.every(function (op) {
      if (!op || TAMANHOS.indexOf(op.tamanho) === -1 || vistos.has(op.tamanho) ||
          (op.cor !== undefined && (typeof op.cor !== 'string' || !op.cor.trim() || op.cor.length > 35))) return false;
      vistos.add(op.tamanho);
      return true;
    }) ? p.tamanhos : [];
  }

  function rotuloTamanho(op) { return op.tamanho + (op.cor ? ' · ' + op.cor : ''); }

  /* ---------- catálogo ---------- */
  function produtoValido(p) {
    return p && typeof p.id === 'string' && ID_OK.test(p.id) &&
      typeof p.nome === 'string' && typeof p.categoria === 'string' &&
      Array.isArray(p.fotos) && p.fotos.length > 0 && p.fotos.every(function (f) { return typeof f === 'string' && (FOTO_OK.test(f) || (CATALOGO_OK && FOTO_PAINEL.test(f))); }) &&
      (p.post === undefined || (typeof p.post === 'string' && FOTO_OK.test(p.post))) &&
      (p.fonte === undefined || (typeof p.fonte === 'string' && FONTE_OK.test(p.fonte))) &&
      (p.marca === undefined || (typeof p.marca === 'string' && p.marca.length > 0 && p.marca.length <= 60));
  }

  function lerJson(url, opcoes) {
    return fetch(url, Object.assign({ credentials: 'omit', redirect: 'error' }, opcoes))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (lista) { return Array.isArray(lista) ? lista : []; });
  }

  /* Peças marcadas como "Vitrine" no painel. Sem resposta em 5 s, vale a lista do próprio site. */
  function lerPainel() {
    if (!CATALOGO_OK) return Promise.resolve([]);
    var controle = new AbortController();
    var limite = setTimeout(function () { controle.abort(); }, 5000);
    return lerJson(CFG.catalogoUrl + '/rest/v1/divine_catalogo?select=id,dados&publicado=is.true&order=ordem.asc,id.asc',
      { headers: { apikey: CFG.catalogoChave }, cache: 'no-store', signal: controle.signal })
      .catch(function () { return []; })
      .then(function (linhas) { clearTimeout(limite); return linhas; });
  }

  /* O painel decide quais peças aparecem, a ordem, os textos e as fotos. Preço e tamanhos
     confirmados pela loja continuam em data/produtos.json; o estoque do painel é privado. */
  function juntarCatalogos(doSite, linhas) {
    var fichas = Object.create(null);
    doSite.forEach(function (p) { if (p && typeof p.id === 'string') fichas[p.id] = p; });
    var doPainel = linhas.filter(function (l) { return l && l.dados && l.dados.id === l.id; }).map(function (l) {
      var p = {}, ficha = fichas[l.id];
      ['id', 'nome', 'categoria', 'descricao', 'marca', 'fonte', 'post', 'fotos', 'novidade'].forEach(function (k) {
        if (l.dados[k] !== undefined) p[k] = l.dados[k];
      });
      if (ficha && ficha.precos) p.precos = ficha.precos;
      if (ficha && ficha.tamanhos) p.tamanhos = ficha.tamanhos;
      return p;
    }).filter(produtoValido);
    return doPainel.length ? doPainel : doSite.filter(produtoValido);
  }

  function carregarProdutos() {
    var site = lerJson(BASE + 'data/produtos.json', { cache: 'no-cache' });
    return Promise.all([site, lerPainel()]).then(function (r) {
      produtos = juntarCatalogos(r[0], r[1]);
      porId = Object.create(null);
      produtos.forEach(function (p) { porId[p.id] = p; });
      return produtos;
    });
  }

  function cartao(p) {
    var preco = textoPreco(p);
    var tamanhosInformados = tamanhosDaPeca(p);
    var midia = el('div', { class: 'cartao__midia' }, arte(p, 0, { decorativa: true }));
    // Segunda foto aparece ao passar o mouse (o CSS a esconde em telas de toque).
    if (p.fotos.length > 1) {
      midia.appendChild(el('div', { class: 'cartao__alt', 'aria-hidden': 'true' },
        el('img', { src: srcFoto(p.fotos[1]), alt: '', loading: 'lazy', decoding: 'async', width: '480', height: '640' })));
    }
    if (p.novidade) midia.appendChild(el('span', { class: 'selo-novo', text: 'Novo' }));
    return el('article', { class: 'cartao' },
      el('a', { href: urlProduto(p) },
        midia,
        el('div', { class: 'cartao__info' },
          el('h3', { class: 'cartao__nome', text: p.nome }),
          el('p', { class: 'cartao__meta', text: p.categoria + (p.marca ? ' · ' + p.marca : '') }),
          preco ? el('p', { class: 'cartao__preco', text: preco }) : null,
          tamanhosInformados.length ? el('p', { class: 'cartao__tamanhos', text: (tamanhosInformados.length === 1 ? 'Tamanho: ' : 'Tamanhos: ') + tamanhosInformados.map(rotuloTamanho).join(' / ') }) : null)));
  }

  function mensagemErro(alvo, texto) {
    alvo.replaceChildren(el('p', { class: 'vazio', text: texto }));
  }

  /* ---------- sacola ---------- */
  var sacola = {
    ler: function () {
      var dados;
      if (!armazenamentoOk) dados = memoria;
      else {
        try { dados = JSON.parse(localStorage.getItem(CHAVE_SACOLA) || '[]'); } catch (e) { dados = []; }
      }
      if (!Array.isArray(dados)) return [];
      return dados.filter(function (i) {
        return i && typeof i.id === 'string' && ID_OK.test(i.id) && typeof i.tamanho === 'string' &&
          Number.isInteger(i.qtd) && i.qtd >= 1 && i.qtd <= MAX_QTD &&
          TAMANHOS.indexOf(i.tamanho) !== -1 && (!produtos.length || porId[i.id]);
      }).map(function (i) { return { id: i.id, tamanho: i.tamanho, qtd: i.qtd }; });
    },
    salvar: function (itens) {
      memoria = itens;
      if (armazenamentoOk) {
        try { localStorage.setItem(CHAVE_SACOLA, JSON.stringify(itens)); }
        catch (e) { armazenamentoOk = false; }
      }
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
      el('p', { text: 'Valores, tamanhos e disponibilidade são confirmados pela loja. No Instagram, a lista é copiada para você colar no Direct; no WhatsApp, a mensagem já vai pronta.' }),
      el('button', { class: 'botao', type: 'button', id: 'finalizar', onclick: finalizarPedido, text: 'Consultar pelo Instagram' }),
      CFG.whatsappUrl && CFG.whatsappUrl() ? el('button', { class: 'botao botao--claro', type: 'button', id: 'finalizar-whatsapp', onclick: finalizarWhatsApp, text: 'Consultar pelo WhatsApp' }) : null,
      statusGaveta);
    gaveta = el('aside', { class: 'gaveta', id: 'sacola', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sacola-titulo', tabindex: '-1' },
      el('div', { class: 'gaveta__topo' },
        el('h2', { id: 'sacola-titulo', text: 'Sua seleção' }),
        el('button', { class: 'icone-botao', type: 'button', 'data-fechar-sacola': '', 'data-foco': 'fechar', 'aria-label': 'Fechar seleção' }, 'Fechar', iconeFechar())),
      lista, rodapeGaveta);
    document.body.appendChild(veu);
    document.body.appendChild(gaveta);

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-abrir-sacola]')) { e.preventDefault(); abrirSacola(); }
      else if (e.target.closest('[data-fechar-sacola]')) fecharSacola();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') fecharMenu(true);
      if (!document.body.classList.contains('sacola-aberta')) return;
      if (e.key === 'Escape') fecharSacola();
      if (e.key === 'Tab') prenderFoco(e);
    });
  }

  function prenderFoco(e) {
    var focaveis = $$('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', gaveta)
      .filter(function (n) { return !n.closest('[hidden]'); });
    if (!focaveis.length) return;
    var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  }

  function fundoInerte(sim) {
    $$('body > *').forEach(function (n) {
      if (n !== gaveta && !n.classList.contains('veu')) n.inert = sim;
    });
  }

  function abrirSacola() {
    ultimoFoco = document.activeElement;
    fecharMenu(false);
    statusGaveta.textContent = armazenamentoOk ? '' : 'Seu navegador não permite salvar: a seleção vale só enquanto esta página estiver aberta.';
    renderSacola();
    document.body.classList.add('sacola-aberta');
    fundoInerte(true);
    gaveta.focus();
    // Itens salvos antes do catálogo carregar ganham nome e foto assim que ele chega.
    if (catalogo && !produtos.length) catalogo.then(function () {
      var atual = document.activeElement && document.activeElement.getAttribute('data-foco');
      renderSacola(atual || undefined);
    }, function () {});
  }
  function fecharSacola() {
    document.body.classList.remove('sacola-aberta');
    fundoInerte(false);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  /* Redesenha a lista; `foco` é o data-foco do controle que deve receber o foco depois. */
  function renderSacola(foco) {
    var itens = sacola.ler();
    lista.replaceChildren();
    rodapeGaveta.hidden = !itens.length;
    if (!itens.length) {
      lista.appendChild(el('li', { class: 'gaveta__vazia' },
        el('p', { text: 'Sua seleção está vazia' }),
        el('p', null, el('a', { class: 'link-sublinhado', href: BASE + 'colecao.html', text: 'Ver os looks', 'data-foco': 'vazia' }))));
    }
    itens.forEach(function (item, i) {
      var p = porId[item.id] || { nome: 'Look salvo', fotos: [] };
      var mudar = function (delta, chave) {
        return function () {
          var antes = sacola.ler().length;
          sacola.alterar(i, delta);
          renderSacola(sacola.ler().length < antes ? 'remover-' + Math.min(i, antes - 2) : chave);
        };
      };
      lista.appendChild(el('li', { class: 'item' },
        arte(p, 0, { decorativa: true, mini: true }),
        el('div', null,
          el('p', { class: 'item__nome', text: p.nome }),
          el('p', { class: 'item__meta', text: 'Tamanho desejado: ' + item.tamanho }),
          el('div', { class: 'item__controles' },
            el('div', { class: 'qtd' },
              el('button', { type: 'button', 'data-foco': 'menos-' + i, 'aria-label': 'Diminuir quantidade de ' + p.nome, text: '−', onclick: mudar(-1, 'menos-' + i) }),
              el('span', { text: String(item.qtd), 'aria-label': 'Quantidade ' + item.qtd }),
              el('button', { type: 'button', 'data-foco': 'mais-' + i, 'aria-label': 'Aumentar quantidade de ' + p.nome, text: '+', disabled: item.qtd >= MAX_QTD, onclick: mudar(1, 'mais-' + i) })),
            el('button', { type: 'button', class: 'remover', 'data-foco': 'remover-' + i, 'aria-label': 'Remover ' + p.nome, text: 'Remover', onclick: function () { sacola.remover(i); renderSacola('remover-' + Math.max(0, i - 1)); } })))));
    });
    if (foco) {
      var alvo = $('[data-foco="' + foco + '"]:not([disabled])', gaveta) || $('[data-foco="vazia"]', gaveta) || $('[data-foco="fechar"]', gaveta);
      if (alvo) alvo.focus();
    }
  }

  function atualizarSacola() {
    var total = sacola.total();
    $$('[data-contador]').forEach(function (c) { c.textContent = String(total); });
  }

  function resumoPedido() {
    var linhas = ['Olá, Divine Essence! Vi estes looks no site e gostaria de saber valores e disponibilidade:', ''];
    sacola.ler().forEach(function (item) {
      var p = porId[item.id];
      if (!p) { linhas.push('• ' + item.qtd + 'x look "' + item.id + '" — tamanho ' + item.tamanho); return; }
      linhas.push('• ' + item.qtd + 'x ' + p.nome + ' — tamanho ' + item.tamanho + (p.post ? ' — ' + urlPost(p) : ''));
    });
    linhas.push('', 'Obrigada!');
    return linhas.join('\n');
  }

  function podeFinalizar() {
    if (!sacola.ler().length) return false;
    if (!produtos.length && !catalogoFalhou) { statusGaveta.textContent = 'Carregando os looks… tente de novo em instantes.'; return false; }
    return true;
  }

  function finalizarWhatsApp() {
    if (!podeFinalizar()) return;
    var url = CFG.whatsappUrl && CFG.whatsappUrl(resumoPedido());
    if (!url) return;
    statusGaveta.textContent = 'Abrindo o WhatsApp com a sua lista…';
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function finalizarPedido() {
    if (!podeFinalizar()) return;
    var texto = resumoPedido();
    // Copia e abre no mesmo clique: Safari/iOS bloqueiam janelas abertas depois de uma espera.
    var copia = (navigator.clipboard && window.isSecureContext) ? navigator.clipboard.writeText(texto) : Promise.reject();
    window.open(CFG.directUrl, '_blank', 'noopener,noreferrer');
    copia.then(function () { statusGaveta.textContent = 'Lista copiada. Cole na conversa do Instagram que abriu.'; },
               function () { statusGaveta.textContent = 'Conte no Direct as peças e tamanhos que escolheu.'; });
  }

  /* ---------- interface comum ---------- */
  function fecharMenu(devolverFoco) {
    var botao = $('.menu-botao'), nav = $('.nav');
    if (!botao || !nav || !nav.classList.contains('aberto')) return;
    nav.classList.remove('aberto');
    botao.setAttribute('aria-expanded', 'false');
    botao.textContent = 'Menu';
    if (devolverFoco) botao.focus();
  }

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
      if (aberto) { var primeiro = nav.querySelector('a'); if (primeiro) primeiro.focus(); }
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

  function preencherLinksWhatsApp() {
    $$('[data-whatsapp]').forEach(function (a) {
      var url = CFG.whatsappUrl && CFG.whatsappUrl(a.getAttribute('data-whatsapp') || 'Olá, Divine Essence! Vim pelo site e gostaria de atendimento.');
      if (!url) { a.hidden = true; return; }
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    });
  }

  function preencherLinksInstagram() {
    preencherLinksWhatsApp();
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
    // Até 2 looks da vitrine e 2 peças das marcas marcadas como novidade; completa com o que houver.
    var novidades = produtos.filter(function (p) { return p.novidade; });
    var daLoja = novidades.filter(function (p) { return !p.fonte; });
    var dasMarcas = novidades.filter(function (p) { return p.fonte; });
    var novos = daLoja.slice(0, 2).concat(dasMarcas.slice(0, 2));
    novidades.concat(produtos).forEach(function (p) { if (novos.length < 4 && novos.indexOf(p) === -1) novos.push(p); });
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
    var seletorMarca = $('#marca');
    var limpar = $('#limpar-filtros');
    if (limpar) limpar.addEventListener('click', function () {
      atual = 'Todas';
      if (seletorMarca) seletorMarca.value = '';
      ordem.value = 'destaque';
      atualizar();
      var primeiro = $('.chip', chips); if (primeiro) primeiro.focus();
    });
    if (seletorMarca) {
      MARCAS.forEach(function (m) { seletorMarca.appendChild(el('option', { value: m, text: m })); });
      if (MARCAS.indexOf(params.get('marca')) !== -1) seletorMarca.value = params.get('marca');
      seletorMarca.addEventListener('change', function () { atualizar(); });
    }

    chips.replaceChildren.apply(chips, ['Todas'].concat(categorias).map(function (c) {
      return el('button', { type: 'button', class: 'chip', 'data-categoria': c, text: c,
        onclick: function () { atual = c; atualizar(); } });
    }));

    function atualizar() {
      $$('.chip', chips).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-categoria') === atual)); });
      var marca = seletorMarca ? seletorMarca.value : '';
      var lista = produtos.filter(function (p) {
        return (atual === 'Todas' || p.categoria === atual) && (!marca || p.marca === marca);
      });
      if (ordem.value === 'az') lista = lista.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
      if (ordem.value === 'novos') lista = lista.slice().sort(function (a, b) { return (b.novidade ? 1 : 0) - (a.novidade ? 1 : 0); });
      contagem.textContent = lista.length + (lista.length === 1 ? ' peça' : ' peças');
      if (limpar) limpar.hidden = atual === 'Todas' && !marca;
      if (!lista.length && marca && atual !== 'Todas') {
        alvo.replaceChildren(el('div', { class: 'vazio' },
          el('p', { text: 'Nenhuma peça de ' + marca + ' em ' + atual + ' por enquanto.' }),
          el('p', null, el('button', { type: 'button', class: 'link-sublinhado botao-texto', text: 'Ver todas as peças de ' + marca,
            onclick: function () { atual = 'Todas'; atualizar(); } }))));
      } else if (!lista.length && marca) {
        alvo.replaceChildren(el('div', { class: 'vazio' },
          el('p', { text: 'Ainda não há peças ' + (marca === 'Shoulder' ? 'da ' : 'desta seleção da ') + marca + ' no site.' }),
          el('p', null, el('a', { class: 'link-sublinhado', 'data-instagram': 'direct', href: CFG.directUrl, target: '_blank', rel: 'noopener noreferrer', text: 'Pergunte pelo Direct o que chegou' }))));
      } else if (!lista.length) mensagemErro(alvo, 'Nenhuma peça nesta categoria por enquanto.');
      else alvo.replaceChildren.apply(alvo, lista.map(cartao));
      revelar(alvo);
      var url = new URL(location.href);
      if (atual === 'Todas') url.searchParams.delete('categoria'); else url.searchParams.set('categoria', atual);
      if (!marca) url.searchParams.delete('marca'); else url.searchParams.set('marca', marca);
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
        el('p', null, el('a', { class: 'link-sublinhado', href: BASE + 'colecao.html', text: 'Ver todos os looks' }))));
      var robots = el('meta', { name: 'robots', content: 'noindex' });
      document.head.appendChild(robots);
      return;
    }

    contextualizarAtendimento(p);
    var preco = textoPreco(p);
    document.title = p.nome + ' | Divine Essence';
    var desc = $('meta[name="description"]');
    if (desc && p.descricao) desc.setAttribute('content', p.descricao.slice(0, 155));
    // Cada look com endereço, título e imagem próprios para buscadores e compartilhamento.
    var enderecoLook = new URL(urlProduto(p), location.href).href;
    var meta = {
      'link[rel="canonical"]': ['href', enderecoLook],
      'meta[property="og:url"]': ['content', enderecoLook],
      'meta[property="og:title"]': ['content', document.title],
      'meta[property="og:description"]': ['content', (p.descricao || '').slice(0, 155)],
      'meta[property="og:image"]': ['content', new URL(srcFoto(p.fotos[0]), location.href).href]
    };
    Object.keys(meta).forEach(function (sel) { var n = $(sel); if (n) n.setAttribute(meta[sel][0], meta[sel][1]); });
    $('#migalha-atual').textContent = p.nome;

    var erro = el('p', { class: 'mensagem-erro', role: 'alert' });
    var tamanhos = el('div', { class: 'tamanhos' });
    var tamanhosInformados = tamanhosDaPeca(p);
    var opcoes = tamanhosInformados.length ? tamanhosInformados : TAMANHOS.map(function (t) { return { tamanho: t }; });
    opcoes.forEach(function (op) {
      var idCampo = 'tam-' + TAMANHOS.indexOf(op.tamanho);
      tamanhos.appendChild(el('input', { type: 'radio', name: 'tamanho', id: idCampo, value: op.tamanho }));
      tamanhos.appendChild(el('label', { for: idCampo, text: rotuloTamanho(op) }));
    });

    var textoContato = 'Olá, Divine Essence! Vi no site o look “' + p.nome + '”' +
      (p.post ? ' (' + urlPost(p) + ')' : '') + '.';
    var contatoPeca = el('a', { class: 'botao botao--claro',
      'data-whatsapp': textoContato + (preco ? ' Podem me informar os tamanhos e a disponibilidade?' : ' Podem me informar tamanhos disponíveis e valor?'),
      href: '#', text: 'Perguntar no WhatsApp' });
    var form = el('form', { class: 'produto__comprar', novalidate: true },
      el('fieldset', { class: 'campo' }, el('legend', { text: 'Tamanho desejado' }), tamanhos, erro),
      el('button', { class: 'botao', type: 'submit', text: 'Adicionar à seleção' }),
      el('div', { class: 'produto__contatos' },
        el('a', { class: 'botao botao--claro', 'data-instagram': 'direct', href: CFG.directUrl, text: 'Perguntar no Direct' }),
        contatoPeca));

    tamanhos.addEventListener('change', function (e) {
      var escolhido = opcoes.find(function (op) { return op.tamanho === e.target.value; });
      if (!escolhido) return;
      contextualizarAtendimento(p, escolhido.tamanho);
      var mensagem = textoContato + ' Tamanho selecionado: ' + rotuloTamanho(escolhido) + '. Podem confirmar a disponibilidade?';
      contatoPeca.dataset.whatsapp = mensagem;
      var destino = CFG.whatsappUrl && CFG.whatsappUrl(mensagem);
      if (destino) contatoPeca.href = destino;
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var marcado = form.querySelector('input[name="tamanho"]:checked');
      if (!marcado) { erro.textContent = 'Escolha um tamanho para continuar.'; tamanhos.querySelector('input').focus(); return; }
      erro.textContent = '';
      sacola.adicionar(p.id, marcado.value, 1);
      abrirSacola();
    });

    var galeria = el('div', { class: 'produto__galeria' + (p.fotos.length === 1 ? ' produto__galeria--unica' : '') });
    p.fotos.forEach(function (_, i) { galeria.appendChild(arte(p, i, { prioridade: i === 0 })); });

    var detalhes = el('div', { class: 'detalhes' },
      el('details', null, el('summary', { text: 'Como consultar' }), el('div', { class: 'conteudo', text: 'Adicione os looks à sua seleção e envie a lista pelo Direct do Instagram. A loja responde com valores, tamanhos disponíveis, formas de pagamento e frete.' })),
      el('details', null, el('summary', { text: 'Envio' }), el('div', { class: 'conteudo', text: 'Loja física em Sertânia (PE), com envio para todo o Brasil. Informe seu CEP no atendimento para calcular o frete.' })));
    if (p.post) {
      detalhes.appendChild(el('p', { class: 'produto__post' },
        el('a', { class: 'link-sublinhado', href: urlPost(p), target: '_blank', rel: 'noopener noreferrer', text: 'Ver a publicação no Instagram' })));
    }
    if (p.fonte && p.marca) {
      detalhes.appendChild(el('p', { class: 'produto__credito', text: 'Foto: ' + p.marca + ', uso autorizado. ' },
        el('a', { class: 'link-sublinhado', href: p.fonte, target: '_blank', rel: 'noopener noreferrer', text: 'Ver na loja oficial' })));
    }

    var temProvador = Object.prototype.hasOwnProperty.call(PROVADORES, p.id);
    alvo.replaceChildren(
      galeria,
      el('div', { class: 'produto__info' },
        el('h1', { class: 'titulo-l', text: p.nome }),
        el('p', { class: 'produto__meta', text: p.categoria + (p.marca ? ' · ' + p.marca : '') }),
        el('p', { class: 'produto__preco', text: preco || 'Valor e tamanhos sob consulta' }),
        preco ? el('p', { class: 'produto__consulta', text: tamanhosInformados.length ? 'Confirme a disponibilidade com a loja.' : 'Tamanhos e disponibilidade sob consulta.' }) : null,
        el('p', { class: 'produto__desc', text: p.descricao || '' }),
        temProvador ? el('p', null,
          el('a', { class: 'link-sublinhado', href: '#provador-da-peca', text: 'Ver a peça em movimento' })) : null,
        form,
        detalhes));
    if (temProvador) montarProvadorDaPeca(p, alvo);
    montarRelacionados(p, alvo);
    montarBarraAcao(p, form);
    preencherLinksInstagram();
  }

  function montarProvadorDaPeca(p, alvo) {
    var v = PROVADORES[p.id];
    var src = BASE + 'media/provador-' + v[0] + '.mp4';
    var secao = el('section', { id: 'provador-da-peca', class: 'produto__provador', 'aria-labelledby': 'titulo-provador-da-peca' },
      el('h2', { id: 'titulo-provador-da-peca', class: 'titulo-m', text: 'Provador virtual' }),
      el('p', { id: 'nota-provador-da-peca', class: 'texto', text: 'Simulação gerada por IA. Confira as fotos reais acima para ver a cor e os detalhes da peça.' }),
      el('video', { controls: true, playsinline: true, preload: 'none', poster: BASE + 'img/provador-' + v[0] + '.jpg',
          width: v[1], height: v[2], 'aria-labelledby': 'titulo-provador-da-peca', 'aria-describedby': 'nota-provador-da-peca' },
        el('source', { src: src, type: 'video/mp4' }), el('a', { href: src, text: 'Abrir vídeo da peça' })));
    alvo.insertAdjacentElement('afterend', secao);
  }

  /* "Complete o look": até 4 peças, primeiro da mesma categoria, depois da mesma marca e as novidades. */
  function montarRelacionados(p, alvo) {
    var outros = produtos.filter(function (o) { return o.id !== p.id; });
    var pontos = function (o) {
      return (o.categoria === p.categoria ? 4 : 0) + (p.marca && o.marca === p.marca ? 2 : 0) + (o.novidade ? 1 : 0);
    };
    var escolhidos = outros
      .map(function (o, i) { return { o: o, i: i }; })
      .sort(function (a, b) { return pontos(b.o) - pontos(a.o) || a.i - b.i; })
      .slice(0, 4)
      .map(function (x) { return x.o; });
    if (!escolhidos.length) return;
    var grade = el('div', { class: 'grade' });
    grade.replaceChildren.apply(grade, escolhidos.map(cartao));
    var secao = el('section', { class: 'relacionados', 'aria-labelledby': 't-relacionados' },
      el('div', { class: 'secao__cabeca' },
        el('h2', { class: 'titulo-l', id: 't-relacionados' }, 'Complete o ', el('em', { text: 'look' })),
        el('a', { class: 'link-sublinhado', href: BASE + 'colecao.html?categoria=' + encodeURIComponent(p.categoria), text: 'Mais em ' + p.categoria })),
      grade);
    alvo.parentNode.appendChild(secao);
    revelar(secao);
  }

  /* Barra fixa no celular (o CSS a esconde no computador): aparece quando o botão principal sai da tela. */
  function montarBarraAcao(p, form) {
    var principal = form.querySelector('button[type="submit"]');
    var botao = el('button', { class: 'botao', type: 'button' });
    var atualizarTexto = function () {
      var marcado = form.querySelector('input[name="tamanho"]:checked');
      botao.textContent = marcado ? 'Adicionar · ' + marcado.value : 'Escolher tamanho';
    };
    botao.addEventListener('click', function () {
      if (form.querySelector('input[name="tamanho"]:checked')) { principal.click(); return; }
      var campo = form.querySelector('.campo');
      var suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      campo.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'center' });
      var primeiro = form.querySelector('input[name="tamanho"]');
      if (primeiro) primeiro.focus({ preventScroll: true });
    });
    form.addEventListener('change', atualizarTexto);
    atualizarTexto();
    var barra = el('div', { class: 'barra-acao', role: 'region', 'aria-label': 'Ação rápida' },
      el('p', { class: 'barra-acao__nome', text: p.nome }), botao);
    document.body.appendChild(barra);
    document.documentElement.classList.add('com-barra-acao');
    if (!('IntersectionObserver' in window)) { barra.classList.add('visivel'); return; }
    // Some só quando o botão principal está inteiro à vista: descontando o cabeçalho fixo e a própria barra.
    // As margens são medidas de novo ao girar a tela ou mudar o tamanho da fonte.
    var topo = $('.topo');
    var vigia = null, espera = null;
    var vigiar = function () {
      if (vigia) vigia.disconnect();
      var margemTopo = topo ? Math.ceil(topo.getBoundingClientRect().height) : 0;
      var margemBase = Math.ceil(barra.getBoundingClientRect().height) + 16;
      var aoMudar = function (entradas) {
        entradas.forEach(function (e) { barra.classList.toggle('visivel', e.intersectionRatio < 0.99); });
      };
      var opcoes = { rootMargin: '-' + margemTopo + 'px 0px -' + margemBase + 'px 0px', threshold: [0, 0.5, 0.99, 1] };
      // Raiz = esta página (também dentro de iframes); navegadores antigos usam a tela inteira.
      try { vigia = new IntersectionObserver(aoMudar, Object.assign({ root: document }, opcoes)); }
      catch (e) { vigia = new IntersectionObserver(aoMudar, opcoes); }
      vigia.observe(principal);
    };
    window.addEventListener('resize', function () { clearTimeout(espera); espera = setTimeout(vigiar, 200); });
    vigiar();
  }

  /* ---------- Atendimento por WhatsApp ---------- */
  var contextualizarAtendimento = function () {};
  function respostaDivine(pergunta, p) {
    var chave = pergunta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var valor = textoPreco(p);
    var tamanhos = tamanhosDaPeca(p);
    var respostas = [];
    if (/\b(frete|cep|entrega\w*|envi\w*|prazo\w*|correios)\b/.test(chave)) {
      respostas.push('Enviamos para todo o Brasil. A equipe confirma o valor e o prazo do frete pelo WhatsApp.');
    }
    if (/\b(tamanho\w*|numeracao|medida\w*|estoque|disponi\w*|cor|cores)\b/.test(chave)) {
      respostas.push(tamanhos.length ? 'Tamanhos listados: ' + tamanhos.map(rotuloTamanho).join(', ') + '. Confirme a disponibilidade com a loja.' :
        'A loja confirma tamanhos, cores e disponibilidade pelo WhatsApp.');
    }
    if (!/\b(frete|entrega\w*|envio)\b/.test(chave) && /\b(preco\w*|valor\w*|custa\w*|quanto|caro|barato)\b/.test(chave)) {
      respostas.push(valor ? 'Preço exibido na ficha: ' + valor + '.' : 'Os valores disponíveis aparecem na ficha de cada peça. Se não estiver lá, confirme com a loja.');
    }
    if (/\b(troca\w*|devol\w*|reembolso\w*|pagamento\w*|pix|cartao|parcela\w*|desconto\w*)\b/.test(chave)) {
      respostas.push('A equipe pode confirmar as condições para essa compra pelo WhatsApp.');
    }
    if (/\b(endereco|localizacao|sertania|onde fica|retirada|horario\w*|abre|fecha)\b/.test(chave)) {
      respostas.push('Nossa loja fica em Sertânia (PE). A equipe pode informar o endereço, o horário e as opções de retirada.');
    }
    if (respostas.length) return respostas.join(' ');
    if (/^(oi|ola|bom dia|boa tarde|boa noite)[!. ]*$/.test(chave)) {
      return 'Olá! Posso ajudar com preço, tamanhos e envio. O que você quer saber?';
    }
    return 'Não encontrei uma resposta segura para essa pergunta. Você pode continuar com a equipe no WhatsApp.';
  }

  function montarAtendimento() {
    if (!CFG.whatsappUrl || !CFG.whatsappUrl()) return;
    var acao = el('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer', text: 'Abrir WhatsApp' });
    var contexto = el('p', { class: 'atendimento__contexto', hidden: true });
    var peca = null, tamanhoAtual = '', perguntaAtual = '';
    var atualizarLink = function () {
      var texto = peca ? 'Olá, Divine Essence! Vi no site a peça “' + peca.nome + '”.' +
        (tamanhoAtual ? ' Gostaria de consultar o tamanho ' + tamanhoAtual + '.' : ' Podem me ajudar?') :
        'Olá, Divine Essence! Vim pelo site e gostaria de atendimento.';
      if (perguntaAtual) texto += '\nMinha pergunta: ' + perguntaAtual;
      acao.href = CFG.whatsappUrl(texto);
      acao.textContent = perguntaAtual ? 'Continuar no WhatsApp com a pergunta' : 'Abrir WhatsApp';
    };
    contextualizarAtendimento = function (p, tamanho) {
      peca = p;
      var opcao = tamanhosDaPeca(p).find(function (op) { return op.tamanho === tamanho; });
      tamanhoAtual = opcao ? rotuloTamanho(opcao) : (tamanho || '');
      contexto.textContent = 'Sobre a peça: ' + p.nome + (tamanhoAtual ? ' · Tamanho ' + tamanhoAtual : '');
      contexto.hidden = false;
      atualizarLink();
    };
    atualizarLink();
    var logo = function (classe) {
      return el('img', { class: classe, src: BASE + 'img/logo.jpg', alt: '', width: 32, height: 32 });
    };
    var titulo = el('h2', { id: 'atendimento-titulo', class: 'atendimento__titulo', tabindex: '-1', text: 'Como podemos ajudar?' });
    var fechar = el('button', { class: 'atendimento__fechar', type: 'button', 'aria-label': 'Fechar atendimento' }, iconeFechar());
    var campo = el('input', { id: 'atendimento-pergunta', type: 'text', maxlength: 200, required: true,
      autocomplete: 'off', placeholder: 'Ex.: Quanto custa?', 'aria-describedby': 'atendimento-privacidade' });
    var resposta = el('p', { class: 'atendimento__resposta', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var form = el('form', { class: 'atendimento__form' },
      el('label', { for: 'atendimento-pergunta', text: 'Pergunte ao assistente' }),
      el('div', { class: 'atendimento__entrada' }, campo,
        el('button', { type: 'submit', text: 'Perguntar' })),
      el('p', { id: 'atendimento-privacidade', text: 'Não informe dados pessoais. A pergunta fica no site até você escolher abrir o WhatsApp.' }));
    form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      var nova = campo.value.trim().replace(/\s+/g, ' ').slice(0, 200);
      if (!nova) {
        resposta.textContent = 'Digite uma pergunta para continuar.';
        campo.focus();
        return;
      }
      // Evita levar ao WhatsApp dados como CPF, telefone completo ou cartão.
      if (/(?:\d[ .()-]*){11}/.test(nova)) {
        perguntaAtual = '';
        atualizarLink();
        resposta.textContent = 'Retire números de documentos, telefone ou cartão antes de continuar.';
        campo.focus();
        return;
      }
      perguntaAtual = nova;
      atualizarLink();
      resposta.textContent = respostaDivine(nova, peca);
    });
    var painel = el('section', { id: 'atendimento-painel', class: 'atendimento__painel', 'aria-labelledby': 'atendimento-titulo', hidden: true },
      el('div', { class: 'atendimento__topo' }, logo('atendimento__logo'), titulo, fechar),
      el('p', { class: 'atendimento__intro', text: 'Assistente da Divine Essence. Tire dúvidas aqui ou fale com a loja pelo WhatsApp.' }),
      contexto, form, resposta);
    [
      ['Como consultar tamanhos e disponibilidade?', 'Informe o nome da peça e o tamanho que procura. A loja confirma a disponibilidade pelo atendimento.'],
      ['Como consultar o preço?', 'Consulte o valor da peça com a loja. Envie o nome do look pelo WhatsApp.'],
      ['Vocês enviam para outras cidades?', 'Sim! A loja fica em Sertânia (PE) e envia para todo o Brasil. Informe seu CEP à loja para consultar o frete.']
    ].forEach(function (item) {
      painel.appendChild(el('details', { class: 'atendimento__duvida', name: 'atendimento-duvidas' },
        el('summary', { text: item[0] }), el('p', { text: item[1] })));
    });
    painel.appendChild(acao);

    var botao = el('button', { class: 'atendimento__atalho', type: 'button', 'aria-label': 'Atendimento pelo WhatsApp',
      'aria-expanded': 'false', 'aria-controls': 'atendimento-painel' }, logo('atendimento__logo'), el('span', { text: 'Atendimento' }));
    var bloco = el('div', { id: 'atendimento-whatsapp', class: 'atendimento' }, botao, painel);
    var alternar = function (aberto, restaurarFoco) {
      painel.hidden = !aberto;
      botao.setAttribute('aria-expanded', String(aberto));
      if (aberto) titulo.focus({ preventScroll: true });
      else if (restaurarFoco) botao.focus({ preventScroll: true });
    };
    botao.addEventListener('click', function () { alternar(painel.hidden, true); });
    fechar.addEventListener('click', function () { alternar(false, true); });
    document.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape' && !painel.hidden && !document.body.classList.contains('sacola-aberta')) {
        evento.preventDefault();
        alternar(false, bloco.contains(document.activeElement));
      }
    });
    document.addEventListener('click', function (evento) {
      if (!painel.hidden && !bloco.contains(evento.target)) alternar(false, false);
    });
    document.body.appendChild(bloco);
  }

  /* O destaque toca uma vez ao entrar na tela; as fichas continuam sob comando. */
  function prepararProvadorAutomatico() {
    var video = $('[data-provador-auto]');
    if (!video || !('IntersectionObserver' in window)) return;
    var movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (movimentoReduzido.matches) return;
    var observador = new IntersectionObserver(function (entradas) {
      if (!entradas.some(function (entrada) { return entrada.isIntersecting && entrada.intersectionRatio >= 0.35; })) return;
      observador.disconnect();
      if (movimentoReduzido.matches || !video.paused || video.currentTime > 0) return;
      video.muted = true;
      var reproducao = video.play();
      if (reproducao && reproducao.catch) reproducao.catch(function () { /* controles continuam disponíveis */ });
    }, { threshold: 0.35 });
    video.addEventListener('play', function () { observador.disconnect(); }, { once: true });
    observador.observe(video);
  }

  /* ---------- início ---------- */
  function iniciar() {
    montarGaveta();
    prepararProvadorAutomatico();
    montarAtendimento();
    iniciarMenu();
    preencherLinksInstagram();
    revelar(document);
    atualizarSacola();

    catalogo = carregarProdutos();
    catalogo.then(function () {
      atualizarSacola();
      paginaInicio();
      paginaColecao();
      paginaProduto();
    }).catch(function () {
      catalogoFalhou = true;
      ['#novidades', '#colecao', '#produto'].forEach(function (s) {
        var n = $(s);
        if (n) mensagemErro(n, 'Não foi possível carregar as peças agora. Tente atualizar a página.');
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
