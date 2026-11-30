(function () {
  "use strict";
  var A = window.ARCHIVES || { subjects: [], lessons: [], rules: [] };
  var $ = function (s) { return document.querySelector(s); };
  var main = $("#main");

  var ICONS = {
    "metamorphose": '<path d="M4 18c3-6 6-6 8-3s5 3 8-3"/><path d="M14 4l2 2-2 2M10 20l-2-2 2-2"/>',
    "sortilege": '<path d="M4 20L16 8"/><path d="M15 3v3M18 6h3M19 2l-2 2M20 10l-2-1"/>',
    "defense-contre-les-forces-du-mal": '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M12 8v8M8 12h8"/>',
    "botanique": '<path d="M12 21V10"/><path d="M12 13c-5 0-7-4-7-8 4 0 7 3 7 8zM12 11c0-5 3-8 7-8 0 4-2 8-7 8z"/>',
    "histoire-de-la-magie": '<path d="M6 4h10a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10"/><path d="M6 4v16"/>',
    "divination": '<circle cx="12" cy="11" r="7"/><path d="M7 21h10M9 18l-1 3M15 18l1 3"/><path d="M9 9a3 3 0 0 1 3-2"/>',
    "etude-des-creatures-magiques": '<path d="M5 14c0-5 3-9 7-9s7 4 7 9l-3-2-4 6-4-6z"/><circle cx="10" cy="10" r=".8"/><circle cx="14" cy="10" r=".8"/>',
    "etude-moldue": '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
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
  function yearLabel(y) { return y ? (y === 1 ? "1re année" : y + "e année") : "Toutes années"; }

  /* ---------- Markdown minimal ---------- */
  function inline(s) {
    s = esc(s);
    s = s.replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/(^|\s)_([^_]+?)_(?=\s|$|[.,;:!?])/g, "$1<em>$2</em>");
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
        var tag = ordered ? "ol" : "ul";
        out.push("<" + tag + ">" + items.map(function (x) { return "<li>" + inline(x) + "</li>"; }).join("") + "</" + tag + ">"); continue;
      }
      para.push(t); i++;
    }
    flush();
    return out.join("\n");
  }

  /* ---------- Navigation ---------- */
  function nav(active) {
    var h = '<a href="#/"' + (active === "home" ? ' class="active"' : "") + ">" + icon("_") + "Accueil</a>";
    h += '<a href="#/reglement"' + (active === "rules" ? ' class="active"' : "") + ">" + icon("reglement") + "Règlement</a>";
    h += '<div class="nav-title">Disciplines</div>';
    A.subjects.forEach(function (s) {
      h += '<a href="#/d/' + s.slug + '"' + (active === s.slug ? ' class="active"' : "") + ">" + icon(s.slug) + esc(s.name) + '<span class="count">' + s.count + "</span></a>";
    });
    $("#nav").innerHTML = h;
  }
  function bubble(href, slug, title, sub) {
    return '<a class="bubble" href="' + href + '"><span class="emblem">' + icon(slug) + '</span><span class="txt"><strong>' + esc(title) + "</strong>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + '</span><span class="chev">&rsaquo;</span></a>';
  }

  function home() {
    nav("home");
    var h = '<div class="wrap"><div class="hero"><img src="assets/crest.svg" alt="" width="104" height="114"><h1>Ravenwood</h1><p>Les archives des cours de l\'école</p><div class="ornament">&#10022;</div></div>';
    h += '<div class="cards grid">';
    A.subjects.forEach(function (s) { h += bubble("#/d/" + s.slug, s.slug, s.name, s.count + " cours"); });
    h += bubble("#/reglement", "reglement", "Règlement", "Les règles de l'école");
    h += "</div></div>";
    main.innerHTML = h;
  }

  var yearFilter = {};
  function discipline(slug) {
    var s = bySlug(slug);
    if (!s) return notFound();
    nav(slug);
    var list = A.lessons.filter(function (l) { return l.subject === s.name; });
    var years = list.map(function (l) { return l.year; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).sort();
    var cur = yearFilter[slug] || 0;
    var h = '<div class="wrap"><div class="crumbs"><a href="#/">Accueil</a> &rsaquo; ' + esc(s.name) + "</div>";
    h += '<div class="hero left"><h1>' + esc(s.name) + "</h1><p>" + list.length + " cours archivés</p><div class=\"ornament\"></div></div>";
    h += '<div class="years"><button data-y="0"' + (cur ? "" : ' class="on"') + ">Toutes</button>";
    years.forEach(function (y) { h += '<button data-y="' + y + '"' + (cur === y ? ' class="on"' : "") + ">" + yearLabel(y) + "</button>"; });
    h += "</div>";
    years.filter(function (y) { return !cur || y === cur; }).forEach(function (y) {
      h += '<div class="year-h">' + yearLabel(y) + '</div><div class="cards">';
      list.filter(function (l) { return l.year === y; }).forEach(function (l) { h += bubble("#/c/" + l.id, s.slug, l.title, l.summary); });
      h += "</div>";
    });
    h += "</div>";
    main.innerHTML = h;
    main.querySelectorAll(".years button").forEach(function (b) {
      b.onclick = function () { yearFilter[slug] = +b.dataset.y; discipline(slug); };
    });
  }

  function lesson(id) {
    var idx = -1;
    A.lessons.forEach(function (l, i) { if (l.id === id) idx = i; });
    if (idx < 0) return notFound();
    var l = A.lessons[idx], s = subj(l.subject) || { slug: "_", name: l.subject };
    nav(s.slug);
    var meta = [yearLabel(l.year)];
    if (l.author) meta.push("par " + l.author);
    if (l.updated) meta.push("mis à jour le " + l.updated.split("-").reverse().join("/"));
    var h = '<div class="wrap"><div class="crumbs"><a href="#/">Accueil</a> &rsaquo; <a href="#/d/' + s.slug + '">' + esc(s.name) + "</a> &rsaquo; " + esc(l.title) + "</div>";
    h += '<article class="lesson"><header class="lesson-head"><div class="meta">' + esc(s.name) + "</div><h1>" + esc(l.title) + '</h1><div class="meta">' + esc(meta.join(" · ")) + "</div>";
    if (l.summary) h += '<p class="summary">' + esc(l.summary) + "</p>";
    h += '</header><div class="ornament">&#10022;</div><div class="md">' + md(l.content) + "</div></article>";
    var prev = A.lessons[idx - 1], next = A.lessons[idx + 1];
    h += '<div class="pager">';
    h += prev && prev.subject === l.subject ? bubble("#/c/" + prev.id, s.slug, prev.title, "Cours précédent") : "<span></span>";
    h += next && next.subject === l.subject ? bubble("#/c/" + next.id, s.slug, next.title, "Cours suivant") : "<span></span>";
    h += "</div></div>";
    main.innerHTML = h;
  }

  function rules() {
    nav("rules");
    var h = '<div class="wrap"><div class="crumbs"><a href="#/">Accueil</a> &rsaquo; Règlement</div><div class="hero"><h1>Règlement</h1><div class="ornament">&#10022;</div></div><div class="rules">';
    h += A.rules.length ? A.rules.map(function (src, i) { return '<img src="' + esc(src) + '" alt="Règlement, page ' + (i + 1) + '">'; }).join("") : '<p class="empty">Le règlement n\'est pas encore disponible.</p>';
    main.innerHTML = h + "</div></div>";
  }

  function notFound() {
    nav("");
    main.innerHTML = '<div class="wrap"><div class="hero"><h1>Page introuvable</h1><p><a href="#/">Retour à l\'accueil</a></p></div></div>';
  }

  function route() {
    var p = location.hash.replace(/^#\/?/, "").split("/");
    if (!p[0]) home();
    else if (p[0] === "d") discipline(decodeURIComponent(p[1] || ""));
    else if (p[0] === "c") lesson(decodeURIComponent(p[1] || ""));
    else if (p[0] === "reglement") rules();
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
  function openSearch() { modal.hidden = false; input.value = ""; render(); input.focus(); }
  function closeSearch() { modal.hidden = true; }
  function render() {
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
      return '<li><a href="#/c/' + l.id + '"' + (i === 0 ? ' class="sel"' : "") + "><strong>" + esc(l.title) + "</strong><small>" + esc(l.subject + " · " + yearLabel(l.year)) + (snip ? " · ..." + esc(snip) + "..." : "") + "</small></a></li>";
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
    } else if (e.key === "Enter" && links[sel]) { location.hash = links[sel].getAttribute("href"); closeSearch(); }
  });
  res.addEventListener("click", function (e) { if (e.target.closest("a[href]")) closeSearch(); });
  modal.addEventListener("click", function (e) { if (e.target === modal) closeSearch(); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
    else if (e.key === "Escape" && !modal.hidden) closeSearch();
  });
  $("#searchOpen").onclick = openSearch;
  $("#menuBtn").onclick = function () { $("#sidebar").classList.toggle("open"); };
  $("#themeBtn").onclick = function () {
    var dark = document.documentElement.dataset.theme !== "dark";
    if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem("rw-theme", dark ? "dark" : "light"); } catch (e) {}
  };

  route();
})();
