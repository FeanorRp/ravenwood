(function () {
  "use strict";
  var A = window.ARCHIVES || { subjects: [], lessons: [], rules: [] };
  var $ = function (s) { return document.querySelector(s); };
  var main = $("#main");

  var ICONS = {
    "metamorphose": '<path d="M4 18c3-6 6-6 8-3s5 3 8-3"/><path d="M14 4l2 2-2 2M10 20l-2-2 2-2"/>',
    "sortilege": '<path d="M4 20L16 8"/><path d="M15 3v3M18 6h3M19 2l-2 2M20 10l-2-1"/>',
    "defense-contre-les-forces-du-mal": '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M12 8v8M8 12h8"/>',
    "potions": '<path d="M5 9h14l-1.5 8.5A3 3 0 0 1 14.5 20h-5a3 3 0 0 1-3-2.5z"/><path d="M4 9h16M9 6c0-1.5 1-2 2-2M14 5.5c.5-1 1.5-1.5 2.5-1M9 13h6"/><path d="M7 20l-1 1.5M17 20l1 1.5"/>',
    "botanique": '<path d="M12 21V10"/><path d="M12 13c-5 0-7-4-7-8 4 0 7 3 7 8zM12 11c0-5 3-8 7-8 0 4-2 8-7 8z"/>',
    "histoire-de-la-magie": '<path d="M6 4h10a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10"/><path d="M6 4v16"/>',
    "divination": '<circle cx="12" cy="11" r="7"/><path d="M7 21h10M9 18l-1 3M15 18l1 3"/><path d="M9 9a3 3 0 0 1 3-2"/>',
    "etude-des-creatures-magiques": '<path d="M5 14c0-5 3-9 7-9s7 4 7 9l-3-2-4 6-4-6z"/><circle cx="10" cy="10" r=".8"/><circle cx="14" cy="10" r=".8"/>',
    "etude-moldue": '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    "portail": '<path d="M5 21V10a7 7 0 0 1 14 0v11"/><path d="M3 21h18M9 21v-6a3 3 0 0 1 6 0v6"/><circle cx="12" cy="8" r="1"/>',
    "profs": '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M15 4.5l2.5-1.5L20 4.5v3L17.5 9 15 7.5z"/><path d="M16 14c2.5.3 5 2.3 5 6"/>',
    "gazette": '<path d="M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v10a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12h7M7 15h4"/>',
    "revisions": '<path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-7a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h7z"/><path d="M7 9h3M7 12h3M14 9h3M14 12h3"/>',
    "reglement": '<path d="M7 4h11v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2v-2h11v2a2 2 0 0 0 2 2"/><path d="M7 4a2 2 0 0 0-2 2v10M10 8h5M10 11h5"/>',
    "_": '<path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8"/>'
  };
  function icon(slug) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[slug] || ICONS._) + "</svg>";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function subj(name) { return A.subjects.filter(function (s) { return s.name === name; })[0]; }
  function bySlug(slug) { return A.subjects.filter(function (s) { return s.slug === slug; })[0]; }
  function yearLabel(y) { return y ? (y === 1 ? "1re année" : y + "e année") : "Généralités"; }

  /* ---------- Markdown minimal ---------- */
  function inline(s) {
    // echappements Markdown (\* \_ ...) : proteges pendant la mise en forme
    var keep = [];
    s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, function (m, c) { keep.push(c); return "\uE000" + (keep.length - 1) + "\uE001"; });
    s = esc(s);
    // gras, avec italique possible a l'interieur : **texte *Nom* texte**
    s = s.replace(/\*\*((?:[^*]|\*[^*\s][^*]*\*)+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/(^|\s)_([^_]+?)_(?=\s|$|[.,;:!?])/g, "$1<em>$2</em>");
    s = s.replace(/\uE000(\d+)\uE001/g, function (m, i) { return esc(keep[+i]); });
    return s;
  }
  function md(text) {
    var lines = text.split("\n"), out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push("<p>" + para.map(inline).join("<br>") + "</p>"); para = []; } }
    while (i < lines.length) {
      var l = lines[i], t = l.trim(), m;
      if (!t) { flush(); i++; continue; }
      if ((m = t.match(/^!\[([^\]]*)\]\((assets\/img\/[^)\s]+)\)$/))) { flush(); out.push('<figure><img src="' + esc(m[2]) + '" alt="' + esc(m[1]) + '" loading="lazy"></figure>'); i++; continue; }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { flush(); out.push("<hr>"); i++; continue; }
      if ((m = t.match(/^(#{1,4})\s+(.*)$/))) { flush(); var n = Math.min(m[1].length + 1, 4); out.push("<h" + n + ">" + inline(m[2].replace(/#+$/, "")) + "</h" + n + ">"); i++; continue; }
      if (t.charAt(0) === ">") {
        flush(); var q = [];
        while (i < lines.length && lines[i].trim().charAt(0) === ">") { q.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
        out.push("<blockquote>" + q.map(inline).join("<br>") + "</blockquote>"); continue;
      }
      if (t.charAt(0) === "|") {
        flush(); var rows = [];
        while (i < lines.length && lines[i].trim().charAt(0) === "|") { rows.push(lines[i].trim()); i++; }
        var cells = function (r) { return r.replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); };
        var h = "<table>", body = rows, head = null;
        if (rows.length > 1 && /^\|?\s*:?-{2,}/.test(rows[1])) { head = cells(rows[0]); body = rows.slice(2); }
        if (head) h += "<thead><tr>" + head.map(function (c) { return "<th>" + inline(c) + "</th>"; }).join("") + "</tr></thead>";
        h += "<tbody>" + body.map(function (r) { return "<tr>" + cells(r).map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
        out.push(h); continue;
      }
      if (/^([-*+]|\d+[.)])\s+/.test(t)) {
        flush(); var ordered = /^\d/.test(t), items = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) && (/^\s*\d/.test(lines[i]) === ordered)) {
          items.push(lines[i].trim().replace(/^([-*+]|\d+[.)])\s+/, "")); i++;
        }
        var tag = ordered ? "ol" : "ul", first = ordered ? parseInt(t, 10) : 1;
        out.push("<" + tag + (first > 1 ? ' start="' + first + '"' : "") + ">" + items.map(function (x) { return "<li>" + inline(x) + "</li>"; }).join("") + "</" + tag + ">"); continue;
      }
      para.push(t); i++;
    }
    flush();
    return out.join("\n");
  }

  /* ---------- Navigation ---------- */
  function nav(active) {
    var h = '<a href="#/"' + (active === "portal" ? ' class="active"' : "") + ">" + icon("portail") + "Portail</a>";
    if (!logged()) { $("#nav").innerHTML = h; return; }
    if (!readers()) { $("#nav").innerHTML = h + '<a href="#/atelier"' + (active === "atelier" ? ' class="active"' : "") + ">" + icon("gazette") + "Atelier Gazette</a>"; return; }
    h += '<a href="#/archives"' + (active === "home" ? ' class="active"' : "") + ">" + icon("_") + "Salle des archives</a>";
    h += '<a href="#/professeurs"' + (active === "profs" ? ' class="active"' : "") + ">" + icon("profs") + "Corps enseignant</a>";
    h += '<a href="#/revisions"' + (active === "revisions" ? ' class="active"' : "") + ">" + icon("revisions") + "Fiches de révision</a>";
    h += '<a href="#/reglement"' + (active === "rules" ? ' class="active"' : "") + ">" + icon("reglement") + "Règlement</a>";
    if (role() === "staff") h += '<a href="#/atelier"' + (active === "atelier" ? ' class="active"' : "") + ">" + icon("gazette") + "Atelier Gazette</a>";
    h += '<div class="nav-title">Disciplines</div>';
    A.subjects.forEach(function (s) {
      h += '<a href="#/d/' + s.slug + '"' + (active === s.slug ? ' class="active"' : "") + ">" + icon(s.slug) + esc(s.name) + '<span class="count">' + s.count + "</span></a>";
    });
    $("#nav").innerHTML = h;
  }
  function bubble(href, slug, title, sub) {
    return '<a class="bubble" href="' + href + '"><span class="emblem">' + icon(slug) + '</span><span class="txt"><strong>' + esc(title) + "</strong>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + '</span><span class="chev">&rsaquo;</span></a>';
  }

  var yearFilter = {};
  function discipline(slug) {
    var s = bySlug(slug);
    if (!s) return notFound();
    nav(slug);
    var list = A.lessons.filter(function (l) { return l.subject === s.name; });
    var years = list.map(function (l) { return l.year; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).sort();
    var cur = yearFilter[slug] || 0;
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; ' + esc(s.name) + "</div>";
    h += '<div class="hero left"><h1>' + esc(s.name) + "</h1><p>" + list.length + " cours archivés</p><div class=\"ornament\"></div></div>";
    h += '<div class="years"><button data-y="0"' + (cur ? "" : ' class="on"') + ">Toutes</button>";
    years.forEach(function (y) { if (y) h += '<button data-y="' + y + '"' + (cur === y ? ' class="on"' : "") + ">" + yearLabel(y) + "</button>"; });
    h += "</div>";
    years.filter(function (y) { return !cur || y === cur; }).forEach(function (y) {
      h += '<div class="year-h">' + yearLabel(y) + '</div><div class="cards">';
      list.filter(function (l) { return l.year === y; }).forEach(function (l) { h += bubble("#/c/" + l.id, s.slug, l.title, l.summary); });
      h += "</div>";
    });
    h += "</div>";
    main.innerHTML = h;
    if (window.RWProfs) window.RWProfs.strip(main.querySelector(".hero"), s.name); // "Enseignee par"
    main.querySelectorAll(".years button").forEach(function (b) {
      b.onclick = function () { yearFilter[slug] = +b.dataset.y; discipline(slug); };
    });
  }

  /* Accueil : salle des archives (une etagere par discipline, cours = volumes). */
  var LEATHER = ["#6b1f24", "#23452f", "#1f2f4f", "#46284f", "#7a5a1f", "#1f4a4a", "#4a2e1c", "#3a3f4a", "#5a1f3a"];
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.max(0, Math.min(255, Math.round(c * k))); }
    return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  function home() {
    nav("home");
    var h = '<div class="wrap wide"><div class="hero"><img class="hero-logo" src="assets/logo.png" alt="Ravenwood"><p>La salle des archives</p><div class="ornament"></div></div>';
    h += '<div class="library">';
    A.subjects.forEach(function (s, si) {
      var base = LEATHER[si % LEATHER.length];
      var list = A.lessons.filter(function (l) { return l.subject === s.name; });
      h += '<section class="shelf"><a class="plaque" href="#/d/' + s.slug + '"><span class="emblem">' + icon(s.slug) + '</span><span><strong>' + esc(s.name) + "</strong><small>" + s.count + " volumes</small></span></a>";
      h += '<div class="books">';
      list.forEach(function (l) {
        var k = hash(l.id), hgt = 132 + (k % 5) * 9, wid = 30 + (k % 3) * 6, tone = 0.8 + ((k >> 3) % 5) * 0.09;
        var c = shade(base, tone);
        h += '<a class="book" href="#/c/' + l.id + '" title="' + esc(l.title + " - " + yearLabel(l.year)) + '" style="--h:' + hgt + "px;--w:" + wid + "px;--c:" + c + ";--c2:" + shade(base, tone * 0.62) + '">' +
          '<span class="band"></span><span class="spine-t">' + esc(l.title) + '</span><span class="yr">' + (l.year || "") + '</span><span class="band b2"></span></a>';
      });
      h += '</div><div class="plank"></div></section>';
    });
    h += '<section class="shelf"><a class="plaque" href="#/reglement"><span class="emblem">' + icon("reglement") + '</span><span><strong>Règlement</strong><small>Les règles de l\'école</small></span></a>' +
      '<div class="books"><a class="book tome" href="#/reglement" style="--h:170px;--w:64px;--c:#5b3a1e;--c2:#3a2412"><span class="band"></span><span class="spine-t">Règlement</span><span class="band b2"></span></a></div><div class="plank"></div></section>';
    main.innerHTML = h + "</div></div>";
  }

  /* ---------- Fiches de revision : synthese en 10 lignes + 10 questions (de la plus facile a la plus difficile) ---------- */
  var NIV = ["", "Facile", "Moyen", "Difficile"];
  function inl(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function reviseHtml(l, alone) {
    var f = l.fiche;
    return '<section class="revise' + (alone ? " alone" : "") + '">' +
      (f.s.length ? '<div class="rev-card" id="rev-fiche"><h2><span class="rev-ico">' + icon("revisions") + "</span>Fiche de révision</h2>" +
        '<ol class="rev-syn">' + f.s.map(function (x) { return "<li>" + inl(x) + "</li>"; }).join("") + "</ol></div>" : "") +
      (f.q.length ? '<div class="rev-card" id="rev-q"><h2><span class="rev-ico">?</span>Questions <small>de la plus facile à la plus difficile</small></h2>' +
        '<div class="rev-tools"><button type="button" data-revall>Tout afficher</button></div><ol class="rev-q">' + f.q.map(function (q) {
          var n = Math.max(1, Math.min(3, q[2] || 1));
          return '<li class="niv-' + n + '"><span class="rev-niv">' + NIV[n] + '</span><details><summary>' + inl(q[0]) + '</summary><p class="rev-r">' + inl(q[1]) + "</p></details></li>";
        }).join("") + "</ol></div>" : "") + "</section>";
  }
  function bindRevise(root) {
    root.querySelectorAll("[data-revall]").forEach(function (b) {
      b.onclick = function () {
        var ds = b.closest(".rev-card").querySelectorAll("details"), open = !Array.prototype.every.call(ds, function (d) { return d.open; });
        ds.forEach(function (d) { d.open = open; }); b.textContent = open ? "Tout masquer" : "Tout afficher";
      };
    });
  }
  var revFilter = "";
  function revisions(slug) { // categorie "Fiches de revision" : cours ayant une fiche, par discipline
    nav("revisions");
    var subs = A.subjects.filter(function (s) { return A.lessons.some(function (l) { return l.subject === s.name && l.fiche; }); });
    var cur = slug && bySlug(slug) ? slug : "";
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Fiches de révision</div>' +
      '<div class="hero"><h1>Fiches de révision</h1><p>Pour chaque cours : l\'essentiel en 10 lignes et 10 questions, de la plus facile à la plus difficile.</p><div class="ornament"></div></div>' +
      '<div class="years"><a class="yr' + (cur ? "" : " on") + '" href="#/revisions">Toutes</a>' +
      subs.map(function (s) { return '<a class="yr' + (cur === s.slug ? " on" : "") + '" href="#/revisions/' + s.slug + '">' + esc(s.name) + "</a>"; }).join("") + "</div>" +
      '<input type="search" class="rev-search" placeholder="Rechercher un cours..." value="' + esc(revFilter) + '">';
    subs.filter(function (s) { return !cur || s.slug === cur; }).forEach(function (s) {
      var ls = A.lessons.filter(function (l) { return l.subject === s.name && l.fiche; });
      h += '<div class="year-h rev-h">' + esc(s.name) + ' <small>' + ls.length + '</small></div><div class="cards rev-cards">' +
        ls.map(function (l) { return bubble("#/r/" + l.id, s.slug, l.title, yearLabel(l.year) + " · 10 questions").replace('class="bubble"', 'class="bubble" data-t="' + esc(l.title.toLowerCase()) + '"'); }).join("") + "</div>";
    });
    main.innerHTML = h + "</div>";
    var se = main.querySelector(".rev-search");
    function f() {
      revFilter = se.value; var q = se.value.toLowerCase().trim();
      main.querySelectorAll(".rev-cards .bubble").forEach(function (b) { b.hidden = !!q && b.dataset.t.indexOf(q) < 0; });
    }
    se.oninput = f; f();
  }
  function revisionOne(id) {
    var l = A.lessons.filter(function (x) { return x.id === id; })[0];
    if (!l || !l.fiche) return notFound();
    var s = subj(l.subject) || { slug: "_", name: l.subject };
    nav("revisions");
    main.innerHTML = '<div class="wrap"><div class="crumbs"><a href="#/revisions">Fiches de révision</a> &rsaquo; <a href="#/revisions/' + s.slug + '">' + esc(s.name) + "</a> &rsaquo; " + esc(l.title) + "</div>" +
      '<div class="hero left"><h1>' + esc(l.title) + "</h1><p>" + esc(s.name) + " · " + esc(yearLabel(l.year)) + ' · <a href="#/c/' + l.id + '">Lire le cours complet &rsaquo;</a></p><div class="ornament"></div></div>' +
      reviseHtml(l, true) + '<p class="rev-foot"><button type="button" class="print-btn">Imprimer la fiche</button></p></div>';
    bindRevise(main);
    main.querySelector(".print-btn").onclick = function () { window.print(); };
  }

  /* Cours : grimoire ouvert (page gauche = fiche + sommaire, page droite = texte). */
  function lesson(id) {
    var idx = -1;
    A.lessons.forEach(function (l, i) { if (l.id === id) idx = i; });
    if (idx < 0) return notFound();
    var l = A.lessons[idx], s = subj(l.subject) || { slug: "_", name: l.subject };
    nav(s.slug);
    var body = md(l.content);
    var tmp = document.createElement("div");
    tmp.innerHTML = body;
    var toc = [];
    tmp.querySelectorAll(tmp.querySelector("h2") ? "h2" : "h3").forEach(function (hh, i) { hh.id = "sec-" + i; toc.push('<li><a href="#" data-sec="sec-' + i + '">' + esc(hh.textContent) + "</a></li>"); });
    // lettrine seulement si le cours commence par un paragraphe d'introduction (jamais au milieu de la page)
    var fp = tmp.firstElementChild && tmp.firstElementChild.tagName === "P" ? tmp.firstElementChild : null, ft = fp ? fp.textContent.trim() : "";
    var dropCls = (!fp || ft.length < 80 || !/^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(ft)) ? " no-drop" : "";
    var prev = A.lessons[idx - 1], next = A.lessons[idx + 1];
    var h = '<div class="wrap wide"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; <a href="#/d/' + s.slug + '">' + esc(s.name) + "</a> &rsaquo; " + esc(l.title) + "</div>";
    h += '<div class="grimoire"><aside class="page left"><div class="page-in">' +
      '<div class="seal">' + icon(s.slug) + "</div>" +
      '<div class="kicker">' + esc(s.name) + "</div><h1>" + esc(l.title) + "</h1>" +
      '<dl class="fiche"><dt>Année</dt><dd>' + esc(yearLabel(l.year)) + "</dd>" +
      (l.author ? "<dt>Auteur</dt><dd>" + esc(l.author) + "</dd>" : "") +
      (l.updated ? "<dt>Mis à jour</dt><dd>" + esc(l.updated.split("-").reverse().join("/")) + "</dd>" : "") + "</dl>" +
      (l.summary ? '<p class="summary">' + esc(l.summary) + "</p>" : "") +
      '<button type="button" class="print-btn">Imprimer / PDF</button>' +
      (toc.length ? '<div class="toc-h">Sommaire</div><ol class="toc">' + toc.join("") + "</ol>" : "") +
      (l.fiche ? '<div class="toc-h">Réviser</div><ul class="toc toc-rev"><li><a href="#" data-sec="rev-fiche">Fiche de révision</a></li><li><a href="#" data-sec="rev-q">Questions</a></li></ul>' : "") +
      '<div class="folio">' + (idx * 2 + 1) + "</div></div></aside>" +
      '<article class="page right"><div class="page-in md' + dropCls + '">' + tmp.innerHTML +
      '<div class="seal-row"><button type="button" class="edit-link seal-btn" data-kind="cours" data-target="' + esc(l.id) + '">' +
      '<span class="wax"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 3C11 4 6 10 5 20"/><path d="M20 3c-1 6-5 10-11 11M9 9l3 3"/></svg></span>' +
      '<span class="lbl">Proposer une modification</span></button></div>' + '<div class="folio">' + (idx * 2 + 2) + "</div></div></article>" +
      (prev && prev.subject === l.subject ? '<a class="ribbon r-prev" href="#/c/' + prev.id + '" title="' + esc(prev.title) + '"><span>&lsaquo; Précédent</span></a>' : "") +
      (next && next.subject === l.subject ? '<a class="ribbon r-next" href="#/c/' + next.id + '" title="' + esc(next.title) + '"><span>Suivant &rsaquo;</span></a>' : "") +
      "</div>";
    if (l.fiche) h += reviseHtml(l, false);
    var pv = prev && prev.subject === l.subject ? prev : null, nx = next && next.subject === l.subject ? next : null;
    if (pv || nx) h += '<nav class="pager">' +
      (pv ? '<a class="pg-prev" href="#/c/' + pv.id + '"><small>&lsaquo; Précédent</small>' + esc(pv.title) + "</a>" : "") +
      (nx ? '<a class="pg-next" href="#/c/' + nx.id + '"><small>Suivant &rsaquo;</small>' + esc(nx.title) + "</a>" : "") + "</nav>";
    main.innerHTML = h + "</div>";
    if (window.RWStaff && window.RWStaff.decorateLesson) window.RWStaff.decorateLesson(main, l);
    var pb = main.querySelector(".print-btn"); if (pb) pb.onclick = function () { window.print(); };
    bindRevise(main);
    main.querySelectorAll("[data-sec]").forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); var t = document.getElementById(a.dataset.sec); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); };
    });
  }

  var RICONS = {
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    minus: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    people: '<circle cx="12" cy="8" r="3"/><path d="M6 20c0-4 3-6 6-6s6 2 6 6"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M2 18c0-2.5 1.3-4 3-4M22 18c0-2.5-1.3-4-3-4"/>',
    scales: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
    cycle: '<path d="M19 8a8 8 0 0 0-14 1M5 16a8 8 0 0 0 14-1"/><path d="M19 3v5h-5M5 21v-5h5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    warning: '<path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    alert: '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 8v4M12 14.5v.5"/>',
    quill: '<path d="M20 3C11 4 6 10 5 20"/><path d="M20 3c-1 6-5 10-11 11M9 9l3 3"/>',
    hand: '<path d="M2 12l4-4 4 2 3-2 4 1 5 4-4 4"/><path d="M7 13l3 3M10 12l4 4M13 11l3 3M3 13l5 5 3-1"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/><path d="M9 18h6"/>',
    wand: '<path d="M4 20L15 9"/><path d="M17 3v3M20 6h-3M19 2l-1 2M21 9l-2-1"/><circle cx="17.5" cy="17.5" r="4"/><path d="M14.7 20.3l5.6-5.6"/>'
  };
  function ricon(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (RICONS[k] || RICONS.star) + "</svg>";
  }
  function ruleItem(r) {
    return '<li><span class="emblem">' + ricon(r.icon) + '</span><div><strong>' + esc(r.name) + "</strong>" +
      (r.strong ? '<em class="forbid">' + esc(r.strong) + "</em>" : "") + "<p>" + esc(r.text) + "</p></div></li>";
  }
  function pointsTable(rows, cls, title) {
    return '<section class="pts ' + cls + '"><h3>' + title + '</h3><table><thead><tr><th>Points</th><th>Motif</th><th>Fréquence</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td><span class="badge">' + esc(r.pts) + "</span></td><td>" + esc(r.motif) + "</td><td>" + esc(r.freq) + "</td></tr>"; }).join("") +
      "</tbody></table></section>";
  }
  function rules() {
    nav("rules");
    var R = window.REGLEMENT;
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Règlement</div><div class="hero"><h1>Règlement</h1><p>Les règles de l\'école</p><div class="ornament"></div></div>';
    if (!R) { main.innerHTML = h + '<p class="empty">Le règlement n\'est pas encore disponible.</p></div>'; return; }
    var B = R.bareme, P = R.professeurs;
    h += '<nav class="rules-toc"><a href="#bareme">' + esc(B.title) + '</a><a href="#professeurs">' + esc(P.title) + "</a></nav>";
    h += '<article class="lesson rules-doc" id="bareme"><header class="lesson-head"><div class="meta">' + esc(B.subtitle) + "</div><h1>" + esc(B.title) + '</h1></header><div class="ornament"></div>';
    h += '<div class="pts-grid">' + pointsTable(B.gains, "gain", "Attribution de points") + pointsTable(B.pertes, "loss", "Retrait de points") + "</div>";
    h += '<h2 class="rules-h">Règles d\'attribution</h2><ul class="rule-list two">' + B.regles.map(ruleItem).join("") + "</ul>";
    h += '<blockquote class="principe"><strong>Principe fondamental :</strong> ' + esc(B.principe) + "</blockquote></article>";
    h += '<article class="lesson rules-doc" id="professeurs"><header class="lesson-head"><div class="meta">' + esc(P.subtitle) + "</div><h1>" + esc(P.title) + '</h1></header><div class="ornament"></div>';
    h += '<ul class="rule-list">' + P.regles.map(ruleItem).join("") + "</ul>";
    h += '<h2 class="rules-h">Rappel</h2><blockquote class="principe">' + esc(P.rappel) + "</blockquote></article>";
    h += '<div class="edit-row"><button type="button" class="edit-link" data-kind="reglement" data-target="reglement">Proposer une modification du règlement</button></div>';
    main.innerHTML = h + "</div>";
    main.querySelectorAll(".rules-toc a").forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); document.getElementById(a.getAttribute("href").slice(1)).scrollIntoView({ behavior: "smooth" }); };
    });
  }

  function notFound() {
    nav("");
    main.innerHTML = '<div class="wrap"><div class="hero"><h1>Page introuvable</h1><p><a href="#/">Retour au portail</a></p></div></div>';
  }

  /* Acces : sans connexion au Portail (code professeur ou Ministere de la Magie), seul le Portail est visible. */
  function role() {
    try { var s = JSON.parse(sessionStorage.getItem("rw-portal") || "null"); return s ? s.role : ""; } catch (e) { return ""; }
  }
  function logged() { return !!role(); }
  function readers() { var r = role(); return r === "prof" || r === "staff"; }  // acces aux archives
  function portalPage() { nav("portal"); window.RWStaff.portal(main); }
  function route() {
    var p = location.hash.replace(/^#\/?/, "").split("/");
    document.documentElement.classList.toggle("rw-locked", !readers());
    if (!logged() || !p[0] || p[0] === "portail" || p[0] === "suggestions") portalPage();
    else if (!readers() && p[0] !== "atelier") portalPage();
    else if (p[0] === "archives") home();
    else if (p[0] === "atelier" && role() === "prof") portalPage();  // l'atelier : Gazette et Ministere seulement
    else if (p[0] === "atelier" && window.RWGazette) { nav("atelier"); window.RWGazette.page(main); }
    else if (p[0] === "d") discipline(decodeURIComponent(p[1] || ""));
    else if (p[0] === "c") lesson(decodeURIComponent(p[1] || ""));
    else if (p[0] === "reglement") rules();
    else if (p[0] === "revisions") revisions(decodeURIComponent(p[1] || ""));
    else if (p[0] === "r") revisionOne(decodeURIComponent(p[1] || ""));
    else if (p[0] === "professeurs" && window.RWProfs) { nav("profs"); window.RWProfs.page(main); }
    else notFound();
    $("#sidebar").classList.remove("open");
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);

  /* ---------- Recherche ---------- */
  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  var index = A.lessons.map(function (l) {
    return { l: l, t: norm(l.title), s: norm(l.summary), c: norm(l.content.replace(/[#*>|_-]/g, " ")) };
  });
  var modal = $("#searchModal"), input = $("#globalSearch"), res = $("#globalResults"), sel = 0;
  function openSearch() {
    if (!readers()) return;
    if (window.RWWiki) window.RWWiki.mount(input, render);
    modal.hidden = false; input.value = ""; render(); input.focus();
  }
  function closeSearch() { modal.hidden = true; }
  // Echappe le texte et surligne les mots cherches (comparaison sans accents ni majuscules).
  function hl(text, words) {
    var n = norm(text), marks = [];
    words.forEach(function (w) { var p = 0; if (!w) return; while ((p = n.indexOf(w, p)) >= 0) { marks.push([p, p + w.length]); p += w.length; } });
    if (!marks.length || n.length !== text.length) return esc(text);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = "", at = 0;
    marks.forEach(function (m) { if (m[0] < at) return; out += esc(text.slice(at, m[0])) + '<mark class="hl">' + esc(text.slice(m[0], m[1])) + "</mark>"; at = m[1]; });
    return out + esc(text.slice(at));
  }
  function render() {
    if (window.RWWiki && window.RWWiki.active()) { sel = 0; window.RWWiki.render(input.value, res); return; }
    var q = norm(input.value.trim());
    if (q.length < 2) { res.innerHTML = ""; return; }
    var words = q.split(/\s+/);
    var hits = index.map(function (x) {
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i], ok = false;
        if (x.t.indexOf(w) >= 0) { score += 10; ok = true; }
        if (x.s.indexOf(w) >= 0) { score += 4; ok = true; }
        if (x.c.indexOf(w) >= 0) { score += 1; ok = true; }
        if (!ok) return null;
      }
      return { x: x, score: score };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 30);
    sel = 0;
    res.innerHTML = hits.length ? hits.map(function (h, i) {
      var l = h.x.l, pos = h.x.c.indexOf(words[0]), snip = "";
      if (pos >= 0) { var raw = l.content.replace(/[#*>|_]/g, " ").replace(/\s+/g, " "); var p2 = norm(raw).indexOf(words[0]); snip = raw.substr(Math.max(0, p2 - 50), 140); }
      return '<li><a href="#/c/' + l.id + '"' + (i === 0 ? ' class="sel"' : "") + "><strong>" + hl(l.title, words) + "</strong><small>" + esc(l.subject + " · " + yearLabel(l.year)) + (snip ? " · ..." + hl(snip, words) + "..." : "") + "</small></a></li>";
    }).join("") : '<li><a>Aucun résultat</a></li>';
  }
  input.addEventListener("input", render);
  input.addEventListener("keydown", function (e) {
    var links = res.querySelectorAll("a[href]");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (!links.length) return;
      links[sel].classList.remove("sel");
      sel = (sel + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length;
      links[sel].classList.add("sel"); links[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && links[sel]) {
      var href = links[sel].getAttribute("href");
      if (links[sel].target === "_blank") window.open(href, "_blank", "noopener"); else { location.hash = href; closeSearch(); }
    }
  });
  res.addEventListener("click", function (e) { var a = e.target.closest("a[href]"); if (a && a.target !== "_blank") closeSearch(); });
  modal.addEventListener("click", function (e) { if (e.target === modal) closeSearch(); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
    else if (e.key === "Escape" && !modal.hidden) closeSearch();
  });
  $("#searchOpen").onclick = openSearch;
  $("#menuBtn").onclick = function () { $("#sidebar").classList.toggle("open"); };
  /* Themes (tous sombres) : data-palette sur <html>, memorise dans le navigateur. */
  var THEMES = [
    ["nuit", "Nuit", "#1f1730", "#d4b062"], ["mangemort", "Mangemort", "#0b100d", "#3fbf6f"],
    ["gryffondor", "Gryffondor", "#3a1110", "#e3b23c"], ["serpentard", "Serpentard", "#10261a", "#c9d1d6"],
    ["serdaigle", "Serdaigle", "#14203d", "#cd8f52"], ["poufsouffle", "Poufsouffle", "#16140b", "#f0c53e"]
  ];
  function setPalette(id) {
    if (id === "nuit") delete document.documentElement.dataset.palette; else document.documentElement.dataset.palette = id;
    try { localStorage.setItem("rw-palette", id); } catch (e) {}
    window.dispatchEvent(new Event("rw-palette"));
  }
  $("#themeBtn").onclick = function (e) {
    e.stopPropagation();
    var old = document.querySelector(".theme-menu");
    if (old) { old.remove(); return; }
    var cur = document.documentElement.dataset.palette || "nuit";
    var m = document.createElement("div");
    m.className = "theme-menu"; m.setAttribute("role", "menu");
    m.innerHTML = '<div class="tm-title">Thème</div>' + THEMES.map(function (t) {
      return '<button type="button" role="menuitemradio" aria-checked="' + (t[0] === cur) + '" data-p="' + t[0] + '"' + (t[0] === cur ? ' class="on"' : "") +
        '><span class="sw" style="background:linear-gradient(135deg,' + t[2] + ' 50%,' + t[3] + ' 50%)"></span>' + t[1] + "</button>";
    }).join("");
    document.body.appendChild(m);
    var r = this.getBoundingClientRect();
    m.style.left = Math.max(8, r.right - m.offsetWidth) + "px";
    m.style.top = Math.max(8, r.top - m.offsetHeight - 8) + "px";
    m.querySelectorAll("[data-p]").forEach(function (b) {
      b.onclick = function () { setPalette(b.dataset.p); m.remove(); };
    });
    setTimeout(function () {
      document.addEventListener("click", function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("click", off); } });
    }, 0);
  };

  window.RW = { data: A, md: md, esc: esc, yearLabel: yearLabel, route: route, icon: icon };

  /* ---------- Mise a jour automatique des pages ouvertes ----------
     Toutes les 60 s (et au retour sur l'onglet), compare la version en ligne (?v= de index.html)
     a celle de la page. Si elle a change : rechargement, sauf si une fenetre de saisie est ouverte
     (on affiche alors un bandeau pour ne pas perdre le texte en cours). */
  (function () {
    function ver(html) { var m = /app\.js\?v=(\w+)/.exec(html); return m ? m[1] : ""; }
    var mine = ver(document.documentElement.innerHTML), last = 0, notified = false;
    if (!mine) return;
    function check() {
      if (Date.now() - last < 20000) return;
      last = Date.now();
      fetch("index.html?n=" + last, { cache: "no-store" })
        .then(function (r) { return r.ok ? r.text() : ""; })
        .then(function (html) {
          var v = ver(html);
          if (!v || v === mine) return;
          if (!document.querySelector(".staff-modal")) { location.reload(); return; }
          if (notified) return;
          notified = true;
          var b = document.createElement("div");
          b.className = "rw-update";
          b.innerHTML = 'Le site a été mis à jour. <button type="button">Recharger</button>';
          b.querySelector("button").onclick = function () { location.reload(); };
          document.body.appendChild(b);
        })
        .catch(function () {});
    }
    setInterval(function () { if (!document.hidden) check(); }, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
  })();
  route();
})();
