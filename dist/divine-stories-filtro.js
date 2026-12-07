/*!
 * divine-stories-filtro.js
 * Filtro por categoria para a seção #stories (Divine Essence Moda | Coleções).
 *
 * - Vanilla JS, sem dependências, autocontido (IIFE).
 * - Melhoria progressiva: sem JS, todos os cartões continuam visíveis e
 *   nenhum controle de filtro é exibido.
 * - Não altera textos, links (WhatsApp) nem a ordem dos cartões; apenas
 *   alterna o atributo `hidden` em .story-card e insere a barra de filtro
 *   antes de .story-grid.
 * - Categorias lidas do texto de `.badge` de cada cartão, na ordem em que
 *   aparecem. "Todos" é o padrão.
 *
 * Uso: <link rel="stylesheet" href="divine-stories-filtro.css">
 *      <script src="divine-stories-filtro.js" defer></script>
 */
(function () {
  "use strict";

  var SECTION_SELECTOR = "#stories";
  var GRID_SELECTOR = ".story-grid";
  var CARD_SELECTOR = ".story-card";
  var BADGE_SELECTOR = ".badge";
  var ALL = "__todos__";
  var INIT_FLAG = "data-story-filter-ready";

  function normalize(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function keyOf(label) {
    return normalize(label).toLocaleLowerCase("pt-BR");
  }

  function pecas(n) {
    return n + (n === 1 ? " peça" : " peças");
  }

  function statusText(count, label) {
    if (label === null) {
      return "Mostrando todas as " + pecas(count) + ".";
    }
    return "Mostrando " + pecas(count) + " em " + label + ".";
  }

  function directCards(grid) {
    var out = [];
    var children = grid.children;
    for (var i = 0; i < children.length; i++) {
      if (children[i].matches(CARD_SELECTOR)) out.push(children[i]);
    }
    return out;
  }

  function init(root) {
    var doc = root && root.querySelector ? root : document;
    var section = doc.querySelector(SECTION_SELECTOR);
    if (!section || section.hasAttribute(INIT_FLAG)) return null;

    var grid = section.querySelector(GRID_SELECTOR);
    if (!grid) return null;

    var cards = directCards(grid);
    if (cards.length < 2) return null;

    // Coleta as categorias na ordem de aparição.
    var categories = []; // { key, label, count }
    var byKey = Object.create(null);
    var cardKeys = cards.map(function (card) {
      var badge = card.querySelector(BADGE_SELECTOR);
      var label = badge ? normalize(badge.textContent) : "";
      if (!label) return null; // sem categoria: aparece só em "Todos"
      var key = keyOf(label);
      if (!byKey[key]) {
        byKey[key] = { key: key, label: label, count: 0 };
        categories.push(byKey[key]);
      }
      byKey[key].count += 1;
      return key;
    });

    if (categories.length < 2) return null; // nada a filtrar

    var ownerDoc = section.ownerDocument;
    var titleId = (section.querySelector("h2") || {}).id || "";

    var bar = ownerDoc.createElement("div");
    bar.className = "story-filter";

    var group = ownerDoc.createElement("div");
    group.className = "story-filter__options";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Filtrar peças por categoria");
    if (titleId) group.setAttribute("aria-describedby", titleId);

    var status = ownerDoc.createElement("p");
    status.className = "story-filter__status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");

    var buttons = [];

    function makeButton(key, label, count) {
      var btn = ownerDoc.createElement("button");
      btn.type = "button";
      btn.className = "story-filter__btn";
      btn.setAttribute("data-story-filter", key);
      btn.setAttribute("aria-pressed", "false");

      var name = ownerDoc.createElement("span");
      name.className = "story-filter__label";
      name.textContent = label;

      var num = ownerDoc.createElement("span");
      num.className = "story-filter__count";
      num.textContent = String(count);
      num.setAttribute("aria-hidden", "true");

      var sr = ownerDoc.createElement("span");
      sr.className = "story-filter__sr";
      sr.textContent = ", " + pecas(count);

      btn.appendChild(name);
      btn.appendChild(num);
      btn.appendChild(sr);
      group.appendChild(btn);
      buttons.push(btn);
      return btn;
    }

    makeButton(ALL, "Todos", cards.length);
    categories.forEach(function (c) {
      makeButton(c.key, c.label, c.count);
    });

    var current = null;

    function apply(key, announce) {
      if (key !== ALL && !byKey[key]) key = ALL;
      if (key === current) return;
      current = key;

      var visible = 0;
      for (var i = 0; i < cards.length; i++) {
        var show = key === ALL || cardKeys[i] === key;
        if (show) {
          cards[i].hidden = false;
          visible++;
        } else {
          cards[i].hidden = true;
        }
      }

      for (var j = 0; j < buttons.length; j++) {
        var on = buttons[j].getAttribute("data-story-filter") === key;
        buttons[j].setAttribute("aria-pressed", on ? "true" : "false");
      }

      grid.setAttribute("data-story-filter-active", key === ALL ? "todos" : key);

      var text = statusText(visible, key === ALL ? null : byKey[key].label);
      if (announce) {
        // Atualiza imediatamente para evitar anúncios fora de ordem.
        status.textContent = text;
      } else {
        status.textContent = text;
      }
    }

    group.addEventListener("click", function (event) {
      var target = event.target;
      var btn = target && target.closest ? target.closest(".story-filter__btn") : null;
      if (!btn || !group.contains(btn)) return;
      apply(btn.getAttribute("data-story-filter"), true);
    });

    bar.appendChild(group);
    bar.appendChild(status);
    grid.parentNode.insertBefore(bar, grid);

    section.setAttribute(INIT_FLAG, "");
    apply(ALL, false);

    return {
      select: function (labelOrKey) {
        apply(labelOrKey === ALL ? ALL : keyOf(labelOrKey === "Todos" ? "" : labelOrKey) || ALL, true);
      },
      reset: function () {
        apply(ALL, true);
      }
    };
  }

  // Exposição mínima para testes/depuração (não é necessária para uso).
  if (typeof window !== "undefined") {
    window.DivineStoriesFiltro = { init: init };
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        init(document);
      });
    } else {
      init(document);
    }
  }
})();

