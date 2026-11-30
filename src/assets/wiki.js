// Ravenwood - recherche dans les wikis (onglet "Wikis" de la recherche Ctrl+K).
// Les wikis sont interroges directement depuis le navigateur (ils l'autorisent) ; les titres anglais
// sont traduits automatiquement (MyMemory). Wizarding World ne le permet pas : lien vers sa recherche.
(function () {
  "use strict";
  var tab = "cours", timer = 0, token = 0, ctrl = null;

  function esc(s) { return window.RW.esc(s); }
  function decode(s) { var t = document.createElement("textarea"); t.innerHTML = String(s || ""); return t.value; }
  function strip(s) { return decode(String(s || "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim(); }
  function wikiLink(base, title) { return base + encodeURIComponent(title.replace(/ /g, "_")).replace(/%2F/g, "/"); }
  function translatedPage(url) { return "https://translate.google.com/translate?sl=en&tl=fr&u=" + encodeURIComponent(url); }

  var SOURCES = [
    { id: "hpfr", name: "Wiki Harry Potter", lang: "fr",
      url: function (q) { return "https://harrypotter.fandom.com/fr/api.php?action=query&list=search&srlimit=6&format=json&origin=*&srsearch=" + encodeURIComponent(q); },
      parse: function (r) { return ((r.query || {}).search || []).map(function (s) { return { title: s.title, link: wikiLink("https://harrypotter.fandom.com/fr/wiki/", s.title) }; }); } },
    { id: "hpen", name: "Harry Potter Wiki", lang: "en",
      url: function (q) { return "https://harrypotter.fandom.com/api.php?action=query&list=search&srlimit=6&format=json&origin=*&srsearch=" + encodeURIComponent(q); },
      parse: function (r) { return ((r.query || {}).search || []).map(function (s) { return { title: s.title, link: wikiLink("https://harrypotter.fandom.com/wiki/", s.title) }; }); } },
    { id: "lex", name: "The Harry Potter Lexicon", lang: "en",
      url: function (q) { return "https://www.hp-lexicon.org/wp-json/wp/v2/search?per_page=6&search=" + encodeURIComponent(q); },
      parse: function (r) { return (Array.isArray(r) ? r : []).map(function (s) { return { title: strip(s.title), link: s.url }; }); } },
    { id: "wp", name: "Wikipédia", lang: "fr",
      url: function (q) { return "https://fr.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=5&prop=extracts&exintro=1&explaintext=1&exchars=180&format=json&origin=*&gsrsearch=" + encodeURIComponent(q + " Harry Potter"); },
      parse: function (r) {
        if (r.error) throw new Error(r.error.code === "cirrussearch-too-busy-error" ? "Wikipédia est surchargé, réessaie dans un instant." : r.error.info);
        var pages = (r.query || {}).pages || {};
        return Object.keys(pages).map(function (k) { return pages[k]; }).sort(function (a, b) { return a.index - b.index; })
          .map(function (p) { return { title: p.title, text: (p.extract || "").replace(/\s+/g, " ").trim(), link: wikiLink("https://fr.wikipedia.org/wiki/", p.title) }; });
      } }
  ];

  // Traduction anglais -> francais des titres (gardee pour la session).
  function tr(text) {
    var key = "rw-tr:" + text, hit = null;
    try { hit = sessionStorage.getItem(key); } catch (e) {}
    if (hit) return Promise.resolve(hit);
    return fetch("https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=" + encodeURIComponent(text))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var t = j && j.responseStatus === 200 && !j.quotaFinished ? decode(j.responseData.translatedText) : "";
        if (t && t.toLowerCase() !== text.toLowerCase()) { try { sessionStorage.setItem(key, t); } catch (e) {} return t; }
        return "";
      }).catch(function () { return ""; });
  }

  function itemHtml(src, it, i, n) {
    var en = src.lang === "en";
    return '<li class="wk-item"><a href="' + esc(it.link) + '" target="_blank" rel="noopener"' + (i === 0 && n === 0 ? ' class="sel"' : "") + ">" +
      "<strong" + (en ? ' data-tr="' + esc(it.title) + '"' : "") + ">" + esc(it.title) + "</strong>" +
      (en ? '<small class="wk-orig">' + esc(it.title) + "</small>" : "") +
      (it.text ? "<small>" + esc(it.text) + "</small>" : "") + "</a>" +
      (en ? '<a class="wk-fr" href="' + esc(translatedPage(it.link)) + '" target="_blank" rel="noopener">Lire en français</a>' : "") + "</li>";
  }

  function render(q, res) {
    q = (q || "").trim();
    clearTimeout(timer);
    if (q.length < 3) {
      res.innerHTML = '<li class="wk-hint">Tape au moins 3 lettres : la recherche part vers le Wiki Harry Potter, le Lexicon, Wikipédia et Wizarding World.</li>';
      return;
    }
    res.innerHTML = '<li class="wk-hint">Recherche dans les wikis...</li>';
    timer = setTimeout(function () { run(q, res); }, 400);
  }

  function run(q, res) {
    var me = ++token;
    if (ctrl) ctrl.abort();
    ctrl = window.AbortController ? new AbortController() : null;
    var ww = "https://www.harrypotter.com/search?q=" + encodeURIComponent(q);
    res.innerHTML = SOURCES.map(function (s) {
      return '<li class="wk-src" data-src="' + s.id + '"><div class="wk-head">' + esc(s.name) + (s.lang === "en" ? ' <span class="wk-lang">anglais, titres traduits</span>' : "") +
        '</div><ul class="wk-list"><li class="wk-hint">Recherche...</li></ul></li>';
    }).join("") +
      '<li class="wk-src"><div class="wk-head">Wizarding World <span class="wk-lang">anglais</span></div><ul class="wk-list"><li class="wk-item">' +
      '<a href="' + esc(ww) + '" target="_blank" rel="noopener"><strong>Chercher « ' + esc(q) + ' » sur Wizarding World</strong><small>Le site officiel ne permet pas la recherche depuis un autre site : ouverture de sa page de recherche.</small></a>' +
      '<a class="wk-fr" href="' + esc(translatedPage(ww)) + '" target="_blank" rel="noopener">Ouvrir en français</a></li></ul></li>' +
      '<li class="wk-note">Les mots cherchés sont envoyés aux wikis ; les titres anglais sont traduits automatiquement (MyMemory), la traduction peut être approximative.</li>';
    var shown = 0;
    SOURCES.forEach(function (s) {
      var box = res.querySelector('[data-src="' + s.id + '"] .wk-list');
      fetch(s.url(q), ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) { if (!r.ok) throw new Error("réponse " + r.status); return r.json(); })
        .then(function (j) {
          if (me !== token) return;
          var items = s.parse(j);
          if (!items.length) { box.innerHTML = '<li class="wk-hint">Aucun résultat.</li>'; return; }
          box.innerHTML = items.map(function (it, i) { return itemHtml(s, it, i, shown); }).join(""); shown += items.length;
          box.querySelectorAll("[data-tr]").forEach(function (el) {
            tr(el.dataset.tr).then(function (t) { if (t && me === token) { el.textContent = t; el.parentNode.classList.add("wk-done"); } });
          });
        })
        .catch(function (e) {
          if (me !== token || (e && e.name === "AbortError")) return;
          box.innerHTML = '<li class="wk-hint">Indisponible pour le moment' + (e && e.message ? " (" + esc(e.message) + ")" : "") + ".</li>";
        });
    });
  }

  // Onglets "Nos cours / Wikis" ajoutes sous le champ de recherche.
  function mount(input, rerender) {
    if (document.querySelector(".search-tabs")) return;
    var bar = document.createElement("div");
    bar.className = "search-tabs";
    bar.innerHTML = '<button type="button" data-t="cours" class="on">Nos cours</button><button type="button" data-t="wikis">Wikis (Harry Potter, Lexicon, Wikipédia...)</button>';
    input.insertAdjacentElement("afterend", bar);
    bar.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        tab = b.dataset.t;
        bar.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        input.placeholder = tab === "wikis" ? "Rechercher dans les wikis : un sort, une créature, un personnage..." : "Rechercher un cours, un sort, une créature...";
        rerender(); input.focus();
      };
    });
  }

  window.RWWiki = { active: function () { return tab === "wikis"; }, render: render, mount: mount };
})();
