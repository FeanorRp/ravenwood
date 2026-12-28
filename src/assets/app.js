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
    "astronomie": '<circle cx="12" cy="12" r="4"/><path d="M3 15c3 3 15-1 18-6"/><path d="M18 3l.6 1.4L20 5l-1.4.6L18 7l-.6-1.4L16 5l1.4-.6zM5 5l.4.9.9.4-.9.4L5 7.6l-.4-.9-.9-.4.9-.4z"/>',
    "etude-des-creatures-magiques": '<path d="M5 14c0-5 3-9 7-9s7 4 7 9l-3-2-4 6-4-6z"/><circle cx="10" cy="10" r=".8"/><circle cx="14" cy="10" r=".8"/>',
    "etude-moldue": '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    "portail": '<path d="M5 21V10a7 7 0 0 1 14 0v11"/><path d="M3 21h18M9 21v-6a3 3 0 0 1 6 0v6"/><circle cx="12" cy="8" r="1"/>',
    "profs": '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M15 4.5l2.5-1.5L20 4.5v3L17.5 9 15 7.5z"/><path d="M16 14c2.5.3 5 2.3 5 6"/>',
    "gazette": '<path d="M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v10a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12h7M7 15h4"/>',
    "revisions": '<path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-7a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h7z"/><path d="M7 9h3M7 12h3M14 9h3M14 12h3"/>',
    "reglement": '<path d="M7 4h11v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2v-2h11v2a2 2 0 0 0 2 2"/><path d="M7 4a2 2 0 0 0-2 2v10M10 8h5M10 11h5"/>',
    "edt": '<rect x="4" y="5" width="16" height="15" rx="1.5"/><path d="M4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2"/>',
    "prog": '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M7.5 8l1.5 1.5L11.5 7M7.5 14l1.5 1.5 2.5-2.5M14 8.5h3M14 14.5h3"/>',
    "parcours": '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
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
    var wl = []; // liens entre cours : [[Titre]] ou [[Titre|texte affiche]]
    s = s.replace(/\[\[([^\]|\n]{1,100})(?:\|([^\]\n]{1,100}))?\]\]/g, function (m, t, lbl) { wl.push([t, lbl]); return "\uE002" + (wl.length - 1) + "\uE003"; });
    s = esc(s);
    // gras, avec italique possible a l'interieur : **texte *Nom* texte**
    s = s.replace(/\*\*((?:[^*]|\*[^*\s][^*]*\*)+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/(^|\s)_([^_]+?)_(?=\s|$|[.,;:!?])/g, "$1<em>$2</em>");
    s = s.replace(/\uE000(\d+)\uE001/g, function (m, i) { return esc(keep[+i]); });
    s = s.replace(/\uE002(\d+)\uE003/g, function (m, i) {
      var w = wl[+i], l = findLesson(w[0]), txt = esc((w[1] || w[0]).trim());
      return l ? '<a class="wiki" href="#/c/' + l.id + '" title="' + esc(l.title + " · " + l.subject) + '">' + txt + "</a>" : '<span class="wiki-mort" title="Cours introuvable">' + txt + "</span>";
    });
    return s;
  }
  function slugify(t) { return norm(t).replace(/[^\x00-\x7f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  var titleSlugs = null;
  function findLesson(t) {
    var k = slugify(t); if (!k) return null;
    if (!titleSlugs) { titleSlugs = {}; A.lessons.forEach(function (l) { var x = slugify(l.title); if (!titleSlugs[x]) titleSlugs[x] = l; }); }
    return lessonOf(k) || titleSlugs[k] || null;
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
    if (!readers()) { $("#nav").innerHTML = h + '<a href="#/atelier"' + (active === "atelier" ? ' class="active"' : "") + ">" + icon("gazette") + "Atelier Gazette</a>" + '<a href="#/gazette"' + (active === "gazette" ? ' class="active"' : "") + ">" + icon("gazette") + "Anciens numéros</a>"; return; }
    h += '<a href="#/archives"' + (active === "home" ? ' class="active"' : "") + ">" + icon("_") + "Salle des archives</a>";
    h += '<a href="#/professeurs"' + (active === "profs" ? ' class="active"' : "") + ">" + icon("profs") + "Corps enseignant</a>";
    h += '<a href="#/programme"' + (active === "prog" ? ' class="active"' : "") + ">" + icon("prog") + "Programme par année</a>";
    h += '<a href="#/parcours"' + (active === "parcours" ? ' class="active"' : "") + ">" + icon("parcours") + "Mon parcours</a>";
    h += '<a href="#/revisions"' + (active === "revisions" ? ' class="active"' : "") + ">" + icon("revisions") + "Fiches de révision</a>";
    h += '<a href="#/sorts"' + (active === "sorts" ? ' class="active"' : "") + ">" + icon("sortilege") + "Index des sorts</a>";
    h += '<a href="#/potions"' + (active === "potions" ? ' class="active"' : "") + ">" + icon("potions") + "Index des potions</a>";
    h += '<a href="#/emploi-du-temps"' + (active === "edt" ? ' class="active"' : "") + ">" + icon("edt") + "Emploi du temps</a>";
    h += '<a href="#/reglement"' + (active === "rules" ? ' class="active"' : "") + ">" + icon("reglement") + "Règlement</a>";
    if (role() === "staff") h += '<a href="#/atelier"' + (active === "atelier" ? ' class="active"' : "") + ">" + icon("gazette") + "Atelier Gazette</a>";
    h += '<a href="#/gazette"' + (active === "gazette" ? ' class="active"' : "") + ">" + icon("gazette") + "Anciens numéros</a>";
    h += '<div class="nav-title">Disciplines</div>';
    A.subjects.forEach(function (s) {
      h += '<a href="#/d/' + s.slug + '"' + (active === s.slug ? ' class="active"' : "") + ">" + icon(s.slug) + esc(s.name) + '<span class="count">' + s.count + "</span></a>";
    });
    $("#nav").innerHTML = h;
  }
  /* Cours lus et favoris : gardes dans ce navigateur seulement. */
  function mine(k) { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  function mineSet(k, id, on) { var o = mine(k); if (on) o[id] = 1; else delete o[id]; try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  function prog(n, t) { // barre de lecture : n cours lus sur t
    var pc = t ? Math.round(n * 100 / t) : 0;
    return '<div class="prog" title="' + n + " cours lus sur " + t + '"><span class="prog-bar"><i style="width:' + pc + '%"></i></span><span class="prog-t">' + n + "/" + t + " lus" + (n === t && t ? " · tout lu" : "") + "</span></div>";
  }
  function bubble(href, slug, title, sub) {
    var cid = /^#\/c\//.test(href) ? href.slice(4) : "", lu = cid && mine("rw-lus")[cid], fav = cid && mine("rw-favs")[cid];
    return '<a class="bubble' + (lu ? " is-lu" : "") + (fav ? " is-fav" : "") + '" href="' + href + '"><span class="emblem">' + icon(slug) + '</span><span class="txt"><strong>' + esc(title) + "</strong>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + '</span><span class="chev">&rsaquo;</span></a>';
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
    var lus = mine("rw-lus"), nlu = list.filter(function (l) { return lus[l.id]; }).length;
    h += '<div class="hero left"><h1>' + esc(s.name) + "</h1><p>" + list.length + ' cours archivés <a class="rand-btn" href="#/hasard/' + s.slug + '">Un cours au hasard</a></p>' + prog(nlu, list.length) + '<div class="ornament"></div></div>';
    h += '<div class="years"><button data-y="0"' + (cur ? "" : ' class="on"') + ">Toutes</button>";
    years.forEach(function (y) { if (y) h += '<button data-y="' + y + '"' + (cur === y ? ' class="on"' : "") + ">" + yearLabel(y) + "</button>"; });
    h += "</div>";
    years.filter(function (y) { return !cur || y === cur; }).forEach(function (y) {
      var ly = list.filter(function (l) { return l.year === y; }), ny = ly.filter(function (l) { return lus[l.id]; }).length;
      h += '<div class="year-h">' + yearLabel(y) + (ny ? ' <small class="yr-lus">' + ny + "/" + ly.length + " lus</small>" : "") + '</div><div class="cards">';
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
    var h = '<div class="wrap wide"><div class="hero"><img class="hero-logo" src="assets/logo.png" alt="Ravenwood"><p>La salle des archives</p><p class="hero-acts"><a class="rand-btn" href="#/hasard">Un cours au hasard</a></p><div class="ornament"></div></div>';
    h += '<div class="library">';
    var lus = mine("rw-lus"), favs = mine("rw-favs");
    var last = lastRead(), ll = last && A.lessons.filter(function (l) { return l.id === last.id; })[0];
    if (ll) h += '<a class="bubble resume" href="#/c/' + ll.id + '" data-resume><span class="emblem">' + icon((subj(ll.subject) || {}).slug || "_") + '</span><span class="txt"><small>Reprendre la lecture</small><strong>' + esc(ll.title) + "</strong><span>" + esc(ll.subject) + " · " + esc(yearLabel(ll.year)) + (last.p > .02 ? " · " + Math.round(last.p * 100) + " % lu" : "") + '</span></span><span class="chev">&rsaquo;</span></a>';
    var nd = missDue().length;
    if (nd) h += '<a class="bubble resume due" href="#/revoir"><span class="emblem">' + icon("revisions") + '</span><span class="txt"><small>Révisions du jour</small><strong>' + nd + " question" + (nd > 1 ? "s" : "") + " à revoir aujourd'hui</strong><span>Répétition espacée : les questions ratées reviennent après 1, 3 puis 7 jours</span></span><span class=\"chev\">&rsaquo;</span></a>";
    h += newsHtml();
    var favList = A.lessons.filter(function (l) { return favs[l.id]; });
    function shelfBooks(list, base) {
      var o = "";
      list.forEach(function (l) {
        var k = hash(l.id), hgt = 132 + (k % 5) * 9, wid = 30 + (k % 3) * 6, tone = 0.8 + ((k >> 3) % 5) * 0.09;
        var c = shade(base, tone);
        o += '<a class="book' + (lus[l.id] ? " lu" : "") + (favs[l.id] ? " fav" : "") + '" href="#/c/' + l.id + '" title="' + esc(l.title + " - " + yearLabel(l.year)) + '" style="--h:' + hgt + "px;--w:" + wid + "px;--c:" + c + ";--c2:" + shade(base, tone * 0.62) + '">' +
          '<span class="band"></span><span class="spine-t">' + esc(l.title) + '</span><span class="yr">' + (l.year || "") + '</span><span class="band b2"></span></a>';
      });
      return o;
    }
    if (favList.length) h += '<section class="shelf shelf-fav"><div class="plaque"><span class="emblem">&#9733;</span><span><strong>Mes favoris</strong><small>' + favList.length + " volume" + (favList.length > 1 ? "s" : "") + "</small></span></div>" +
      '<div class="books">' + shelfBooks(favList, "#6b4a12") + '</div><div class="plank"></div></section>';
    A.subjects.forEach(function (s, si) {
      var base = LEATHER[si % LEATHER.length];
      var list = A.lessons.filter(function (l) { return l.subject === s.name; });
      var nlu = list.filter(function (l) { return lus[l.id]; }).length;
      h += '<section class="shelf"><a class="plaque" href="#/d/' + s.slug + '"><span class="emblem">' + icon(s.slug) + '</span><span><strong>' + esc(s.name) + "</strong><small>" + s.count + " volumes" + (nlu ? " · " + nlu + " lu" + (nlu > 1 ? "s" : "") : "") + "</small></span></a>";
      h += '<div class="books">' + shelfBooks(list, base) + '</div><div class="plank"></div></section>';
    });
    h += '<section class="shelf"><a class="plaque" href="#/reglement"><span class="emblem">' + icon("reglement") + '</span><span><strong>Règlement</strong><small>Les règles de l\'école</small></span></a>' +
      '<div class="books"><a class="book tome" href="#/reglement" style="--h:170px;--w:64px;--c:#5b3a1e;--c2:#3a2412"><span class="band"></span><span class="spine-t">Règlement</span><span class="band b2"></span></a></div><div class="plank"></div></section>';
    main.innerHTML = h + "</div></div>";
    infos().then(function (d) { showNext(d); showAnnounce(d); });
    var nw = main.querySelector("[data-news-seen]");
    if (nw) nw.onclick = function () { try { sessionStorage.setItem("rw-prev", new Date().toISOString()); } catch (e) {} nw.closest(".news").remove(); };
    var rs = main.querySelector("[data-resume]"); if (rs) rs.onclick = function () { try { sessionStorage.setItem("rw-resume", "1"); } catch (e) {} };
  }
  /* Nouveautes : cours ajoutes ou modifies depuis la visite precedente (rw-visite, dans ce navigateur). */
  try {
    if (!sessionStorage.getItem("rw-prev")) sessionStorage.setItem("rw-prev", localStorage.getItem("rw-visite") || "-");
    localStorage.setItem("rw-visite", new Date().toISOString());
  } catch (e) {}
  function fdate(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); }
  function newsHtml() {
    var prev = ""; try { prev = sessionStorage.getItem("rw-prev") || ""; } catch (e) {}
    var t = Date.parse(prev); if (!t) return "";
    var list = A.lessons.filter(function (l) { return l.mod && Date.parse(l.mod) > t; })
      .sort(function (a, b) { return Date.parse(b.mod) - Date.parse(a.mod); });
    if (!list.length) return "";
    return '<section class="news"><div class="news-h"><h2>Nouveautés depuis ta dernière visite <small>(' + esc(fdate(prev)) + ')</small></h2><button type="button" data-news-seen>Vu</button></div><ul>' +
      list.slice(0, 8).map(function (l) {
        var nu = l.born && Date.parse(l.born) > t;
        return '<li><a href="#/c/' + l.id + '"><span class="news-tag' + (nu ? " nu" : "") + '">' + (nu ? "Nouveau" : "Mis à jour") + "</span>" + esc(l.title) + " <small>" + esc(l.subject + " · " + fdate(l.mod)) + "</small></a></li>";
      }).join("") + "</ul>" + (list.length > 8 ? '<p class="news-more">Et ' + (list.length - 8) + " autre" + (list.length > 9 ? "s" : "") + ".</p>" : "") + "</section>";
  }
  function lastRead() { try { return JSON.parse(localStorage.getItem("rw-last") || "null"); } catch (e) { return null; } }
  var readingId = "", readT = 0; // cours affiche : on retient la position de lecture
  window.addEventListener("scroll", function () {
    if (!readingId || readT) return;
    readT = setTimeout(function () {
      readT = 0; if (!readingId) return;
      var max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, scrollY / max) : 0;
      try { localStorage.setItem("rw-last", JSON.stringify({ id: readingId, p: Math.round(p * 1000) / 1000 })); } catch (e) {}
    }, 600);
  }, { passive: true });

  /* ---------- Fiches de revision : synthese en 10 lignes + 10 questions (de la plus facile a la plus difficile) ---------- */
  var NIV = ["", "Facile", "Moyen", "Difficile"];
  function inl(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function reviseHtml(l, alone) {
    var f = l.fiche;
    return '<section class="revise' + (alone ? " alone" : "") + '">' +
      (f.s.length ? '<div class="rev-card" id="rev-fiche"><h2><span class="rev-ico">' + icon("revisions") + "</span>Fiche de révision</h2>" +
        '<ol class="rev-syn">' + f.s.map(function (x) { return "<li>" + inl(x) + "</li>"; }).join("") + "</ol></div>" : "") +
      (f.q.length ? '<div class="rev-card" id="rev-q" data-qid="' + esc(l.id) + '"><h2><span class="rev-ico">?</span>Questions <small>de la plus facile à la plus difficile</small></h2>' +
        '<div class="rev-tools"><span class="quiz-best"></span><button type="button" data-cards>Cartes mémoire</button><button type="button" data-quiz>Mode quiz</button><button type="button" data-revall>Tout afficher</button></div><p class="quiz-res" hidden></p><ol class="rev-q">' + f.q.map(function (q, i) {
          var n = Math.max(1, Math.min(3, q[2] || 1)), mk = q[3] != null ? q[3] + "#" + q[4] : l.id + "#" + i;
          return '<li class="niv-' + n + '" data-mk="' + esc(mk) + '"><span class="rev-niv">' + NIV[n] + '</span><details><summary>' + inl(q[0]) + '</summary><p class="rev-r">' + inl(q[1]) + "</p></details></li>";
        }).join("") + "</ol></div>" : "") + "</section>";
  }
  function bindRevise(root) {
    root.querySelectorAll("[data-revall]").forEach(function (b) {
      b.onclick = function () {
        var ds = b.closest(".rev-card").querySelectorAll("details"), open = !Array.prototype.every.call(ds, function (d) { return d.open; });
        ds.forEach(function (d) { d.open = open; }); b.textContent = open ? "Tout masquer" : "Tout afficher";
      };
    });
    root.querySelectorAll("[data-cards]").forEach(function (b) {
      b.onclick = function () {
        flashcards(Array.prototype.map.call(b.closest(".rev-card").querySelectorAll(".rev-q > li"), function (li) {
          return { q: li.querySelector("summary").innerHTML, r: li.querySelector(".rev-r").innerHTML, mk: li.dataset.mk, n: li.querySelector(".rev-niv").textContent };
        }));
      };
    });
    /* Mode quiz : on revele chaque reponse puis on dit si on la savait ; meilleur score garde ici. */
    root.querySelectorAll("[data-quiz]").forEach(function (b) {
      var card = b.closest(".rev-card"), key = "rw-quiz-" + card.dataset.qid, items = card.querySelectorAll(".rev-q > li");
      var best = card.querySelector(".quiz-best"), res = card.querySelector(".quiz-res"), all = card.querySelector("[data-revall]");
      var n = items.length, score = 0, done = 0;
      function showBest() { var v = localStorage.getItem(key); best.textContent = v !== null ? "Meilleur score : " + v + "/" + n : ""; }
      function finish() {
        var v = +(localStorage.getItem(key) || -1), rec = score > v;
        if (rec) try { localStorage.setItem(key, String(score)); } catch (e) {}
        res.hidden = false;
        res.innerHTML = "<strong>Score : " + score + "/" + n + "</strong>" + (rec ? " · nouveau record" : "") + ' <button type="button" data-qagain>Recommencer</button>';
        res.querySelector("[data-qagain]").onclick = start; showBest();
      }
      function start() {
        score = 0; done = 0; card.classList.add("quizzing"); res.hidden = true; all.hidden = true; b.textContent = "Quitter le quiz";
        items.forEach(function (li) {
          li.classList.remove("q-ok", "q-ko"); var d = li.querySelector("details"); d.open = false;
          var old = li.querySelector(".quiz-ans"); if (old) old.remove();
          var a = document.createElement("div"); a.className = "quiz-ans"; a.hidden = true;
          a.innerHTML = '<button type="button" data-ok>Je savais</button><button type="button" data-ko>Je ne savais pas</button>';
          li.appendChild(a);
          d.ontoggle = function () { if (d.open && !li.classList.contains("q-ok") && !li.classList.contains("q-ko")) a.hidden = false; };
          a.onclick = function (e) {
            var ok = e.target.closest("[data-ok]"), ko = e.target.closest("[data-ko]"); if (!ok && !ko) return;
            li.classList.add(ok ? "q-ok" : "q-ko"); if (ok) score++; done++; a.remove(); missMark(li.dataset.mk, !ok);
            if (done === n) finish();
          };
        });
      }
      function stop() {
        card.classList.remove("quizzing"); res.hidden = true; all.hidden = false; b.textContent = "Mode quiz";
        items.forEach(function (li) { li.classList.remove("q-ok", "q-ko"); var a = li.querySelector(".quiz-ans"); if (a) a.remove(); li.querySelector("details").ontoggle = null; });
      }
      b.onclick = function () { if (card.classList.contains("quizzing")) stop(); else start(); };
      showBest();
    });
  }
  /* Cartes memoire : une question a la fois, on retourne la carte puis on dit si on savait (clavier et glisser sur mobile). */
  function flashcards(all) {
    if (!all.length) return;
    var list = all.slice(), i = 0, ok = 0, ko = [], flipped = false, back = document.activeElement, box = document.createElement("div"), x0 = null;
    box.className = "fc-view"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Cartes mémoire");
    function paint(turn) {
      if (i >= list.length) {
        box.innerHTML = '<div class="fc-end"><h2>Série terminée</h2><p><strong>' + ok + " / " + list.length + "</strong> " + (ok > 1 ? "réponses sues" : "réponse sue") + ".</p>" +
          '<div class="fc-acts">' + (ko.length ? '<button type="button" class="fc-ok" data-redo>Revoir les ' + ko.length + " ratée" + (ko.length > 1 ? "s" : "") + "</button>" : "") +
          '<button type="button" data-restart>Recommencer</button><button type="button" data-close>Fermer</button></div></div>';
        box.querySelector(".fc-acts button").focus(); return;
      }
      var c = list[i];
      box.innerHTML = '<div class="fc-box"><div class="fc-top"><span>Carte ' + (i + 1) + " / " + list.length + '</span><span class="fc-niv">' + esc(c.n) + '</span><button type="button" class="fc-x" data-close aria-label="Fermer" title="Fermer">&times;</button></div>' +
        '<div class="fc-card' + (flipped ? " flip" : "") + (turn ? " turn" : "") + '" data-flip tabindex="0" role="button" aria-label="' + (flipped ? "Réponse" : "Question, appuie pour retourner") + '">' +
        "<small>" + (flipped ? "Réponse" : "Question") + "</small><div>" + (flipped ? c.r : c.q) + "</div></div>" +
        '<div class="fc-acts">' + (flipped ? '<button type="button" class="fc-ko" data-ko>&larr; Je ne savais pas</button><button type="button" class="fc-ok" data-ok>Je savais &rarr;</button>' : '<button type="button" data-flip>Retourner la carte</button>') +
        '</div><p class="fc-help">Espace : retourner · flèches : je savais / je ne savais pas · Échap : fermer</p></div>';
      box.querySelector(".fc-card").focus();
    }
    function flip() { if (i < list.length) { flipped = !flipped; paint(true); } }
    function answer(yes) { if (!flipped || i >= list.length) return; var c = list[i]; if (yes) ok++; else ko.push(c); missMark(c.mk, !yes); i++; flipped = false; paint(); }
    function reset(l) { list = l; ko = []; i = 0; ok = 0; flipped = false; paint(); }
    function close() { box.remove(); document.removeEventListener("keydown", key, true); window.removeEventListener("hashchange", close); if (back && back.focus) back.focus(); }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.target && e.target.closest && e.target.closest(".fc-acts")) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
      else if (e.key === "ArrowRight") answer(true); else if (e.key === "ArrowLeft") answer(false);
    }
    box.onclick = function (e) {
      if (e.target === box) return close();
      var t = e.target.closest("[data-close],[data-flip],[data-ok],[data-ko],[data-redo],[data-restart]"); if (!t) return;
      if (t.hasAttribute("data-close")) close(); else if (t.hasAttribute("data-flip")) flip();
      else if (t.hasAttribute("data-ok")) answer(true); else if (t.hasAttribute("data-ko")) answer(false);
      else if (t.hasAttribute("data-redo")) reset(ko); else reset(all.slice());
    };
    box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 60 && flipped) answer(dx > 0);
    }, { passive: true });
    document.addEventListener("keydown", key, true);
    window.addEventListener("hashchange", close);
    document.body.appendChild(box);
    paint();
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
    h += '<div class="exam-cta">' + (cur ? '<a class="exam-btn" href="#/examen/' + cur + '">Examen blanc de ' + esc(bySlug(cur).name) + " &rsaquo;</a>" : "") +
      '<a class="exam-btn" href="#/examen">Examen blanc toutes disciplines &rsaquo;</a><small>10 questions tirées au hasard dans les fiches, score sur 10.</small>' +
      (function (n, all) { return all ? '<a class="exam-btn exam-miss" href="#/revoir">' + (n ? "Questions à revoir aujourd'hui (" + n + ")" : "Questions à revoir : rien aujourd'hui") + " &rsaquo;</a>" : ""; })(missDue().length, missList().length) + "</div>";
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
  var examYear = 0;
  function exam(slug) { // examen blanc : 10 questions au hasard dans les fiches (une discipline ou toutes)
    var s = slug ? bySlug(slug) : null;
    if (slug && !s) return notFound();
    nav("revisions");
    var pool = A.lessons.filter(function (l) { return l.fiche && l.fiche.q.length && (!s || l.subject === s.name); });
    var years = pool.map(function (l) { return l.year; }).filter(function (y, i, a) { return y && a.indexOf(y) === i; }).sort();
    if (examYear && years.indexOf(examYear) < 0) examYear = 0;
    var qs = [];
    pool.filter(function (l) { return !examYear || l.year === examYear; }).forEach(function (l) { l.fiche.q.forEach(function (q, k) { qs.push([q[0], q[1] + " (" + l.title + ")", q[2], l.id, k]); }); });
    for (var i = qs.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = qs[i]; qs[i] = qs[j]; qs[j] = t; }
    qs = qs.slice(0, 10).sort(function (a, b) { return (a[2] || 1) - (b[2] || 1); });
    var key = "examen-" + (slug || "tout") + (examYear ? "-" + examYear : ""), name = s ? s.name : "Toutes disciplines";
    var h = '<div class="wrap"><div class="crumbs"><a href="#/revisions">Fiches de révision</a> &rsaquo; Examen blanc</div>' +
      '<div class="hero left"><h1>Examen blanc</h1><p>' + esc(name) + (examYear ? " · " + esc(yearLabel(examYear)) : "") + " · " + qs.length + ' questions tirées au hasard</p><div class="ornament"></div></div>' +
      '<div class="years"><button data-y="0"' + (examYear ? "" : ' class="on"') + ">Toutes les années</button>" +
      years.map(function (y) { return '<button data-y="' + y + '"' + (examYear === y ? ' class="on"' : "") + ">" + yearLabel(y) + "</button>"; }).join("") + "</div>";
    h += qs.length ? reviseHtml({ id: key, fiche: { s: [], q: qs } }, true) + '<p class="rev-foot"><button type="button" class="print-btn" data-redraw>Nouveau tirage</button></p>' : '<p class="empty">Aucune question pour cette sélection.</p>';
    main.innerHTML = h + "</div>";
    bindRevise(main);
    var qz = main.querySelector("[data-quiz]"); if (qz) qz.click();
    main.querySelectorAll(".years button").forEach(function (b) { b.onclick = function () { examYear = +b.dataset.y; exam(slug); }; });
    var rd = main.querySelector("[data-redraw]"); if (rd) rd.onclick = function () { exam(slug); window.scrollTo(0, 0); };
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

  function lessonOf(id) { for (var i = 0; i < A.lessons.length; i++) if (A.lessons[i].id === id) return A.lessons[i]; return null; }

  /* Questions a revoir, repetition espacee : rw-miss = { "<cours>#<n>": { b: boite 1..3, d: date de retour } }.
     Ratee : revient le lendemain. Sue a son retour : revient 3 jours puis 7 jours plus tard, puis sort de la liste. */
  var DAY = 86400000, BOXI = [0, 1, 3, 7];
  function dayAt(n) { var t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() + n); return t.getTime(); }
  function missGet(v) { return v && typeof v === "object" ? { b: +v.b || 1, d: +v.d || 0 } : { b: 1, d: +v || 0 }; }
  function missMark(mk, on) {
    if (!mk || !/#\d+$/.test(mk)) return;
    studyDay();
    var o = mine("rw-miss");
    if (on) o[mk] = { b: 1, d: dayAt(1) };
    else if (o[mk]) {
      var e = missGet(o[mk]); if (e.d > Date.now()) return;
      if (e.b >= 3) delete o[mk]; else o[mk] = { b: e.b + 1, d: dayAt(BOXI[e.b + 1]) };
    } else return;
    try { localStorage.setItem("rw-miss", JSON.stringify(o)); } catch (e) {}
  }
  function missList() {
    var o = mine("rw-miss"), out = [];
    Object.keys(o).forEach(function (k) {
      var p = k.lastIndexOf("#"), id = k.slice(0, p), n = +k.slice(p + 1), l = lessonOf(id), q = l && l.fiche && l.fiche.q[n], e = missGet(o[k]);
      if (q) out.push([q[0], q[1] + " (" + l.title + ")", q[2], id, n, e.d, e.b]);
    });
    return out.sort(function (a, b) { return a[5] - b[5]; });
  }
  function missDue() { var now = Date.now(); return missList().filter(function (x) { return x[5] <= now; }); }
  function review(force) {
    nav("revisions");
    var all = missList(), due = missDue(), pool = force ? all : due, qs = pool.slice(0, 15).sort(function (a, b) { return (a[2] || 1) - (b[2] || 1); });
    var h = '<div class="wrap"><div class="crumbs"><a href="#/revisions">Fiches de révision</a> &rsaquo; À revoir</div>' +
      '<div class="hero left"><h1>Questions à revoir</h1><p>Une question ratée revient le lendemain ; si tu la sais, elle revient 3 jours puis 7 jours plus tard, puis elle sort de la liste. ' +
      due.length + " à revoir aujourd'hui sur " + all.length + " en attente" + (pool.length > qs.length ? ", " + qs.length + " par série" : "") + '.</p><div class="ornament"></div></div>';
    if (qs.length) h += reviseHtml({ id: "revoir", fiche: { s: [], q: qs } }, true) +
      '<p class="rev-foot"><button type="button" class="print-btn" data-again>Nouvelle série</button> <button type="button" class="print-btn" data-clear>Tout effacer</button></p>';
    else if (all.length) h += '<p class="empty">Rien à revoir aujourd\'hui. Prochaine série : ' + esc(fdate(new Date(all[0][5]).toISOString())) + '. <a href="#/revoir/tout">Réviser maintenant quand même</a></p>';
    else h += '<p class="empty">Aucune question à revoir. Lance un quiz sur une fiche ou un <a href="#/examen">examen blanc</a> : les questions ratées apparaîtront ici.</p>';
    main.innerHTML = h + "</div>";
    bindRevise(main);
    var qb = main.querySelector(".quiz-best"); if (qb) qb.hidden = true;
    var qz = main.querySelector("[data-quiz]"); if (qz) qz.click();
    var ag = main.querySelector("[data-again]"); if (ag) ag.onclick = function () { review(force); window.scrollTo(0, 0); };
    var cl = main.querySelector("[data-clear]"); if (cl) cl.onclick = function () { if (confirm("Effacer toutes les questions à revoir ?")) { try { localStorage.removeItem("rw-miss"); } catch (e) {} review(); } };
  }

  /* Jours d'etude (cours ouvert, reponse de quiz ou carte memoire) : rw-jours = { "AAAA-MM-JJ": 1 }, 400 jours gardes. */
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function studyDay() {
    var o = mine("rw-jours"), t = today(), lim = ymd(new Date(Date.now() - 400 * DAY));
    if (o[t]) return; o[t] = 1;
    Object.keys(o).forEach(function (k) { if (k < lim) delete o[k]; });
    try { localStorage.setItem("rw-jours", JSON.stringify(o)); } catch (e) {}
  }
  function streaks() {
    var o = mine("rw-jours"), cur = 0, best = 0, run = 0, prev = 0;
    Object.keys(o).sort().forEach(function (k) {
      var t = Date.parse(k + "T12:00:00"); run = prev && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1; prev = t; if (run > best) best = run;
    });
    var d = new Date(); d.setHours(12, 0, 0, 0);
    if (!o[ymd(d)]) d = new Date(d.getTime() - DAY);
    while (o[ymd(d)]) { cur++; d = new Date(d.getTime() - DAY); }
    return { cur: cur, best: best, days: o };
  }
  /* Compteur de lectures (anonyme) : un appel par cours, par navigateur et par jour. */
  function countRead(id) {
    var t = today(), o = mine("rw-vus");
    if (o.d !== t || !o.ids) o = { d: t, ids: {} };
    if (o.ids[id]) return; o.ids[id] = 1;
    try { localStorage.setItem("rw-vus", JSON.stringify(o)); } catch (e) {}
    if (window.RWStaff && window.RWStaff.rpc) window.RWStaff.rpc("rw_read", { p_lesson: id }).catch(function () {});
  }

  /* Programme par annee : tous les cours d'une annee, discipline par discipline, avec la progression. */
  var progYear = 0;
  function programme(y) {
    nav("prog");
    var years = A.lessons.map(function (l) { return l.year; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
    y = +y || progYear; if (years.indexOf(y) < 0) y = years[0] || 0; progYear = y;
    var lus = mine("rw-lus"), list = A.lessons.filter(function (l) { return l.year === y; }), nlu = list.filter(function (l) { return lus[l.id]; }).length;
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Programme par année</div>' +
      '<div class="hero"><h1>Programme de ' + esc(yearLabel(y)) + "</h1><p>Tous les cours de l'année, discipline par discipline : " + list.length + " cours.</p>" + prog(nlu, list.length) + '<div class="ornament"></div></div>' +
      '<div class="years">' + years.map(function (v) { return '<a class="yr' + (v === y ? " on" : "") + '" href="#/programme/' + v + '">' + esc(yearLabel(v)) + "</a>"; }).join("") + "</div>";
    A.subjects.forEach(function (s) {
      var ls = list.filter(function (l) { return l.subject === s.name; }); if (!ls.length) return;
      var n = ls.filter(function (l) { return lus[l.id]; }).length;
      h += '<section class="prog-sub"><h2 class="year-h"><span class="emblem">' + icon(s.slug) + "</span>" + esc(s.name) + " <small>" + n + "/" + ls.length + ' lus</small></h2><ol class="prog-list">' + ls.map(function (l) {
        var lu = !!lus[l.id];
        return '<li' + (lu ? ' class="is-lu"' : "") + '><a href="#/c/' + l.id + '"><span class="prog-chk" title="' + (lu ? "Lu" : "Pas encore lu") + '">' + (lu ? "&#10003;" : "") + "</span>" + esc(l.title) + "</a>" +
          (l.fiche ? '<a class="prog-rev" href="#/r/' + l.id + '">fiche</a>' : "") + "</li>";
      }).join("") + "</ol></section>";
    });
    h += '<p class="rev-foot"><button type="button" class="print-btn" data-print>Imprimer le programme</button></p></div>';
    main.innerHTML = h;
    main.querySelector("[data-print]").onclick = function () { window.print(); };
  }

  /* Mon parcours : statistiques, jours d'etude, progression par discipline et badges (tout reste dans ce navigateur). */
  function parcours() {
    nav("parcours");
    var lus = mine("rw-lus"), L = A.lessons, nlu = L.filter(function (l) { return lus[l.id]; }).length;
    var tries = 0, pcs = 0, perfect = 0;
    L.forEach(function (l) {
      if (!l.fiche || !l.fiche.q.length) return;
      var v = null; try { v = localStorage.getItem("rw-quiz-" + l.id); } catch (e) {}
      if (v === null) return;
      tries++; pcs += Math.min(1, +v / l.fiche.q.length); if (+v >= l.fiche.q.length) perfect++;
    });
    var st = streaks(), due = missDue().length;
    function allRead(ls) { return ls.length > 0 && ls.every(function (l) { return lus[l.id]; }); }
    var years = L.map(function (l) { return l.year; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    var subDone = A.subjects.filter(function (s) { return allRead(L.filter(function (l) { return l.subject === s.name; })); }).length;
    var yrDone = years.filter(function (y) { return allRead(L.filter(function (l) { return l.year === y; })); }).length;
    var B = [
      [nlu >= 1, "Premier volume", "Lire un premier cours"],
      [nlu >= 25, "Lecteur assidu", "Lire 25 cours"],
      [nlu >= 100, "Rat de bibliothèque", "Lire 100 cours"],
      [allRead(L), "Gardien des archives", "Lire tous les cours"],
      [tries >= 1, "Premier quiz", "Terminer le quiz d'une fiche"],
      [perfect >= 1, "Sans faute", "Réussir un quiz de fiche sans erreur"],
      [perfect >= 10, "Esprit brillant", "10 quiz de fiche sans faute"],
      [st.best >= 3, "Régulier", "Étudier 3 jours de suite"],
      [st.best >= 7, "Infatigable", "Étudier 7 jours de suite"],
      [allRead(spellsData().map(function (x) { return x.l; })), "Maître des sortilèges", "Lire tous les cours de l'index des sorts"],
      [allRead(potionsData().map(function (x) { return x.l; })), "Maître des potions", "Lire tous les cours de l'index des potions"],
      [subDone >= 1, "Spécialiste", "Lire tous les cours d'une discipline"],
      [yrDone >= 1, "Année validée", "Lire tous les cours d'une année"]
    ], nb = B.filter(function (b) { return b[0]; }).length;
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Mon parcours</div>' +
      '<div class="hero"><h1>Mon parcours</h1><p>Ta progression, gardée dans ce navigateur seulement (Sauvegarde dans le menu pour la transférer).</p><div class="ornament"></div></div>' +
      '<div class="pc-stats">' + [
        [nlu + " / " + L.length, "cours lus"],
        [tries ? Math.round(pcs * 100 / tries) + " %" : "-", tries ? "score moyen sur " + tries + " fiche" + (tries > 1 ? "s" : "") : "aucun quiz de fiche"],
        [perfect, "quiz sans faute"],
        [st.cur + " j", "série en cours (record : " + st.best + " j)"],
        [due, due ? '<a href="#/revoir">question' + (due > 1 ? "s" : "") + " à revoir aujourd'hui</a>" : "question à revoir aujourd'hui"]
      ].map(function (x) { return '<div class="pc-stat"><strong>' + x[0] + "</strong><span>" + x[1] + "</span></div>"; }).join("") + "</div>";
    var cal = "", d0 = new Date(); d0.setHours(12, 0, 0, 0);
    for (var i = 34; i >= 0; i--) {
      var d = new Date(d0.getTime() - i * DAY), on = !!st.days[ymd(d)];
      cal += '<i class="' + (on ? "on" : "") + (i === 0 ? " now" : "") + '" title="' + esc(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) + (on ? " : étude" : "") + '"></i>';
    }
    h += '<h2 class="year-h">Jours d\'étude <small>35 derniers jours</small></h2><div class="pc-cal" aria-label="Jours d\'étude des 35 derniers jours">' + cal + "</div>";
    h += '<h2 class="year-h">Par discipline <small><a href="#/programme">programme par année</a></small></h2><div class="pc-subs">' + A.subjects.map(function (s) {
      var ls = L.filter(function (l) { return l.subject === s.name; }), n = ls.filter(function (l) { return lus[l.id]; }).length;
      return '<a class="pc-sub" href="#/d/' + s.slug + '"><span class="emblem">' + icon(s.slug) + "</span><span><strong>" + esc(s.name) + "</strong>" + prog(n, ls.length) + "</span></a>";
    }).join("") + "</div>";
    h += '<h2 class="year-h">Badges <small>' + nb + " / " + B.length + '</small></h2><ul class="pc-badges">' + B.map(function (b) {
      return '<li' + (b[0] ? ' class="on"' : "") + '><span class="pc-medal">' + (b[0] ? "&#9733;" : "&#9734;") + "</span><strong>" + esc(b[1]) + "</strong><small>" + esc(b[2]) + "</small></li>";
    }).join("") + "</ul></div>";
    main.innerHTML = h;
  }

  /* Cite dans : cours qui renvoient a celui-ci ([[liens]], liens #/c/, nom de sort). */
  var citeIdx = null;
  function citedBy(id) {
    if (!citeIdx) {
      citeIdx = {};
      var rx = spellIndex(), srx = rx ? new RegExp(rx.source, "gi") : null;
      A.lessons.forEach(function (l) {
        var seen = {}, c = l.content || "", m;
        function add(t) { if (t && t !== l.id && !seen[t]) { seen[t] = 1; (citeIdx[t] = citeIdx[t] || []).push(l); } }
        var wr = /\[\[([^\]|\n]{1,100})(?:\|[^\]\n]{1,100})?\]\]/g;
        while ((m = wr.exec(c))) { var f = findLesson(m[1]); if (f) add(f.id); }
        var cr = /#\/c\/([a-z0-9][a-z0-9-]*)/g;
        while ((m = cr.exec(c))) add(m[1]);
        if (srx) { var txt = c.replace(/^#.*$/gm, ""); while ((m = srx.exec(txt))) { var x = spellMap[m[2].toLowerCase()]; if (x) add(x.l.id); } }
      });
    }
    return citeIdx[id] || [];
  }
  function relatedHtml(l, pv, nx) {
    var lus = mine("rw-lus"), all = citedBy(l.id), cit = all.slice(0, 8), skip = {};
    [l, pv, nx].concat(cit).forEach(function (x) { if (x) skip[x.id] = 1; });
    var see = A.lessons.filter(function (x) { return !skip[x.id] && x.subject === l.subject && x.year === l.year; })
      .sort(function (a, b) { return (lus[a.id] ? 1 : 0) - (lus[b.id] ? 1 : 0); }).slice(0, 4);
    if (!cit.length && !see.length) return "";
    function card(x) { var s = subj(x.subject) || { slug: "_" }; return bubble("#/c/" + x.id, s.slug, x.title, x.subject + " · " + yearLabel(x.year)); }
    return '<section class="related">' +
      (cit.length ? '<div><h2 class="year-h">Cité dans <small>' + all.length + " cours</small></h2><div class=\"cards\">" + cit.map(card).join("") + "</div></div>" : "") +
      (see.length ? '<div><h2 class="year-h">Voir aussi <small>même discipline, même année</small></h2><div class="cards">' + see.map(card).join("") + "</div></div>" : "") + "</section>";
  }

  /* Emploi du temps -> fichier agenda .ics (un evenement hebdomadaire par creneau, heure locale). */
  function icsDownload(list) {
    function e(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
    function p2(n) { return ("0" + n).slice(-2); }
    function stamp(d) { return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "T" + p2(d.getHours()) + p2(d.getMinutes()) + "00"; }
    var now = new Date(), utc = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ravenwood//Emploi du temps//FR", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Ravenwood"];
    list.forEach(function (r, i) {
      var st = toMin(r.start); if (st < 0 || !(r.day >= 1 && r.day <= 7)) return;
      var en = toMin(r.end); if (en <= st) en = st + 60;
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (r.day - (now.getDay() || 7) + 7) % 7), a = new Date(d), b = new Date(d);
      a.setHours(0, st); b.setHours(0, en);
      L.push("BEGIN:VEVENT", "UID:ravenwood-" + hash(JSON.stringify(r)) + "-" + i + "@ravenwood", "DTSTAMP:" + utc, "DTSTART:" + stamp(a), "DTEND:" + stamp(b), "RRULE:FREQ=WEEKLY",
        "SUMMARY:" + e(r.subject + (r.year ? " (" + yearLabel(r.year) + ")" : "")), r.room ? "LOCATION:" + e(r.room) : "",
        "DESCRIPTION:" + e((r.prof ? "Professeur : " + r.prof + "\n" : "") + "Cours en jeu, Ravenwood"), "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    var out = L.filter(Boolean).map(function (s) { var o = ""; while (s.length > 60) { o += s.slice(0, 60) + "\r\n "; s = s.slice(60); } return o + s; }).join("\r\n") + "\r\n";
    var url = URL.createObjectURL(new Blob([out], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = "ravenwood-emploi-du-temps.ics"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  /* Index des sorts : cours contenant une ligne "**Incantation :**". */
  var spellCache = null, spellFilter = "";
  function spellsData() {
    if (spellCache) return spellCache;
    spellCache = [];
    A.lessons.forEach(function (l) {
      var m = /\*\*Incantation\s*:\*\*\s*(.+)/.exec(l.content); if (!m) return;
      var inc = m[1].replace(/[*_]/g, "").replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
      var e = /\*\*(?:Effet principal|Effet|Description des effets)\s*:\*\*[ \t]*(.*)(?:\n\s*(.+))?/.exec(l.content);
      var clean = function (x) { return String(x || "").replace(/[*_]/g, "").replace(/^[\s\-\u2013\u2022:]+/, "").trim(); };
      var eff = e ? clean(e[1]) || (/^\*\*[^*]+:\*\*/.test(e[2] || "") ? "" : clean(e[2])) : "";
      if (eff.length < 3) eff = l.summary !== l.title ? l.summary : "";
      spellCache.push({ l: l, inc: inc, eff: eff.length > 220 ? eff.slice(0, 217) + "..." : eff });
    });
    spellCache.sort(function (a, b) { return a.l.title.localeCompare(b.l.title, "fr"); });
    return spellCache;
  }
  function spells() {
    nav("sorts");
    var S = spellsData();
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Index des sorts</div>' +
      '<div class="hero"><h1>Index des sorts</h1><p>' + S.length + ' sorts relevés dans les cours, avec leur incantation.</p><div class="ornament"></div></div>' +
      '<input type="search" class="rev-search" placeholder="Chercher un sort, une incantation, un effet..." value="' + esc(spellFilter) + '">' +
      '<ul class="spells">' + S.map(function (x) {
        var s = subj(x.l.subject) || { slug: "_" };
        return '<li data-t="' + esc(norm(x.l.title + " " + x.inc + " " + x.eff)) + '"><a href="#/c/' + x.l.id + '"><span class="emblem">' + icon(s.slug) + '</span><span class="sp-txt"><strong>' + esc(x.l.title) +
          '</strong><span class="sp-inc">' + esc(x.inc) + "</span>" + (x.eff ? "<span class=\"sp-eff\">" + esc(x.eff) + "</span>" : "") +
          "<small>" + esc(x.l.subject + " · " + yearLabel(x.l.year)) + "</small></span></a></li>";
      }).join("") + '</ul><p class="empty" hidden>Aucun sort trouvé.</p></div>';
    main.innerHTML = h;
    var se = main.querySelector(".rev-search"), none = main.querySelector(".empty");
    function f() {
      spellFilter = se.value; var ws = norm(se.value.trim()).split(/\s+/).filter(Boolean), n = 0;
      main.querySelectorAll(".spells li").forEach(function (li) { var ok = ws.every(function (w) { return li.dataset.t.indexOf(w) >= 0; }); li.hidden = !ok; if (ok) n++; });
      none.hidden = n > 0;
    }
    se.oninput = f; f();
  }

  /* Sorts cites dans un cours : premier passage de chaque sort de l'index -> lien vers son cours (incantation au survol). */
  var SPELL_STOP = { avis: 1, transformation: 1 }, spellRx = null, spellMap = {};
  function spellIndex() {
    if (spellRx !== null) return spellRx;
    var names = [];
    spellsData().forEach(function (x) {
      x.l.title.split(/\s*&\s*/).forEach(function (n) {
        n = n.trim(); var k = n.toLowerCase();
        if (n.length < 4 || SPELL_STOP[norm(n)] || /\s(spell|charm)$/i.test(n) || spellMap[k]) return;
        spellMap[k] = x; names.push(n);
      });
    });
    names.sort(function (a, b) { return b.length - a.length; });
    spellRx = names.length ? new RegExp("(^|[^\\wÀ-ÿ])(" + names.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(?![\\wÀ-ÿ])", "gi") : false;
    return spellRx;
  }
  function linkSpells(root, cur) {
    var rx = spellIndex(); if (!rx) return;
    var done = {}, nodes = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (t) {
      if (!t.parentNode || t.parentNode.closest("a,h1,h2,h3,h4,figure,button")) return;
      var s = t.nodeValue, m, last = 0, frag = null; rx.lastIndex = 0;
      while ((m = rx.exec(s))) {
        var x = spellMap[m[2].toLowerCase()]; if (!x || x.l.id === cur.id || done[x.l.id]) continue;
        done[x.l.id] = 1; frag = frag || document.createDocumentFragment();
        var at = m.index + m[1].length, a = document.createElement("a");
        frag.appendChild(document.createTextNode(s.slice(last, at)));
        a.className = "spell-ref"; a.href = "#/c/" + x.l.id; a.textContent = m[2];
        a.title = "Incantation : " + x.inc + (x.eff ? "\n" + x.eff : "");
        frag.appendChild(a); last = at + m[2].length;
      }
      if (frag) { frag.appendChild(document.createTextNode(s.slice(last))); t.parentNode.replaceChild(frag, t); }
    });
  }

  /* Index des potions : cours de Potions avec une section "Recette" (effet, contre-potion, ingredients). */
  var potCache = null, potFilter = "";
  var ING = /^\s*\d+\.\s*Ajouter\s+(?:(?:[\d.,\/]+|un|une|quelques)\s*(?:g|mg|kg|cl|ml|dl|l|litres?|gouttes?|pincées?|mesures?|cuillères?|brins?|feuilles?)?\.?\s+(?:de\s+|d['’]\s*)?)?(.+?)\s*(?:\(.*)?\.?\s*$/i;
  function potionsData() {
    if (potCache) return potCache;
    potCache = [];
    function sec(c, rx) { var m = rx.exec(c); if (!m) return ""; var rest = c.slice(m.index + m[0].length), e = rest.search(/^#{1,3}\s/m); return e >= 0 ? rest.slice(0, e) : rest; }
    function para(t) { var p = t.split(/\n\s*\n/).map(function (x) { return x.replace(/\\\*/g, "").replace(/[*_>]/g, "").replace(/\s+/g, " ").trim(); }).filter(Boolean)[0] || ""; return p.length > 220 ? p.slice(0, 217) + "..." : p; }
    A.lessons.forEach(function (l) {
      var c = l.content || "", rec = sec(c, /^#{2,3}\s.*Recette.*$/im); if (!rec) return;
      var ing = [];
      rec.split("\n").forEach(function (ln) {
        var m = ING.exec(ln.replace(/\\\*/g, "").replace(/\*/g, "")); if (!m) return;
        var g = m[1].replace(/\.$/, "").trim(); g = g.charAt(0).toLowerCase() + g.slice(1);
        if (g && ing.indexOf(g) < 0) ing.push(g);
      });
      potCache.push({ l: l, ut: para(sec(c, /^#{2,3}\s.*Utilit.*$/im)), an: para(sec(c, /^#{2,3}\s.*Contre-potion.*$/im)), ing: ing });
    });
    potCache.sort(function (a, b) { return a.l.title.localeCompare(b.l.title, "fr"); });
    return potCache;
  }
  function potions() {
    nav("potions");
    var P = potionsData(), cnt = {}, lab = {};
    P.forEach(function (x) { x.ing.forEach(function (g) { var k = norm(g); cnt[k] = (cnt[k] || 0) + 1; lab[k] = lab[k] || g; }); });
    var chips = Object.keys(cnt).filter(function (k) { return cnt[k] > 1; }).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b, "fr"); }).slice(0, 40);
    var h = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Index des potions</div>' +
      '<div class="hero"><h1>Index des potions</h1><p>' + P.length + ' potions relevées dans les cours : effet, contre-potion et ingrédients.</p><div class="ornament"></div></div>' +
      '<input type="search" class="rev-search" placeholder="Chercher une potion, un effet, un ingrédient..." value="' + esc(potFilter) + '">' +
      (chips.length ? '<div class="pot-chips" role="group" aria-label="Ingrédients les plus utilisés"><span>Ingrédients courants :</span>' + chips.map(function (k) { return '<button type="button" data-ing="' + esc(lab[k]) + '">' + esc(lab[k]) + " <small>" + cnt[k] + "</small></button>"; }).join("") + "</div>" : "") +
      '<ul class="spells potions">' + P.map(function (x) {
        return '<li data-t="' + esc(norm(x.l.title + " " + x.ut + " " + x.an + " " + x.ing.join(" "))) + '"><a href="#/c/' + x.l.id + '"><span class="emblem">' + icon("potions") + '</span><span class="sp-txt"><strong>' + esc(x.l.title) + "</strong>" +
          (x.ut ? '<span class="sp-eff">' + esc(x.ut) + "</span>" : "") + (x.an ? '<span class="pot-an"><b>Contre-potion :</b> ' + esc(x.an) + "</span>" : "") +
          (x.ing.length ? '<span class="pot-ing"><b>Ingrédients :</b> ' + esc(x.ing.join(", ")) + "</span>" : "") + "<small>" + esc(x.l.subject + " · " + yearLabel(x.l.year)) + "</small></span></a></li>";
      }).join("") + '</ul><p class="empty" hidden>Aucune potion trouvée.</p></div>';
    main.innerHTML = h;
    var se = main.querySelector(".rev-search"), none = main.querySelector(".empty");
    function f() {
      potFilter = se.value; var q = norm(se.value.trim()), ws = q.split(/\s+/).filter(Boolean), n = 0;
      main.querySelectorAll(".potions li").forEach(function (li) { var ok = ws.every(function (w) { return li.dataset.t.indexOf(w) >= 0; }); li.hidden = !ok; if (ok) n++; });
      main.querySelectorAll("[data-ing]").forEach(function (b) { b.classList.toggle("on", !!q && norm(b.dataset.ing) === q); });
      none.hidden = n > 0;
    }
    main.querySelectorAll("[data-ing]").forEach(function (b) { b.onclick = function () { se.value = b.classList.contains("on") ? "" : b.dataset.ing; f(); }; });
    se.oninput = f; f();
  }

  /* Cours au hasard : de preference un cours pas encore lu (discipline et annee choisies si besoin). */
  function randomLesson(slug) {
    var s = slug ? bySlug(slug) : null, lus = mine("rw-lus"), y = s ? yearFilter[slug] || 0 : 0;
    var pool = A.lessons.filter(function (l) { return (!s || l.subject === s.name) && (!y || l.year === y); });
    var unread = pool.filter(function (l) { return !lus[l.id]; }), list = unread.length ? unread : pool;
    if (!list.length) return notFound();
    location.replace("#/c/" + list[Math.floor(Math.random() * list.length)].id);
  }

  /* Annonce du Ministere + emploi du temps (Supabase, garde 5 min dans la session). */
  function infos(force) {
    if (!force) try { var c = JSON.parse(sessionStorage.getItem("rw-infos") || "null"); if (c && Date.now() - c.t < 300000) return Promise.resolve(c.d); } catch (e) {}
    if (!window.RWStaff) return Promise.resolve({});
    return window.RWStaff.rpc("rw_infos", {}).then(function (d) {
      try { sessionStorage.setItem("rw-infos", JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      return d || {};
    }).catch(function () { return {}; });
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function showAnnounce(d) {
    (function () {
      var a = d.announce, lib = main.querySelector(".library");
      if (!a || !a.text || !lib || main.querySelector(".announce") || (a.until && a.until < today())) return;
      var k = String(hash(a.text + (a.at || "")));
      if (localStorage.getItem("rw-annonce-vue") === k) return;
      lib.insertAdjacentHTML("afterbegin", '<div class="announce" role="note"><span class="emblem">' + icon("gazette") + '</span><div><strong>Annonce du Ministère</strong><p>' +
        esc(a.text).replace(/\n/g, "<br>") + '</p></div><button type="button" aria-label="Masquer l\'annonce" title="Masquer">&times;</button></div>');
      lib.querySelector(".announce button").onclick = function () { try { localStorage.setItem("rw-annonce-vue", k); } catch (e) {} this.parentNode.remove(); };
    })();
  }
  /* Prochain cours d'apres l'emploi du temps (semaine type). */
  function toMin(hm) { var m = /^(\d\d):(\d\d)$/.exec(hm || ""); return m ? +m[1] * 60 + +m[2] : -1; }
  function nowWeek() { var d = new Date(); return ((d.getDay() || 7) - 1) * 1440 + d.getHours() * 60 + d.getMinutes(); }
  function nextSlot(rows) {
    var cur = nowWeek(), best = null;
    (rows || []).forEach(function (r) {
      var st = toMin(r.start); if (st < 0 || !(r.day >= 1 && r.day <= 7)) return;
      var a = (r.day - 1) * 1440 + st, en = toMin(r.end), b = en > st ? (r.day - 1) * 1440 + en : a + 60;
      var live = cur >= a && cur < b, k = live ? -1 : (a - cur + 10080) % 10080;
      if (!best || k < best.k) best = { r: r, k: k, live: live };
    });
    return best;
  }
  function slotLine(r) {
    var s = subj(r.subject);
    return (s ? '<a href="#/d/' + s.slug + '">' + esc(r.subject) + "</a>" : esc(r.subject)) + (r.year ? " <small>" + esc(yearLabel(r.year)) + "</small>" : "") +
      (r.prof ? " · " + esc(r.prof) : "") + (r.room ? " · " + esc(r.room) : "");
  }
  function showNext(d) {
    var lib = main.querySelector(".library"), n = nextSlot(d.timetable);
    if (!lib || !n || main.querySelector(".next-slot")) return;
    var today = (new Date().getDay() || 7), r = n.r, when;
    if (n.live) when = "En ce moment" + (r.end ? ", jusqu'à " + r.end : "");
    else if (r.day === today && n.k < 1440) when = "Aujourd'hui à " + r.start;
    else if (r.day === today % 7 + 1 && n.k < 2880) when = "Demain à " + r.start;
    else when = DAYS[r.day] + " à " + r.start;
    lib.insertAdjacentHTML("afterbegin", '<div class="next-slot' + (n.live ? " live" : "") + '"><span class="emblem">' + icon("edt") + "</span><div><small>" + (n.live ? "Cours en cours" : "Prochain cours") + "</small><strong>" + esc(when) + "</strong><span>" + slotLine(r) +
      '</span></div><a class="pt-link" href="#/emploi-du-temps">Emploi du temps</a></div>');
  }

  var DAYS = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"], ttYear = 0;
  function timetable(force) {
    nav("edt");
    main.innerHTML = '<div class="wrap"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; Emploi du temps</div>' +
      '<div class="hero"><h1>Emploi du temps</h1><p>Les cours donnés en jeu, semaine type.</p><div class="ornament"></div></div><div id="tt"><p class="empty">Chargement...</p></div></div>';
    infos(force).then(function (d) { if (main.querySelector("#tt")) ttRender(Array.isArray(d.timetable) ? d.timetable : []); });
  }
  function ttRender(rows) {
    var box = main.querySelector("#tt"), staff = role() === "staff";
    var years = rows.map(function (r) { return r.year; }).filter(function (y, i, a) { return y && a.indexOf(y) === i; }).sort();
    if (ttYear && years.indexOf(ttYear) < 0) ttYear = 0;
    var list = rows.filter(function (r) { return !ttYear || !r.year || r.year === ttYear; })
      .sort(function (a, b) { return a.day - b.day || (a.start < b.start ? -1 : a.start > b.start ? 1 : 0); });
    var h = years.length > 1 ? '<div class="years"><button data-y="0"' + (ttYear ? "" : ' class="on"') + ">Toutes les années</button>" +
      years.map(function (y) { return '<button data-y="' + y + '"' + (ttYear === y ? ' class="on"' : "") + ">" + yearLabel(y) + "</button>"; }).join("") + "</div>" : "";
    if (!list.length) h += '<p class="empty">L\'emploi du temps n\'est pas encore publié.</p>';
    var tday = new Date().getDay() || 7, nx = nextSlot(list);
    for (var d = 1; d <= 7; d++) {
      var dl = list.filter(function (r) { return r.day === d; }); if (!dl.length) continue;
      h += '<section class="tt-day' + (d === tday ? " tt-today" : "") + '"><h2 class="year-h">' + DAYS[d] + (d === tday ? " <small>Aujourd'hui</small>" : "") + '</h2><table class="tt"><tbody>' + dl.map(function (r) {
        var s = subj(r.subject), on = nx && nx.r === r;
        return '<tr' + (on ? ' class="tt-next' + (nx.live ? " live" : "") + '" title="' + (nx.live ? "En ce moment" : "Prochain cours") + '"' : "") + '><td class="tt-h">' + esc(r.start + (r.end ? " - " + r.end : "")) + "</td><td>" + (s ? '<a href="#/d/' + s.slug + '">' + esc(r.subject) + "</a>" : esc(r.subject)) +
          (r.year ? " <small>" + esc(yearLabel(r.year)) + "</small>" : "") + "</td><td>" + esc(r.prof || "") + '</td><td class="tt-room">' + esc(r.room || "") + "</td></tr>";
      }).join("") + "</tbody></table></section>";
    }
    h += '<p class="rev-foot">' + (list.length ? '<button type="button" class="print-btn" data-print>Imprimer</button> <button type="button" class="print-btn" data-ics title="Fichier .ics pour Google Agenda, Outlook, Apple Calendrier...">Ajouter à mon agenda (.ics)</button> ' : "") +
      (staff ? '<button type="button" class="print-btn" data-edit>Modifier l\'emploi du temps</button>' : "") + "</p>";
    box.innerHTML = h;
    box.querySelectorAll(".years button").forEach(function (b) { b.onclick = function () { ttYear = +b.dataset.y; ttRender(rows); }; });
    var pr = box.querySelector("[data-print]"); if (pr) pr.onclick = function () { window.print(); };
    var ic = box.querySelector("[data-ics]"); if (ic) ic.onclick = function () { icsDownload(list); };
    var ed = box.querySelector("[data-edit]"); if (ed) ed.onclick = function () { ttEdit(rows); };
  }
  function ttEdit(rows) {
    var box = main.querySelector("#tt"), data = rows.map(function (r) { return Object.assign({}, r); });
    function row(r, i) {
      return '<tr data-i="' + i + '"><td><select data-k="day">' + DAYS.slice(1).map(function (d, k) { return '<option value="' + (k + 1) + '"' + (r.day === k + 1 ? " selected" : "") + ">" + d + "</option>"; }).join("") + "</select></td>" +
        '<td><input type="time" data-k="start" value="' + esc(r.start || "") + '"></td><td><input type="time" data-k="end" value="' + esc(r.end || "") + '"></td>' +
        '<td><input data-k="subject" list="ttSubj" maxlength="60" value="' + esc(r.subject || "") + '"></td>' +
        '<td><select data-k="year">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (y) { return '<option value="' + y + '"' + ((r.year || 0) === y ? " selected" : "") + ">" + (y ? yearLabel(y) : "Toutes") + "</option>"; }).join("") + "</select></td>" +
        '<td><input data-k="prof" maxlength="60" value="' + esc(r.prof || "") + '"></td><td><input data-k="room" maxlength="60" value="' + esc(r.room || "") + '"></td>' +
        '<td><button type="button" data-del="' + i + '" aria-label="Supprimer ce créneau" title="Supprimer">&times;</button></td></tr>';
    }
    function paint() {
      box.innerHTML = '<div class="tt-edit"><datalist id="ttSubj">' + A.subjects.map(function (s) { return "<option>" + esc(s.name) + "</option>"; }).join("") + "</datalist>" +
        '<table class="tt tt-form"><thead><tr><th>Jour</th><th>Début</th><th>Fin</th><th>Matière</th><th>Année</th><th>Professeur</th><th>Salle</th><th></th></tr></thead><tbody>' +
        data.map(row).join("") + "</tbody></table>" +
        '<div class="staff-actions"><button type="button" data-add>Ajouter un créneau</button><span class="staff-msg" id="ttMsg" role="status"></span><button type="button" data-cancel>Annuler</button><button type="button" class="primary" data-save>Enregistrer</button></div></div>';
      box.querySelectorAll("[data-k]").forEach(function (f) {
        f.oninput = f.onchange = function () { var r = data[+f.closest("tr").dataset.i], k = f.dataset.k; r[k] = k === "day" || k === "year" ? +f.value : f.value; };
      });
      box.querySelectorAll("[data-del]").forEach(function (b) { b.onclick = function () { data.splice(+b.dataset.del, 1); paint(); }; });
      box.querySelector("[data-add]").onclick = function () { var last = data[data.length - 1] || {}; data.push({ day: last.day || 1, start: "", end: "", subject: "", year: last.year || 0, prof: "", room: "" }); paint(); };
      box.querySelector("[data-cancel]").onclick = function () { ttRender(rows); };
      box.querySelector("[data-save]").onclick = function () {
        var msg = box.querySelector("#ttMsg"), ses = window.RWStaff.session() || {};
        var bad = data.filter(function (r) { return !r.start || !String(r.subject || "").trim(); }).length;
        msg.className = "staff-msg err";
        if (bad) { msg.textContent = "Chaque créneau doit avoir une heure de début et une matière."; return; }
        msg.className = "staff-msg"; msg.textContent = "Enregistrement...";
        window.RWStaff.rpc("rw_staff_set_timetable", { p_name: ses.name || "", p_password: ses.secret, p_rows: data })
          .then(function () { timetable(true); })
          .catch(function (e) { msg.className = "staff-msg err"; msg.textContent = e.message; });
      };
    }
    paint();
  }

  /* Cours : grimoire ouvert (page gauche = fiche + sommaire, page droite = texte). */
  function lesson(id, sec) {
    var idx = -1;
    A.lessons.forEach(function (l, i) { if (l.id === id) idx = i; });
    if (idx < 0) return notFound();
    var l = A.lessons[idx], s = subj(l.subject) || { slug: "_", name: l.subject };
    nav(s.slug);
    var body = md(l.content);
    var tmp = document.createElement("div");
    tmp.innerHTML = body;
    linkSpells(tmp, l);
    var toc = [];
    tmp.querySelectorAll(tmp.querySelector("h2") ? "h2" : "h3").forEach(function (hh, i) {
      hh.id = "sec-" + i; toc.push('<li><a href="#" data-sec="sec-' + i + '">' + esc(hh.textContent) + "</a></li>");
      hh.insertAdjacentHTML("beforeend", '<button type="button" class="sec-link" data-link="sec-' + i + '" title="Copier le lien vers ce passage" aria-label="Copier le lien vers ce passage">&para;</button>');
    });
    var note = mine("rw-notes")[l.id] || "";
    // lettrine seulement si le cours commence par un paragraphe d'introduction (jamais au milieu de la page)
    var rw = tmp.firstElementChild && tmp.firstElementChild.tagName === "P" ? tmp.firstElementChild : null, ft = rw ? rw.textContent.trim() : "";
    var dropCls = (!rw || ft.length < 80 || !/^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(ft)) ? " no-drop" : "";
    var prev = A.lessons[idx - 1], next = A.lessons[idx + 1];
    var h = '<div class="wrap wide"><div class="crumbs"><a href="#/archives">Archives</a> &rsaquo; <a href="#/d/' + s.slug + '">' + esc(s.name) + "</a> &rsaquo; " + esc(l.title) + "</div>";
    h += '<div class="grimoire"><aside class="page left"><div class="page-in">' +
      '<div class="seal">' + icon(s.slug) + "</div>" +
      '<div class="kicker">' + esc(s.name) + "</div><h1>" + esc(l.title) + "</h1>" +
      '<dl class="fiche"><dt>Année</dt><dd>' + esc(yearLabel(l.year)) + "</dd>" +
      (l.author ? "<dt>Auteur</dt><dd>" + esc(l.author) + "</dd>" : "") +
      (l.updated ? "<dt>Mis à jour</dt><dd>" + esc(l.updated.split("-").reverse().join("/")) + "</dd>" : "") + "</dl>" +
      (l.hist && l.hist.length ? '<details class="hist"><summary>Historique</summary><ol>' + l.hist.map(function (x) {
        return "<li><time>" + esc(x[0].split("-").reverse().join("/")) + "</time> " + esc(x[1]) + "</li>";
      }).join("") + "</ol></details>" : "") +
      (l.summary ? '<p class="summary">' + esc(l.summary) + "</p>" : "") +
      '<button type="button" class="print-btn">Imprimer / PDF</button>' +
      '<div class="lufav"><button type="button" data-lu aria-pressed="' + !!mine("rw-lus")[l.id] + '"></button><button type="button" data-fav aria-pressed="' + !!mine("rw-favs")[l.id] + '"></button></div>' +
      '<details class="notes"' + (note ? " open" : "") + '><summary>Mes notes</summary><textarea rows="5" placeholder="Tes notes sur ce cours (gardées dans ce navigateur, imprimées avec le cours)">' + esc(note) + "</textarea><small></small></details>" +
      (toc.length ? '<div class="toc-h">Sommaire</div><ol class="toc">' + toc.join("") + "</ol>" : "") +
      (l.fiche ? '<div class="toc-h">Réviser</div><ul class="toc toc-rev"><li><a href="#" data-sec="rev-fiche">Fiche de révision</a></li><li><a href="#" data-sec="rev-q">Questions</a></li></ul>' : "") +
      '<div class="folio">' + (idx * 2 + 1) + "</div></div></aside>" +
      '<article class="page right"><div class="page-in md' + dropCls + '">' + tmp.innerHTML +
      '<div class="seal-row"><button type="button" class="edit-link seal-btn" data-kind="cours" data-target="' + esc(l.id) + '">' +
      '<span class="wax"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 3C11 4 6 10 5 20"/><path d="M20 3c-1 6-5 10-11 11M9 9l3 3"/></svg></span>' +
      '<span class="lbl">Proposer une modification</span></button></div>' + '<div class="print-notes"' + (note ? "" : " hidden") + '><h2>Mes notes</h2><p>' + esc(note) + "</p></div>" + '<div class="folio">' + (idx * 2 + 2) + "</div></div></article>" +
      (prev && prev.subject === l.subject ? '<a class="ribbon r-prev" href="#/c/' + prev.id + '" title="' + esc(prev.title) + '"><span>&lsaquo; Précédent</span></a>' : "") +
      (next && next.subject === l.subject ? '<a class="ribbon r-next" href="#/c/' + next.id + '" title="' + esc(next.title) + '"><span>Suivant &rsaquo;</span></a>' : "") +
      "</div>";
    if (l.fiche) h += reviseHtml(l, false);
    var pv = prev && prev.subject === l.subject ? prev : null, nx = next && next.subject === l.subject ? next : null;
    h += relatedHtml(l, pv, nx);
    if (pv || nx) h += '<nav class="pager">' +
      (pv ? '<a class="pg-prev" href="#/c/' + pv.id + '"><small>&lsaquo; Précédent</small>' + esc(pv.title) + "</a>" : "") +
      (nx ? '<a class="pg-next" href="#/c/' + nx.id + '"><small>Suivant &rsaquo;</small>' + esc(nx.title) + "</a>" : "") + "</nav>";
    main.innerHTML = h + "</div>";
    if (window.RWStaff && window.RWStaff.decorateLesson) window.RWStaff.decorateLesson(main, l);
    var pb = main.querySelector(".print-btn"); if (pb) pb.onclick = function () { window.print(); };
    [["[data-lu]", "rw-lus", "Lu", "Marquer comme lu"], ["[data-fav]", "rw-favs", "★ Favori", "☆ Ajouter aux favoris"]].forEach(function (x) {
      var b = main.querySelector(x[0]); if (!b) return;
      function paint() { var on = b.getAttribute("aria-pressed") === "true"; b.textContent = on ? (x[0] === "[data-lu]" ? "✓ " : "") + x[2] : x[3]; b.classList.toggle("on", on); }
      paint();
      b.onclick = function () { var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); mineSet(x[1], l.id, on); paint(); };
    });
    bindRevise(main);
    studyDay(); countRead(l.id);
    main.querySelectorAll("[data-sec]").forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); var t = document.getElementById(a.dataset.sec); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); };
    });
    main.querySelectorAll("[data-link]").forEach(function (b) {
      b.onclick = function () {
        var url = location.href.split("#")[0] + "#/c/" + encodeURIComponent(l.id) + "/" + b.dataset.link;
        function done(ok) { b.classList.add("ok"); b.title = ok ? "Lien copié" : url; setTimeout(function () { b.classList.remove("ok"); b.title = "Copier le lien vers ce passage"; }, 1600); }
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { prompt("Lien vers ce passage :", url); });
        else prompt("Lien vers ce passage :", url);
      };
    });
    var ta = main.querySelector(".notes textarea"), nt = 0, pn = main.querySelector(".print-notes");
    if (ta) ta.oninput = function () {
      pn.hidden = !ta.value.trim(); pn.querySelector("p").textContent = ta.value;
      clearTimeout(nt); nt = setTimeout(function () {
        var o = mine("rw-notes"); if (ta.value.trim()) o[l.id] = ta.value; else delete o[l.id];
        try { localStorage.setItem("rw-notes", JSON.stringify(o)); ta.nextElementSibling.textContent = "Enregistré."; } catch (e) { ta.nextElementSibling.textContent = "Impossible d'enregistrer."; }
      }, 500);
    };
    if (window.RWProfs && window.RWProfs.strip) window.RWProfs.strip(main.querySelector(".page.left .fiche"), l.subject); // professeurs de la discipline
    var resume = ""; try { resume = sessionStorage.getItem("rw-resume"); sessionStorage.removeItem("rw-resume"); } catch (e) {}
    var last = lastRead();
    setTimeout(function () {
      readingId = l.id;
      if (sec) { var t = document.getElementById(sec); if (t) { t.scrollIntoView({ block: "start" }); t.classList.add("sec-hit"); } }
      else if (resume && last && last.id === l.id && last.p > .02) window.scrollTo(0, Math.round(last.p * (document.documentElement.scrollHeight - innerHeight)));
      else if (!last || last.id !== l.id) try { localStorage.setItem("rw-last", JSON.stringify({ id: l.id, p: 0 })); } catch (e) {}
    }, 60);
    findInPage();
  }
  // Apres une recherche : surligne le premier passage trouve dans le cours et le fait defiler a l'ecran.
  function findInPage() {
    var q = ""; try { q = sessionStorage.getItem("rw-find") || ""; sessionStorage.removeItem("rw-find"); } catch (e) {}
    var words = norm(q).split(/\s+/).filter(function (w) { return w.length > 1; });
    var root = main.querySelector(".md"); if (!words.length || !root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, first = null;
    while ((n = walker.nextNode())) {
      var t = n.nodeValue, nt = norm(t); if (nt.length !== t.length) continue;
      for (var i = 0; i < words.length && !first; i++) {
        var p = nt.indexOf(words[i]);
        if (p >= 0) { var r = n.splitText(p); r.splitText(words[i].length); var m = document.createElement("mark"); m.className = "hl find"; r.parentNode.replaceChild(m, r); m.appendChild(r); first = m; }
      }
      if (first) break;
    }
    if (first) setTimeout(function () { first.scrollIntoView({ behavior: "smooth", block: "center" }); }, 350);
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

  /* ---------- Anciens numeros de la Gazette (editions publiees dans le jeu) ---------- */
  var JOURNAUX = { gothique: "La Gazette du Sorcier", sorcier: "La Gazette du Sorcier", poudlard: "La Gazette de Poudlard" };
  function gazettes() {
    nav("gazette");
    main.innerHTML = '<div class="wrap"><div class="crumbs"><a href="#/">Portail</a> &rsaquo; Anciens numéros</div>' +
      '<div class="hero"><h1>Anciens numéros</h1><p>Les gazettes parues dans le jeu, de la plus récente à la plus ancienne.</p><div class="ornament"></div></div>' +
      '<div class="gzx-years"></div><input type="search" class="rev-search gzx-search" placeholder="Chercher un titre, une brève, un numéro..." hidden><div class="gzx-pile"><p class="gzx-empty">Chargement...</p></div></div>';
    var pile = main.querySelector(".gzx-pile"), bar = main.querySelector(".gzx-years"), se = main.querySelector(".gzx-search"), all = [], cur = "";
    function show() {
      var ws = norm(se.value.trim()).split(/\s+/).filter(Boolean);
      var list = all.filter(function (e) {
        if (cur && e.journal !== cur && !(cur === "sorcier" && e.journal === "gothique")) return false;
        if (!ws.length) return true;
        var t = norm([e.title, e.num, JOURNAUX[e.journal] || "", e.by || "", new Date(e.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })].concat(e.ticker || []).join(" "));
        return ws.every(function (w) { return t.indexOf(w) >= 0; });
      });
      pile.innerHTML = list.length ? list.map(function (e, i) {
        var d = new Date(e.date);
        return '<button type="button" class="gzx-paper" data-i="' + all.indexOf(e) + '" style="--r:' + ((i * 37 % 7) - 3) + 'deg">' +
          '<img src="' + esc(e.image) + '" alt="" loading="lazy"><span class="gzx-cap"><strong>' + esc(e.title) + "</strong><small>" +
          esc((JOURNAUX[e.journal] || "") + (e.num ? " · " + e.num : "") + " · " + d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })) + "</small></span></button>";
      }).join("") : '<p class="gzx-empty">' + (all.length ? "Aucune gazette ne correspond." : "Aucune gazette n'est encore parue.") + "</p>";
    }
    fetch("gazette/editions.json?n=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (list) {
      all = Array.isArray(list) ? list : [];
      var js = ["", "sorcier", "poudlard"].filter(function (j) { return !j || all.some(function (e) { return e.journal === j || (j === "sorcier" && e.journal === "gothique"); }); });
      se.hidden = all.length < 2; se.oninput = show;
      if (js.length > 2) bar.innerHTML = '<div class="years">' + js.map(function (j) { return '<button type="button" data-j="' + j + '"' + (j === cur ? ' class="on"' : "") + ">" + (j ? JOURNAUX[j] : "Toutes") + "</button>"; }).join("") + "</div>";
      show();
    });
    bar.onclick = function (ev) {
      var b = ev.target.closest("[data-j]"); if (!b) return;
      cur = b.dataset.j; bar.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); show();
    };
    pile.onclick = function (ev) {
      var b = ev.target.closest(".gzx-paper"); if (!b) return;
      var e = all[+b.dataset.i], box = document.createElement("div");
      box.className = "gzx-view"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", e.title);
      box.innerHTML = '<figure><img src="' + esc(e.image) + '" alt="' + esc(e.title) + '"><figcaption><strong>' + esc(e.title) + "</strong>" +
        (e.ticker && e.ticker.length ? "<ul>" + e.ticker.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") + "</figcaption></figure>" +
        '<button type="button" class="gzx-close" aria-label="Fermer">&times;</button>';
      document.body.appendChild(box);
      function close() { box.remove(); document.removeEventListener("keydown", key); window.removeEventListener("hashchange", close); }
      function key(k) { if (k.key === "Escape") close(); }
      window.addEventListener("hashchange", close);
      box.onclick = function (k) { if (k.target === box || k.target.closest(".gzx-close")) close(); };
      document.addEventListener("keydown", key);
      box.querySelector(".gzx-close").focus();
    };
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
    readingId = "";
    document.documentElement.classList.toggle("rw-locked", !readers());
    if (!logged() || !p[0] || p[0] === "portail" || p[0] === "suggestions") portalPage();
    else if (p[0] === "gazette") gazettes();
    else if (!readers() && p[0] !== "atelier") portalPage();
    else if (p[0] === "archives") home();
    else if (p[0] === "atelier" && role() === "prof") portalPage();  // l'atelier : Gazette et Ministere seulement
    else if (p[0] === "atelier" && window.RWGazette) { nav("atelier"); window.RWGazette.page(main); }
    else if (p[0] === "d") discipline(decodeURIComponent(p[1] || ""));
    else if (p[0] === "c") lesson(decodeURIComponent(p[1] || ""), /^sec-\d+$/.test(p[2] || "") ? p[2] : "");
    else if (p[0] === "reglement") rules();
    else if (p[0] === "revisions") revisions(decodeURIComponent(p[1] || ""));
    else if (p[0] === "r") revisionOne(decodeURIComponent(p[1] || ""));
    else if (p[0] === "examen") exam(decodeURIComponent(p[1] || ""));
    else if (p[0] === "revoir") review(p[1] === "tout");
    else if (p[0] === "sorts") spells();
    else if (p[0] === "potions") potions();
    else if (p[0] === "programme") programme(p[1] || "");
    else if (p[0] === "parcours") parcours();
    else if (p[0] === "hasard") return randomLesson(decodeURIComponent(p[1] || ""));
    else if (p[0] === "emploi-du-temps") timetable();
    else if (p[0] === "professeurs" && window.RWProfs) { nav("profs"); window.RWProfs.page(main); }
    else notFound();
    $("#sidebar").classList.remove("open");
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);
  // Site installable (ecran d'accueil) et pages deja chargees lisibles hors ligne.
  if ("serviceWorker" in navigator && window.isSecureContext) window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });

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
      if (links[sel].target === "_blank") window.open(href, "_blank", "noopener"); else { keepFind(href); location.hash = href; closeSearch(); }
    }
  });
  function keepFind(href) { if (/^#\/c\//.test(href)) try { sessionStorage.setItem("rw-find", input.value.trim()); } catch (e) {} }
  res.addEventListener("click", function (e) { var a = e.target.closest("a[href]"); if (a && a.target !== "_blank") { keepFind(a.getAttribute("href")); closeSearch(); } });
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
    }).join("") + '<label class="tm-calm"><input type="checkbox"' + (document.documentElement.classList.contains("rw-calme") ? " checked" : "") + "> Animations calmes</label>" +
      '<div class="tm-txt"><span>Texte</span>' + [["", "A"], ["l", "A+"], ["xl", "A++"]].map(function (t) {
        var on = t[0] ? document.documentElement.classList.contains("rw-txt-" + t[0]) : !/rw-txt-/.test(document.documentElement.className);
        return '<button type="button" data-txt="' + t[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : "") + ">" + t[1] + "</button>";
      }).join("") + "</div>" +
      '<label class="tm-calm tm-lis"><input type="checkbox"' + (document.documentElement.classList.contains("rw-lisible") ? " checked" : "") + "> Police plus lisible</label>" +
      '<div class="tm-txt tm-data"><span>Mes données</span><button type="button" data-exp title="Cours lus, favoris, notes, scores et réglages">Exporter</button><button type="button" data-imp>Importer</button></div>';
    document.body.appendChild(m);
    m.querySelector(".tm-calm input").onchange = function () {
      var on = this.checked; document.documentElement.classList.toggle("rw-calme", on);
      try { localStorage.setItem("rw-calme", on ? "1" : "0"); } catch (e) {}
    };
    m.querySelector(".tm-lis input").onchange = function () {
      var on = this.checked; document.documentElement.classList.toggle("rw-lisible", on);
      try { localStorage.setItem("rw-lisible", on ? "1" : "0"); } catch (e) {}
    };
    m.querySelectorAll("[data-txt]").forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation(); var de = document.documentElement;
        de.classList.remove("rw-txt-l", "rw-txt-xl"); if (b.dataset.txt) de.classList.add("rw-txt-" + b.dataset.txt);
        try { localStorage.setItem("rw-txt", b.dataset.txt); } catch (e2) {}
        m.querySelectorAll("[data-txt]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      };
    });
    m.querySelector("[data-exp]").onclick = function (e) { e.stopPropagation(); exportMine(); };
    m.querySelector("[data-imp]").onclick = function (e) { e.stopPropagation(); m.remove(); importMine(); };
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

  /* Sauvegarde des donnees de ce navigateur (lus, favoris, notes, scores, reglages) dans un fichier. */
  var MYKEYS = /^rw-(lus|favs|notes|last|miss|jours|quiz-[\w-]+|palette|txt|lisible|calme)$/;
  function exportMine() {
    var data = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (MYKEYS.test(k)) data[k] = localStorage.getItem(k); }
    var blob = new Blob([JSON.stringify({ app: "ravenwood", v: 1, date: new Date().toISOString(), data: data }, null, 1)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ravenwood-mes-donnees-" + today() + ".json";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importMine() {
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > 2000000) { alert("Fichier trop gros."); return; }
      f.text().then(function (t) {
        var j = JSON.parse(t), keys = j && j.app === "ravenwood" && j.data && typeof j.data === "object" ? Object.keys(j.data).filter(function (k) { return MYKEYS.test(k) && typeof j.data[k] === "string"; }) : [];
        if (!keys.length) throw new Error("bad");
        if (!confirm("Importer ce fichier ? Les cours lus, favoris, notes et scores de ce navigateur seront remplacés.")) return;
        for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (MYKEYS.test(k)) localStorage.removeItem(k); }
        keys.forEach(function (k) { localStorage.setItem(k, j.data[k]); });
        location.reload();
      }).catch(function () { alert("Ce fichier n'est pas une sauvegarde Ravenwood valide."); });
    };
    inp.click();
  }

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
