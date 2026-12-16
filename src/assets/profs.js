// Ravenwood - Corps enseignant (#/professeurs) : tapisserie, arbre centre, un medaillon par professeur.
// Clic sur un medaillon : carte de sorcier (retournable, biographie au dos).
// Lecture : professeurs et Ministere. Ajout / modification / suppression : Ministere uniquement (verifie par le serveur).
// Portraits : image fixe (JPEG) ou GIF anime (recadre et reencode en petit GIF).
(function () {
  "use strict";
  var HOUSES = ["", "Gryffondor", "Poufsouffle", "Serdaigle", "Serpentard", "Corps enseignant"];
  var CORPS = "Corps enseignant";
  var TSEP = " / "; // deux titres : "Professeur titulaire / Directeur de maison"
  var TITLES = ["", "Directeur", "Directrice", "Directeur adjoint", "Directrice adjointe", "Directeur de maison", "Directrice de maison",
    "Professeur titulaire", "Professeure titulaire", "Professeur", "Professeure", "Professeur de vol", "Professeure de vol", "Surveillant", "Surveillante",
    "Préfet", "Préfète", "Préfet-en-chef", "Préfète-en-chef", "Délégué", "Déléguée"];
  // Maisons : directeur de maison, prefets et delegues (groupes "Maison Gryffondor"...), hors de l'arbre des disciplines.
  var MAISONS = ["Gryffondor", "Poufsouffle", "Serdaigle", "Serpentard"];
  function maisonOf(subject) { var m = /^Maison (\S+)$/.exec(subject || ""); return m && MAISONS.indexOf(m[1]) >= 0 ? m[1] : ""; }
  var ROLES = [["dir", "Directeur de maison", /directeur de maison|directrice de maison/i], ["pref", "Préfets", /pr[ée]f[eè]t/i],
    ["del", "Délégués", /d[ée]l[ée]gu[ée]/i], ["autre", "Autres", /.?/]];
  function hcls(h) { return !h ? "" : " pf-" + (h === CORPS ? "corps" : h.toLowerCase()); }
  var DIRECTION = "Direction de l'école";
  var MOTTO = "DRACO DORMIENS NUNQUAM TITILLANDUS";
  var VW = 1400, VH = 900, MR = 33; // tapisserie (unites SVG), rayon d'un medaillon
  var SIL = '<svg class="pf-sil" viewBox="0 0 60 80" aria-hidden="true"><path d="M30 4 L40 30 H20 Z"/><path d="M14 31 H46 L42 34 H18 Z"/>' +
    '<circle cx="30" cy="42" r="9"/><path d="M10 80 C10 62 20 54 30 54 C40 54 50 62 50 80 Z"/></svg>';

  function rw() { return window.RW; }
  function todo(p) { var n = String(p.name || "").trim(); return !n || n === "À définir"; }
  function ini(p) { // initiales (ou "?") sur fond de la couleur de maison, tant qu'il n'y a pas de portrait
    if (todo(p)) return '<span class="pf-ini">?</span>';
    var w = String(p.name).trim().split(/\s+/), s = (w[0] || "").charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : "");
    return '<span class="pf-ini">' + esc(s.toUpperCase()) + "</span>";
  }
  function pic(p) { return p.portrait ? '<img src="' + esc(p.portrait) + '" alt="">' : ini(p); }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function medHtml(x, h) { // petit medaillon avec le nom (maisons, vue liste, bandeau des disciplines)
    return '<button type="button" class="pf-med pf-hmed' + hcls(x.house || h) + (todo(x) ? " pf-todo" : "") + '" data-id="' + x.id + '" title="' + esc(x.name) + '">' +
      '<span class="pf-hpic">' + pic(x) + '</span><span class="pf-hname">' + esc(x.name) + "</span>" + (x.title ? '<span class="pf-htitle">' + esc(String(x.title).split(" / ")[0]) + "</span>" : "") + "</button>";
  }
  // Liste des professeurs, partagee (bandeau "Enseignee par" des disciplines), gardee une minute.
  var cache = null;
  function fetchProfs() {
    var ses = S() && S().session();
    if (!ses || (ses.role !== "prof" && ses.role !== "staff")) return Promise.resolve([]);
    if (cache && Date.now() - cache.t < 60000) return cache.p;
    var pr = call("rw_profs", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret }).then(function (r) { return r.profs || []; });
    cache = { t: Date.now(), p: pr }; pr.catch(function () { cache = null; });
    return pr;
  }
  function subjOf(p) { return rw().data.subjects.filter(function (x) { return x.name === p.subject; })[0]; } // discipline enseignee (avec des cours)
  function popCard(p) {
    var m = S().modal('<div class="pf-pop">' + card(p) + '<p class="pt-help">Clique sur la carte pour la retourner.</p><div class="staff-actions"><button type="button" data-close>Fermer</button></div></div>');
    var c = m.el.querySelector(".pf-card"); c.onclick = function () { c.classList.toggle("flip"); };
  }
  // 4. Page d'une discipline : "Enseignee par" + medaillons.
  function strip(anchor, subject) {
    if (!anchor) return;
    fetchProfs().then(function (list) {
      var ps = list.filter(function (x) { return x.subject === subject; }).sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); });
      if (!ps.length || !document.body.contains(anchor)) return;
      var d = document.createElement("div"); d.className = "pf-strip";
      d.innerHTML = '<span class="pf-strip-t">Enseignée par</span><div class="pf-hmeds">' + ps.map(function (x) { return medHtml(x, ""); }).join("") + "</div>";
      d.addEventListener("click", function (e) { var b = e.target.closest("[data-id]"); if (b) popCard(ps.filter(function (x) { return x.id === +b.dataset.id; })[0]); });
      anchor.insertAdjacentElement("afterend", d);
    }).catch(function () {});
  }
  function S() { return window.RWStaff; }
  function esc(s) { return rw().esc(s); }
  var SURV = "Surveillants";
  var EXTRA = ["Vol", SURV]; // groupes sans cours dans les archives (Surveillants : au centre, a cote de la Direction)
  function subjects() {
    var s = [DIRECTION].concat(rw().data.subjects.map(function (x) { return x.name; }));
    EXTRA.forEach(function (x) { if (s.indexOf(x) < 0) s.push(x); });
    return s;
  }
  function call(name, args) { return S().rpc(name, args); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function f1(n) { return Math.round(n * 10) / 10; }

  /* ---------- Carte de sorcier (modele "Dos carte" : pentagone dore, bande, arche en accolade, plaque du nom) ---------- */
  var PENTA = "130,2 258,95 211,244 49,244 2,95";
  var GOLD = '<linearGradient id="pfGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9a8"/><stop offset=".35" stop-color="#d1a441"/>' +
    '<stop offset=".55" stop-color="#8a6424"/><stop offset=".8" stop-color="#e8c766"/><stop offset="1" stop-color="#a87d2c"/></linearGradient>';
  var ARCH = "M64 208 V112 C64 84 92 74 110 62 C123 53 128 46 130 36 C132 46 137 53 150 62 C168 74 196 84 196 112 V208 Z";
  function star5(x, y, r) {
    var p = [];
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; p.push(f1(x + rr * Math.cos(a)) + "," + f1(y + rr * Math.sin(a))); }
    return '<polygon class="pf-star" points="' + p.join(" ") + '"/>';
  }
  // Embleme de maison (bouclier 24x28) : flamme, patte, plume, serpent ; etoile sinon.
  // Blason en image : cartes de la Direction -> direction.*, sinon celui de la maison (voir assets/blasons/LISEZMOI.txt).
  function crestImg(p) {
    var B = (rw() && rw().data && rw().data.blasons) || {};
    return (p.subject === DIRECTION && B.direction) || B[p.house === CORPS ? "corps" : String(p.house || "ecole").toLowerCase()] || "";
  }
  function emblem(p, x, y) {
    var house = p.house || "", img = crestImg(p);
    if (img) return '<image href="assets/blasons/' + esc(img) + '" x="' + (x - 12) + '" y="' + (y - 13) + '" width="48" height="54" preserveAspectRatio="xMidYMid meet"/>';
    var s = { Gryffondor: '<path d="M12 4 C16 10 18 13 17 17 C16 21 14 23 12 23 C9 23 7 21 7 17 C7 14 9 12 10 9 C11 12 12 13 13 13 C13 10 12 7 12 4Z" class="pf-esym"/>',
      Poufsouffle: '<g class="pf-esym"><ellipse cx="12" cy="17" rx="4.6" ry="3.8"/><circle cx="6.6" cy="11.4" r="2"/><circle cx="10" cy="8.2" r="2"/><circle cx="14" cy="8.2" r="2"/><circle cx="17.4" cy="11.4" r="2"/></g>',
      Serdaigle: '<path d="M18 4 C9 8 7 15 8 22 L10 22 C10 16 12 10 18 4Z" class="pf-esym"/><path d="M8 24 L16 8" stroke="#f3e6c8" stroke-width=".9"/>',
      Serpentard: '<path d="M16 7 C8 6 6 11 12 13.5 C18 16 16 21.5 7 21" fill="none" stroke="#f3e6c8" stroke-width="2.6" stroke-linecap="round"/><circle cx="16.5" cy="7" r="2.3" class="pf-esym"/>' }[house];
    if (!s) s = '<polygon class="pf-esym" points="12,5 14.2,11 20.5,11.3 15.6,15.2 17.3,21.5 12,17.9 6.7,21.5 8.4,15.2 3.5,11.3 9.8,11"/>';
    return '<g transform="translate(' + x + " " + y + ')"><path d="M0 0 H24 V12 C24 21 17 26 12 28 C7 26 0 21 0 12 Z" class="pf-eshield" stroke="url(#pfGold)" stroke-width="1.6"/>' + s + "</g>";
  }
  // Ruban enroule le long des montants de l'arche (serpent pour Serpentard, comme le modele).
  function ribbon(x, flip, snake) {
    var d = "";
    for (var y = 112; y <= 204; y += 2) d += (d ? " L" : "M") + f1(x + (flip ? -1 : 1) * 6 * Math.sin((y - 112) / 92 * Math.PI * 5)) + " " + y;
    var h = '<path d="' + d + '" fill="none" stroke="#10140f" stroke-width="5.4" stroke-linecap="round" opacity=".75"/><path d="' + d + '" class="pf-rib" fill="none" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="1 3" opacity=".45"/>';
    if (snake) h += '<ellipse cx="' + x + '" cy="106" rx="3.6" ry="5.2" class="pf-rib" stroke="#10140f" stroke-width=".9"/><circle cx="' + (x - 1.3) + '" cy="104.5" r=".7" fill="#111"/><circle cx="' + (x + 1.3) + '" cy="104.5" r=".7" fill="#111"/>' +
      '<path d="M' + x + " 100.8 V97 M" + x + " 97.5 L" + (x - 1.4) + " 95.5 M" + x + " 97.5 L" + (x + 1.4) + ' 95.5" stroke="#b3262a" stroke-width=".7"/>';
    return h;
  }
  // Corps enseignant : une couleur de maison dans chaque coin de l'arche, fondues vers le centre.
  function quarters() {
    var Q = [["#9a2c24", 64, 36], ["#2f5596", 196, 36], ["#2e7a50", 64, 208], ["#b08a22", 196, 208]], h = "";
    Q.forEach(function (q, i) {
      h += '<radialGradient id="pfQ' + i + '" gradientUnits="userSpaceOnUse" cx="' + q[1] + '" cy="' + q[2] + '" r="150"><stop offset=".2" stop-color="' + q[0] +
        '"/><stop offset="1" stop-color="' + q[0] + '" stop-opacity="0"/></radialGradient>';
    });
    h = "<defs>" + h + '<clipPath id="pfQc"><path d="' + ARCH + '"/></clipPath></defs><g clip-path="url(#pfQc)"><rect x="64" y="36" width="132" height="172" fill="#1a1024"/>';
    Q.forEach(function (q, i) { h += '<rect x="64" y="36" width="132" height="172" fill="url(#pfQ' + i + ')"/>'; });
    return h + "</g>";
  }
  function cardBg(p) { // fond commun aux deux faces : cadre dore, bande de maison, etoiles, champ de l'arche
    return '<svg class="pf-cbg" viewBox="0 0 260 246" aria-hidden="true"><defs>' + GOLD +
      '<radialGradient id="pfShade" cx="50%" cy="42%" r="62%"><stop offset=".55" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient></defs>' +
      '<polygon points="' + PENTA + '" fill="url(#pfGold)"/><polygon points="130,8 251,97 207,239 53,239 9,97" fill="#3a1d05"/>' +
      '<polygon points="130,11 247,98 205,236 55,236 13,98" class="pf-band"/><polygon points="130,11 247,98 205,236 55,236 13,98" fill="url(#pfShade)"/>' +
      '<path d="M40 150 C70 120 70 70 120 26 M220 150 C190 120 190 70 140 26" fill="none" stroke="#fff" stroke-width="10" opacity=".06"/>' +
      star5(56, 86, 5.5) + star5(204, 86, 5.5) + star5(46, 172, 5) + star5(215, 166, 5) +
      '<path d="' + ARCH + '" class="pf-field"/>' + (p.house === CORPS ? quarters() : "") + "</svg>";
  }
  function cardFrame(p, back) { // par-dessus le portrait : arche, rubans, numero, plaque du nom
    var name = String(p.name || ""), long = name.length > 17, house = p.house || "";
    return '<svg class="pf-cfr" viewBox="0 0 260 246" aria-hidden="true">' +
      '<path d="' + ARCH + '" fill="none" stroke="#5a3a0e" stroke-width="15"/><path d="' + ARCH + '" fill="none" stroke="url(#pfGold)" stroke-width="13"/>' +
      '<path d="' + ARCH + '" fill="none" stroke="#fdf8ea" stroke-width="5"/><path d="' + ARCH + '" fill="none" stroke="url(#pfGold)" stroke-width="2.2"/>' +
      ribbon(64, false, house === "Serpentard") + ribbon(196, true, house === "Serpentard") +
      (back ? emblem(p, 118, 52) : "") +
      (p.id ? '<polygon points="40,104 58,122 40,140 22,122" fill="url(#pfGold)" stroke="#5a3a0e" stroke-width=".8"/><polygon points="40,109 53,122 40,135 27,122" fill="#7a4318"/>' +
        '<text x="40" y="126.5" text-anchor="middle" class="pf-num">' + esc(p.id) + "</text>" : "") +
      '<polygon points="56,222 68,209 192,209 204,222 192,235 68,235" fill="url(#pfGold)" stroke="#5a3a0e" stroke-width=".8"/>' +
      '<polygon points="62,222 71,212.5 189,212.5 198,222 189,231.5 71,231.5" fill="#4a1a22"/>' +
      '<text x="130" y="226.5" text-anchor="middle" class="pf-cname"' + (long ? ' textLength="118" lengthAdjust="spacingAndGlyphs"' + (name.length > 26 ? ' style="font-size:10.5px"' : "") : "") + ">" + esc(name) + "</text></svg>";
  }
  function card(p) {
    var h = hcls(p.house), bio = String(p.bio || "");
    return '<div class="pf-card' + h + '" tabindex="0" title="Cliquer pour retourner la carte"><div class="pf-inner">' +
      '<div class="pf-face pf-front">' + cardBg(p) +
      '<div class="pf-portrait">' + (p.portrait ? '<img src="' + esc(p.portrait) + '" alt="">' : SIL) + "</div>" + cardFrame(p, false) + "</div>" +
      '<div class="pf-face pf-back">' + cardBg(p) + '<div class="pf-btxt' + (crestImg(p) ? " pf-crest" : "") + '">' +
      (p.title ? "<em>" + String(p.title).split(TSEP).map(esc).join("<br>") + "</em>" : "") +
      "<p" + (bio.length > 320 ? ' class="pf-long"' : bio.length > 180 ? ' class="pf-mid"' : "") + ">" + (esc(bio) || '<span class="empty">Pas encore de biographie.</span>').replace(/\n/g, "<br>") + "</p>" +
      '<div class="pf-subj">' + esc(p.subject) + (p.house && String(p.subject || "").indexOf(p.house) < 0 ? " · " + esc(p.house) : "") + "</div></div>" + cardFrame(p, true) + "</div></div></div>";
  }

  /* ---------- Dessin de la tapisserie (SVG) ---------- */
  function bez(p0, c1, c2, p1, t) {
    var u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
            u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1]];
  }
  // Branche effilee : polygone le long d'une courbe de Bezier, largeur w0 -> w1.
  function taper(p0, c1, c2, p1, w0, w1) {
    var L = [], R = [], N = 22;
    for (var i = 0; i <= N; i++) {
      var t = i / N, a = bez(p0, c1, c2, p1, t), b = bez(p0, c1, c2, p1, Math.min(1, t + 0.01)), c = bez(p0, c1, c2, p1, Math.max(0, t - 0.01));
      var dx = b[0] - c[0], dy = b[1] - c[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
      L.push(f1(a[0] - dy / d * w) + " " + f1(a[1] + dx / d * w)); R.unshift(f1(a[0] + dy / d * w) + " " + f1(a[1] - dx / d * w));
    }
    return '<path class="tw" d="M' + L.join(" L") + " L" + R.join(" L") + 'Z"/>';
  }
  function ctrl(p0, p1, bend) { // points de controle d'une branche courbee vers le haut
    var mx = (p0[0] + p1[0]) / 2;
    return [p0, [p0[0] + (mx - p0[0]) * 0.3, p0[1] - bend], [p1[0] - (p1[0] - mx) * 0.3, p1[1] + bend * 0.4], p1];
  }
  function curve(p0, p1, bend, w0, w1) { var C = ctrl(p0, p1, bend); return taper(C[0], C[1], C[2], C[3], w0, w1); }
  function leaf(x, y, ang, len) { // feuille pointue, attachee par la base
    var w = len * 0.32;
    return '<path class="lf" d="M0 0 Q' + f1(len * 0.45) + " " + f1(-w) + " " + f1(len) + " 0 Q" + f1(len * 0.45) + " " + f1(w) + ' 0 0Z" transform="translate(' +
      f1(x) + " " + f1(y) + ") rotate(" + f1(ang * 180 / Math.PI) + ')"/>';
  }
  function sprig(r, x, y, ang, n) { // rameau : tige courte, feuilles alternees, une feuille au bout
    var len = 16 + n * 7, ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len, h = "";
    h += '<path class="tw2" d="M' + f1(x) + " " + f1(y) + " L" + f1(ex) + " " + f1(ey) + '"/>';
    for (var i = 0; i < n; i++) {
      var t = 0.3 + 0.6 * i / Math.max(1, n), lx = x + (ex - x) * t, ly = y + (ey - y) * t;
      h += leaf(lx, ly, ang + (i % 2 ? 0.7 : -0.7), 12 + r() * 4);
    }
    return h + leaf(ex, ey, ang + (r() - 0.5) * 0.3, 14);
  }
  function decorate(r, C, count, from, to) { // rameaux repartis sur la courbe de la branche, alternes, penches vers le bout
    var h = "";
    for (var i = 0; i < count; i++) {
      var t = from + (to - from) * (i + 0.5) / count + (r() - 0.5) * 0.04, a = bez(C[0], C[1], C[2], C[3], t);
      var b = bez(C[0], C[1], C[2], C[3], Math.min(1, t + 0.01)), dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
      h += sprig(r, a[0], a[1], dir + (i % 2 ? 0.75 : -0.75), 3 + Math.floor(r() * 2));
    }
    return h;
  }
  function scroll(cx, cy, text, size, cls) { // banderole avec bouts replies
    var w = Math.max(60, text.length * size * 0.66 + 26), h = size + 10, x1 = cx - w / 2, x2 = cx + w / 2, y1 = cy - h / 2, y2 = cy + h / 2;
    return '<g class="' + (cls || "sc") + '">' +
      '<path class="sc-t" d="M' + f1(x1 + 8) + " " + f1(y1 + 5) + " L" + f1(x1 - 14) + " " + f1(y1 + 5) + " L" + f1(x1 - 6) + " " + f1(cy + 5) + " L" + f1(x1 - 14) + " " + f1(y2 + 5) + " L" + f1(x1 + 8) + " " + f1(y2 + 5) + 'Z"/>' +
      '<path class="sc-t" d="M' + f1(x2 - 8) + " " + f1(y1 + 5) + " L" + f1(x2 + 14) + " " + f1(y1 + 5) + " L" + f1(x2 + 6) + " " + f1(cy + 5) + " L" + f1(x2 + 14) + " " + f1(y2 + 5) + " L" + f1(x2 - 8) + " " + f1(y2 + 5) + 'Z"/>' +
      '<path class="sc-m" d="M' + f1(x1) + " " + f1(y1) + " Q" + f1(cx) + " " + f1(y1 - 4) + " " + f1(x2) + " " + f1(y1) + " L" + f1(x2) + " " + f1(y2) + " Q" + f1(cx) + " " + f1(y2 - 4) + " " + f1(x1) + " " + f1(y2) + 'Z"/>' +
      '<text x="' + f1(cx) + '" y="' + f1(cy + size * 0.36) + '" font-size="' + size + '">' + esc(text) + "</text></g>";
  }

  // Positions : la Direction a la fourche, chaque discipline au bout d'une branche, les professeurs en couronne autour.
  function layout(list) {
    var subs = subjects().slice(1).filter(function (s) { return s !== SURV; }), extra = [];
    list.forEach(function (p) { if (p.subject !== DIRECTION && p.subject !== SURV && subs.indexOf(p.subject) < 0 && extra.indexOf(p.subject) < 0) extra.push(p.subject); });
    subs = subs.concat(extra);
    function cap(s, ps) { // au-dela de 6, un medaillon "+N" ouvre toute la discipline
      return ps.length <= 5 ? ps : ps.slice(0, 4).concat([{ more: true, subject: s, id: 0, name: "+" + (ps.length - 4) + " autres", house: "" }]);
    }
    function of(s) { return list.filter(function (p) { return p.subject === s; }).sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); }); }
    var meds = [], nodes = [], fork = [VW / 2, 640], n = subs.length;
    var dir = cap(DIRECTION, of(DIRECTION));
    var sv = cap(SURV, of(SURV)), svLabel = null;
    // Centre de l'arbre : Direction et Surveillants sur la meme rangee, au-dessus de la fourche (deux groupes separes par un espace)
    var all = dir.concat(sv), gap = dir.length && sv.length ? 56 : 0, span = (all.length - 1) * 86 + gap, x = VW / 2 - span / 2;
    if (all.length > 7) { gap = 0; } // beaucoup de monde : rangees de 6
    all.forEach(function (p, j) {
      var row = all.length > 7 ? Math.floor(j / 6) : 0, c = all.length > 7 ? j % 6 : j, inRow = all.length > 7 ? Math.min(6, all.length - row * 6) : all.length;
      var px = all.length > 7 ? VW / 2 + (c - (inRow - 1) / 2) * 86 : x + j * 86 + (j >= dir.length ? gap : 0);
      meds.push({ p: p, x: px, y: 560 - row * 92, from: fork, sv: j >= dir.length });
    });
    var dm = meds.filter(function (m) { return m.from === fork && !m.sv; }), dirX = dm.length && svLabel === null && sv.length ? dm.reduce(function (a, m) { return a + m.x; }, 0) / dm.length : fork[0];
    var svm = meds.filter(function (m) { return m.sv; });
    if (svm.length) svLabel = [svm.reduce(function (a, m) { return a + m.x; }, 0) / svm.length, Math.max.apply(null, svm.map(function (m) { return m.y; })) + MR + 36];
    var busy = subs.some(function (s) { return of(s).length > 2; }), RX = busy ? 600 : 500, RY = busy ? 500 : 440; // branches plus longues si couronnes doubles
    subs.forEach(function (s, i) {
      var t = Math.PI * (0.94 - 0.88 * (n > 1 ? i / (n - 1) : 0.5)), P = [VW / 2 + RX * Math.cos(t), 690 - RY * Math.sin(t)];
      var all = of(s), ps = cap(s, all), k = 0, ri = 0;
      nodes.push({ s: s, x: P[0], y: P[1], t: t, n: all.length });
      var ux = Math.cos(t), uy = -Math.sin(t), prev = P;
      ps.forEach(function (p, j) { // le long de la branche, en zigzag : chaque discipline reste dans son couloir
        var R = 112 + 84 * j, lat = j ? (j % 2 ? 40 : -40) : 0;
        var x = P[0] + ux * R - uy * lat, y = P[1] + uy * R + ux * lat;
        meds.push({ p: p, x: x, y: y, from: prev }); prev = [x, y];
      });
    });
    // cadre : la tapisserie s'agrandit si des couronnes depassent
    var x0 = 0, x1 = VW, y0 = 0;
    meds.forEach(function (m) { x0 = Math.min(x0, m.x - 70); x1 = Math.max(x1, m.x + 70); y0 = Math.min(y0, m.y - MR - 66); });
    nodes.forEach(function (nd) { var hw = nd.s.length * 4.5 + 34; x0 = Math.min(x0, nd.x - hw); x1 = Math.max(x1, nd.x + hw); });
    return { meds: meds, nodes: nodes, fork: fork, svLabel: svLabel, dirX: dirX, box: { x0: Math.floor(x0), y0: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(VH - y0) } };
  }

  function tapestry(L) {
    var r = rng(11), h = "";
    h += '<defs><filter id="pfWeave" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .5" numOctaves="2" seed="3"/>' +
      '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in2="SourceGraphic" mode="multiply"/></filter>' +
      '<radialGradient id="pfVig" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>';
    var B = L.box, rect = 'x="' + B.x0 + '" y="' + B.y0 + '" width="' + B.w + '" height="' + B.h + '"';
    h += "<rect " + rect + ' class="bg" filter="url(#pfWeave)"/><rect ' + rect + ' fill="url(#pfVig)"/>';
    // racines et tronc
    var base = [VW / 2, VH - 46], fork = L.fork;
    [[-260, 0], [-150, 14], [150, 14], [260, 0]].forEach(function (o) { h += curve([base[0], base[1] - 30], [base[0] + o[0], base[1] - 2 + o[1] * 0], 20, 16, 3); });
    h += taper([VW / 2, base[1]], [VW / 2 - 10, 780], [VW / 2 + 8, 700], fork, 74, 34);
    // branches vers les disciplines
    L.nodes.forEach(function (nd) {
      h += curve(fork, [nd.x, nd.y], 90, 22, 7);
      h += decorate(r, ctrl(fork, [nd.x, nd.y], 90), 7, 0.24, 0.88);
    });
    // rameaux vers chaque medaillon
    L.meds.forEach(function (m) { h += curve(m.from, [m.x, m.y], 18, 7, 2.5); h += decorate(r, ctrl(m.from, [m.x, m.y], 18), 1, 0.35, 0.55); });
    // logo sur le tronc
    h += '<image href="assets/logo.png" x="' + (VW / 2 - 62) + '" y="' + (VH - 190) + '" width="124" height="124" opacity=".95"/>';
    // banderoles : disciplines, Direction, noms
    L.nodes.forEach(function (nd) { h += scroll(nd.x, nd.y + 4, nd.s.toUpperCase(), 13, "sc sc-d"); });
    h += scroll(L.dirX, fork[1] + 10, "DIRECTION", 13, "sc sc-d");
    if (L.svLabel) h += scroll(L.svLabel[0], fork[1] + 10, "SURVEILLANTS", 11, "sc sc-d");
    L.meds.forEach(function (m) { h += scroll(m.x, m.y + MR + 12, m.p.name, 9.5); });
    // frises haut et bas
    var band = "";
    band = "♦  " + MOTTO + "  ♦"; // une seule fois, centree
    [[B.y0, 46], [VH - 46, 46]].forEach(function (b, k) {
      h += '<rect class="band" x="' + B.x0 + '" y="' + b[0] + '" width="' + B.w + '" height="' + b[1] + '"/>' +
        '<rect class="band-l" x="' + B.x0 + '" y="' + (b[0] + 4) + '" width="' + B.w + '" height="' + (b[1] - 8) + '"/>' +
        '<text class="band-t" text-anchor="middle" x="' + (B.x0 + B.w / 2) + '" y="' + (b[0] + 31) + '">' + band + "</text>";
    });
    return '<svg class="pf-svg" viewBox="' + B.x0 + " " + B.y0 + " " + B.w + " " + B.h + '" role="img" aria-label="Arbre du corps enseignant">' + h + "</svg>";
  }

  /* ---------- Portrait GIF anime : recadre et reencode (encodeur de la Gazette) ---------- */
  function gifPortrait(m, cy, W, H, maxFrames, cx) {
    cx = cx == null ? 0.5 : cx;
    var T = window.RWGazette.tools, n = m.frames.length, step = Math.ceil(n / maxFrames), c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d", { willReadFrequently: true }), hist = new Uint32Array(32768), frames = [];
    for (var i = 0; i < n; i += step) {
      var bm = m.frames[i].bm, d = 0;
      for (var k = i; k < Math.min(n, i + step); k++) d += m.frames[k].d;
      var z = Math.max(W / bm.width, H / bm.height), dw = bm.width * z, dh = bm.height * z;
      g.clearRect(0, 0, W, H); g.drawImage(bm, (W - dw) * cx, (H - dh) * cy, dw, dh);
      var px = g.getImageData(0, 0, W, H).data;
      for (var q = 0; q < px.length; q += 12) hist[(px[q] >> 3) << 10 | (px[q + 1] >> 3) << 5 | (px[q + 2] >> 3)]++;
      frames.push({ px: px, d: d });
    }
    var pal = T.medianCut(hist, 256), map = T.Mapper(pal), out = T.Bytes();
    while (pal.length < 256) pal.push([0, 0, 0]);
    out.s("GIF89a"); out.w(W); out.w(H); out.b(0xF7); out.b(0); out.b(0);
    pal.forEach(function (p) { out.b(p[0]); out.b(p[1]); out.b(p[2]); });
    out.b(0x21); out.b(0xFF); out.b(11); out.s("NETSCAPE2.0"); out.b(3); out.b(1); out.w(0); out.b(0);
    frames.forEach(function (f) {
      var idx = new Uint8Array(W * H);
      for (var p = 0, j = 0; j < idx.length; p += 4, j++) idx[j] = map(f.px[p], f.px[p + 1], f.px[p + 2]);
      out.b(0x21); out.b(0xF9); out.b(4); out.b(4); out.w(Math.max(2, Math.round(f.d * 100))); out.b(0); out.b(0);
      out.b(0x2C); out.w(0); out.w(0); out.w(W); out.w(H); out.b(0);
      T.lzw(out, idx, 8);
    });
    out.b(0x3B);
    return new Promise(function (ok) {
      var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.readAsDataURL(new Blob([out.out()], { type: "image/gif" }));
    });
  }
  // Extrait d'une video -> images (meme forme qu'un GIF decode), pour l'encodeur GIF.
  function videoClip(m, start, len, fps) {
    var v = m.el, n = Math.max(2, Math.round(len * fps)), frames = [], i = 0;
    var sc = Math.min(1, 480 / Math.max(m.w, m.h)), c = document.createElement("canvas");
    c.width = Math.round(m.w * sc); c.height = Math.round(m.h * sc);
    var g = c.getContext("2d"), end = (v.duration || m.dur) - 0.05;
    v.pause();
    function seek(tt) {
      return new Promise(function (ok) {
        var done = false, fin = function () { if (!done) { done = true; v.onseeked = null; ok(); } };
        v.onseeked = fin; setTimeout(fin, 2000); v.currentTime = tt;
      });
    }
    function next() {
      if (i >= n) return Promise.resolve({ kind: "anim", frames: frames, w: c.width, h: c.height, dur: n / fps });
      return seek(Math.max(0, Math.min(end, start + i / fps))).then(function () {
        g.drawImage(v, 0, 0, c.width, c.height); return createImageBitmap(c);
      }).then(function (bm) { frames.push({ bm: bm, t: i / fps, d: 1 / fps }); i++; return next(); });
    }
    return next();
  }
  function encodeAnim(m, cy, cx) { // essais de plus en plus legers jusqu'a passer sous la limite du serveur
    var tries = [[240, 320, 40], [210, 280, 30], [180, 240, 24], [150, 200, 16]];
    function go(i) {
      return gifPortrait(m, cy, tries[i][0], tries[i][1], tries[i][2], cx).then(function (url) {
        if (url.length > 950000 && i < tries.length - 1) return go(i + 1);
        if (url.length > 950000) throw new Error("GIF trop lourd, même réduit. Essaie un GIF plus court.");
        return url;
      });
    }
    return go(0);
  }

  /* ---------- Page ---------- */
  function page(main) {
    var ses = S() && S().session();
    var staff = ses && ses.role === "staff";
    main.innerHTML = '<div class="wrap wide pf"><div class="crumbs"><a href="#/">Portail</a> &rsaquo; Corps enseignant</div>' +
      '<div class="hero"><h1>Corps enseignant</h1><p>L\'arbre des professeurs de Ravenwood. Clique sur un médaillon pour voir sa carte.</p><div class="ornament"></div></div>' +
      (staff ? '<div class="pf-bar"><button type="button" class="pt-enter-btn pf-addbtn" data-add>+ Ajouter un professeur</button>' +
        '<span class="pt-help">Ministère de la Magie : clique sur un médaillon puis sur <em>Modifier</em>.</span></div>' : "") +
      '<div class="pf-toolbar"><input type="search" class="pf-search" placeholder="Rechercher un professeur, une discipline, un titre..." aria-label="Rechercher un professeur">' +
      '<button type="button" class="pf-view"></button>' + (staff ? '<span class="pf-todo-n"></span>' : "") + "</div>" +
      '<div id="pfTree"><p class="empty">Chargement...</p></div></div>';
    var mode = "";
    try { mode = localStorage.getItem("rw-pf-view") || ""; } catch (e) {}
    if (!mode) mode = window.matchMedia && matchMedia("(max-width: 760px)").matches ? "list" : "tree";
    var search = main.querySelector(".pf-search"), viewBtn = main.querySelector(".pf-view");
    viewBtn.onclick = function () { mode = mode === "list" ? "tree" : "list"; try { localStorage.setItem("rw-pf-view", mode); } catch (e) {} draw(); };
    search.addEventListener("input", function () { filter(); });
    search.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var hits = matches(); if (hits.length === 1) show(hits[0]);
    });
    function matches() {
      var q = norm(search.value).trim(); if (!q) return [];
      return list.filter(function (x) { return norm(x.name + " " + x.title + " " + x.subject + " " + x.house).indexOf(q) >= 0; });
    }
    function filter() { // surligne les resultats, estompe le reste
      var q = norm(search.value).trim(), ids = {};
      matches().forEach(function (x) { ids[x.id] = 1; });
      tree.querySelectorAll("[data-id]").forEach(function (b) { b.classList.toggle("pf-hit", !!q && !!ids[b.dataset.id]); b.classList.toggle("pf-dim", !!q && !ids[b.dataset.id]); });
      var first = tree.querySelector(".pf-hit"); if (first && q) first.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }
    function afterDraw() {
      viewBtn.textContent = mode === "list" ? "Vue arbre" : "Vue liste";
      var nt = list.filter(todo).length, tn = main.querySelector(".pf-todo-n");
      if (tn) tn.textContent = nt ? nt + " carte" + (nt > 1 ? "s" : "") + " à compléter" : "Toutes les cartes sont complétées";
      filter();
    }
    function listHtml() { // vue liste : un groupe par discipline
      var gs = [DIRECTION].concat(subjects().slice(1));
      list.forEach(function (x) { if (!maisonOf(x.subject) && gs.indexOf(x.subject) < 0) gs.push(x.subject); });
      return '<div class="pf-list">' + gs.map(function (s) {
        var ps = list.filter(function (x) { return x.subject === s; }).sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); });
        return '<section class="pf-lgroup"><h3>' + esc(s) + ' <span class="count">' + ps.length + "</span></h3>" +
          (ps.length ? '<div class="pf-hmeds">' + ps.map(function (x) { return medHtml(x, ""); }).join("") + "</div>" : '<p class="pf-hnone">Poste vacant</p>') + "</section>";
      }).join("") + "</div>";
    }
    var tree = main.querySelector("#pfTree"), list = [];
    function load() {
      cache = null;
      call("rw_profs", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret }).then(function (r) { list = r.profs || []; draw(); })
        .catch(function (e) { tree.innerHTML = '<p class="staff-msg err">' + esc(e.message) + "</p>"; });
    }
    function draw() {
      if (mode === "list") { tree.innerHTML = listHtml() + housesHtml(); afterDraw(); return; }
      var L = layout(list.filter(function (x) { return !maisonOf(x.subject); }));
      var B = L.box;
      tree.innerHTML = '<div class="pf-scroll"><div class="pf-tap" style="min-width:' + Math.round(B.w * 0.6) + 'px">' + tapestry(L) +
        L.meds.map(function (m) {
          if (m.p.more) return '<button type="button" class="pf-med pf-more" data-more="' + esc(m.p.subject) + '" title="Voir toute la discipline" style="left:' +
            f1((m.x - B.x0) / B.w * 100) + "%;top:" + f1((m.y - B.y0) / B.h * 100) + "%;width:" + f1(2 * MR / B.w * 100) + '%"><span>' + esc(m.p.name.split(" ")[0]) + "</span></button>";
          return '<button type="button" class="pf-med' + hcls(m.p.house) + (todo(m.p) ? " pf-todo" : "") + '" data-id="' + m.p.id + '" title="' + esc(m.p.name) +
            '" style="left:' + f1((m.x - B.x0) / B.w * 100) + "%;top:" + f1((m.y - B.y0) / B.h * 100) + "%;width:" + f1(2 * MR / B.w * 100) + '%">' +
            pic(m.p) + "</button>";
        }).join("") + "</div></div>" +
        (list.length ? "" : '<p class="empty pf-none">Aucun professeur pour l\'instant.' + (staff ? " Utilise « Ajouter un professeur »." : "") + "</p>") + housesHtml();
      afterDraw();
    }
    function show(p) {
      var m = S().modal('<div class="pf-pop">' + card(p) + '<p class="pt-help">Clique sur la carte pour la retourner.</p>' +
        '<div class="staff-actions">' + (subjOf(p) ? '<button type="button" class="primary" data-courses>Voir ses cours (' + subjOf(p).count + ")</button>" : "") +
        (staff ? '<button type="button" data-edit>Modifier</button>' : "") + '<button type="button" data-close>Fermer</button></div></div>');
      var go = m.el.querySelector("[data-courses]");
      if (go) go.onclick = function () { m.close(); location.hash = "#/d/" + subjOf(p).slug; };
      var c = m.el.querySelector(".pf-card");
      c.onclick = function () { c.classList.toggle("flip"); };
      c.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.classList.toggle("flip"); } };
      var ed = m.el.querySelector("[data-edit]");
      if (ed) ed.onclick = function () { m.close(); editor(p); };
      setTimeout(function () { c.focus(); }, 30);
    }
    function housesHtml() { // une colonne par maison, membres ranges par role
      return '<h2 class="rules-h pf-hh">Les Maisons</h2><div class="pf-houses">' + MAISONS.map(function (h) {
        var mem = list.filter(function (x) { return maisonOf(x.subject) === h; }).sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); });
        var used = {}, body = "";
        ROLES.forEach(function (r) {
          var ps = mem.filter(function (x) { if (used[x.id] || !r[2].test(x.title || "")) return false; used[x.id] = 1; return true; });
          if (!ps.length && r[0] === "autre") return;
          body += '<div class="pf-role"><h4>' + r[1] + "</h4>" + (ps.length ? '<div class="pf-hmeds">' + ps.map(function (x) {
            return '<button type="button" class="pf-med pf-hmed' + hcls(x.house || h) + (todo(x) ? " pf-todo" : "") + '" data-id="' + x.id + '" title="' + esc(x.name) + '">' +
              '<span class="pf-hpic">' + pic(x) + '</span><span class="pf-hname">' + esc(x.name) + "</span></button>";
          }).join("") + "</div>" : '<p class="pf-hnone">À désigner</p>') + "</div>";
        });
        return '<section class="pf-hcol pf-' + h.toLowerCase() + '"><header>' + esc(h) + "</header>" + body +
          (staff ? '<button type="button" class="pf-hadd" data-hadd="' + h + '">+ Ajouter</button>' : "") + "</section>";
      }).join("") + "</div>";
    }
    function group(s) { // toutes les cartes d'une discipline
      var ps = list.filter(function (p) { return p.subject === s; }).sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); });
      var m = S().modal('<div class="pf-group"><h2>' + esc(s) + ' <small>(' + ps.length + ")</small></h2>" + '<p class="pt-help">Clique sur une carte pour la retourner.</p>' +
        '<div class="pf-grid">' + ps.map(function (p) {
          return '<div class="pf-cell">' + card(p) + (staff ? '<button type="button" data-gedit="' + p.id + '">Modifier</button>' : "") + "</div>";
        }).join("") + '</div><div class="staff-actions"><button type="button" data-close>Fermer</button></div></div>');
      m.el.addEventListener("click", function (e) {
        var ge = e.target.closest("[data-gedit]");
        if (ge) { m.close(); editor(list.filter(function (p) { return p.id === +ge.dataset.gedit; })[0]); return; }
        var c = e.target.closest(".pf-card"); if (c) c.classList.toggle("flip");
      });
    }
    main.addEventListener("click", function (e) {
      var hd = e.target.closest("[data-hadd]");
      if (hd && staff) { editor({ subject: "Maison " + hd.dataset.hadd, house: hd.dataset.hadd, title: "Préfet", pos: 0 }); return; }
      var md = e.target.closest(".pf-med"), ad = e.target.closest("[data-add]");
      if (md && md.dataset.more) group(md.dataset.more);
      else if (md) show(list.filter(function (p) { return p.id === +md.dataset.id; })[0]);
      else if (ad && staff) editor({ subject: DIRECTION, pos: 0 });
    });

    function groups() { // disciplines + groupes ajoutes par le Ministere
      var g = subjects().concat(MAISONS.map(function (h) { return "Maison " + h; }));
      list.forEach(function (x) { if (g.indexOf(x.subject) < 0) g.push(x.subject); });
      return g;
    }
    function editor(p) {
      if (!p) return;
      var portrait = p.portrait || "", media = null;
      var m = S().modal('<h2>' + (p.id ? "Modifier la carte" : "Nouveau professeur") + '</h2><form class="pf-form" autocomplete="off"><div class="pf-ed">' +
        '<div class="pf-ed-fields">' +
        '<label class="staff-full">Nom<input data-f="name" maxlength="60" required></label>' +
        '<div class="staff-row">' + ["title", "title2"].map(function (k, i) {
          return "<label>" + (i ? "Second titre (facultatif)" : "Titre") + '<select data-t="' + k + '">' +
            TITLES.map(function (x) { return '<option value="' + esc(x) + '">' + (x || "Aucun") + "</option>"; }).join("") + '<option value="__new">Autre titre...</option></select></label>';
        }).join("") + "</div>" +
        '<div class="staff-row"><label>Discipline<select data-f="subject">' + groups().map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("") +
        '<option value="__new">Autre groupe (ex. Directeurs de maison)...</option></select></label>' +
        '<label>Maison<select data-f="house">' + HOUSES.map(function (x) { return '<option value="' + x + '">' + (x === CORPS ? "Corps enseignant (4 maisons)" : x || "Aucune") + "</option>"; }).join("") + "</select></label></div>" +
        '<div class="staff-row"><label>Ordre dans la discipline<input data-f="pos" type="number" min="0" max="999"></label>' +
        '<label>Portrait (image, GIF ou clip vidéo)<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" data-portrait></label></div>' +
        '<div class="staff-row pf-clip" hidden><label>Début de l\'extrait : <span data-startv>0</span> s<input type="range" min="0" max="10" step="0.1" value="0" data-start></label>' +
        '<label>Durée de l\'extrait<select data-len><option value="2">2 s</option><option value="3" selected>3 s</option><option value="4">4 s</option></select></label></div>' +
        '<div class="staff-row pf-crop" hidden><input type="hidden" value="25" data-crop><input type="hidden" value="50" data-cropx>' +
        '<span class="pf-tip">Glisse le portrait sur l\'aperçu de la carte pour le cadrer.</span>' +
        '<button type="button" data-noportrait>Retirer le portrait</button></div><p class="pf-gifinfo" role="status"></p>' +
        '<label class="staff-full">Biographie (au dos de la carte, 500 caractères max.)<textarea data-f="bio" rows="6" maxlength="500"></textarea></label></div>' +
        '<div class="pf-ed-prev"></div></div>' +
        '<div class="staff-actions"><span class="staff-msg" role="status"></span>' + (p.id ? '<button type="button" class="danger" data-del>Supprimer</button>' : "") +
        '<button type="button" data-close>Annuler</button><button class="primary">Enregistrer</button></div></form>');
      var el = m.el, f = el.querySelector("form"), msg = el.querySelector(".staff-msg"), prev = el.querySelector(".pf-ed-prev"), info = el.querySelector(".pf-gifinfo");
      var subj = el.querySelector('[data-f="subject"]'), save = el.querySelector("button.primary"), busy = 0;
      if (groups().indexOf(p.subject) < 0) subj.querySelector('[value="__new"]').insertAdjacentHTML("beforebegin", "<option>" + esc(p.subject) + "</option>");
      var tparts = String(p.title || "").split(TSEP);
      el.querySelectorAll("[data-t]").forEach(function (tsel, i) {
        var cur = (tparts[i] || "").trim();
        if (cur && TITLES.indexOf(cur) < 0) tsel.querySelector('[value="__new"]').insertAdjacentHTML("beforebegin", '<option value="' + esc(cur) + '">' + esc(cur) + "</option>");
        tsel.value = cur; tsel.dataset.prev = cur;
        tsel.onchange = function () {
          if (tsel.value !== "__new") { tsel.dataset.prev = tsel.value; return; }
          var v = (prompt("Titre :", "") || "").trim().replace(/\//g, "-").slice(0, 38);
          if (!v) { tsel.value = tsel.dataset.prev || ""; return; }
          tsel.querySelector('[value="__new"]').insertAdjacentHTML("beforebegin", '<option value="' + esc(v) + '">' + esc(v) + "</option>");
          tsel.value = v; tsel.dataset.prev = v; paint();
        };
      });
      subj.onchange = function () {
        var mh = maisonOf(subj.value); if (mh) { el.querySelector('[data-f="house"]').value = mh; paint(); }
        if (subj.value !== "__new") return;
        var g = (prompt("Nom du nouveau groupe (il aura sa propre branche dans l'arbre) :", "Directeurs de maison") || "").trim().slice(0, 60);
        if (!g) { subj.value = p.subject || DIRECTION; return; }
        if (groups().indexOf(g) < 0) subj.querySelector('[value="__new"]').insertAdjacentHTML("beforebegin", "<option>" + esc(g) + "</option>");
        subj.value = g; paint();
      };
      ["name", "subject", "pos", "bio"].forEach(function (k) { el.querySelector('[data-f="' + k + '"]').value = p[k] == null ? "" : p[k]; });
      el.querySelector('[data-f="house"]').value = p.house || "";
      function val() {
        var o = { portrait: portrait };
        ["name", "subject", "house", "bio"].forEach(function (k) { o[k] = el.querySelector('[data-f="' + k + '"]').value.trim(); });
        o.title = Array.prototype.map.call(el.querySelectorAll("[data-t]"), function (x) { return x.value === "__new" ? "" : x.value.trim(); })
          .filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(TSEP).slice(0, 80);
        o.pos = Math.max(0, Math.min(999, +el.querySelector('[data-f="pos"]').value || 0));
        return o;
      }
      function paint() { var o = val(); o.name = o.name || "Nom du professeur"; prev.innerHTML = card(o); }
      el.querySelector(".pf-crop").hidden = !portrait; // portrait deja enregistre : bouton "Retirer" visible
      el.querySelector(".pf-tip").hidden = true;
      f.addEventListener("input", function (e) { if (!e.target.matches("[data-crop]")) paint(); });
      var pd = null, prevDrag = false, srcUrl = "";
      prev.addEventListener("click", function () { if (prevDrag) { prevDrag = false; return; } var c = prev.querySelector(".pf-card"); if (c) c.classList.toggle("flip"); });
      // cadrage : glisser le portrait (apercu en direct sur l'image d'origine, reencodage au lacher)
      prev.addEventListener("pointerdown", function (e) {
        var por = e.target.closest(".pf-front .pf-portrait"), img = por && por.querySelector("img");
        if (!img || !media) return;
        e.preventDefault();
        if (srcUrl) img.src = srcUrl;
        pd = { x: e.clientX, y: e.clientY, cx: +el.querySelector("[data-cropx]").value, cy: +el.querySelector("[data-crop]").value, w: por.clientWidth, h: por.clientHeight, img: img, moved: false };
        img.style.objectPosition = pd.cx + "% " + pd.cy + "%";
        try { prev.setPointerCapture(e.pointerId); } catch (err) {}
      });
      prev.addEventListener("pointermove", function (e) {
        if (!pd) return;
        var dx = e.clientX - pd.x, dy = e.clientY - pd.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) pd.moved = true;
        var nx = Math.max(0, Math.min(100, pd.cx - dx * 100 / pd.w)), ny = Math.max(0, Math.min(100, pd.cy - dy * 100 / pd.h));
        el.querySelector("[data-cropx]").value = Math.round(nx); el.querySelector("[data-crop]").value = Math.round(ny);
        pd.img.style.objectPosition = nx + "% " + ny + "%";
      });
      function endPd() { if (!pd) return; var mv = pd.moved; pd = null; if (mv) { prevDrag = true; setTimeout(function () { prevDrag = false; }, 400); encode(); } }
      prev.addEventListener("pointerup", endPd); prev.addEventListener("pointercancel", endPd);
      var clip = null; // extrait de la video, converti en images
      function encode() {
        if (!media) return;
        var cy = +el.querySelector("[data-crop]").value / 100, cx = +el.querySelector("[data-cropx]").value / 100, me = ++busy;
        if (media.kind === "video" && !clip) {
          save.disabled = true; info.textContent = "Lecture de l'extrait vidéo...";
          videoClip(media, +el.querySelector("[data-start]").value, +el.querySelector("[data-len]").value, 10).then(function (cl) {
            if (me !== busy) return;
            clip = cl; encode();
          }).catch(function () { if (me !== busy) return; save.disabled = false; info.textContent = "Impossible de lire cette vidéo dans le navigateur (essaie un MP4)."; });
          return;
        }
        if (media.kind === "anim" || media.kind === "video") {
          save.disabled = true; info.textContent = "Préparation du portrait animé...";
          encodeAnim(media.kind === "video" ? clip : media, cy, cx).then(function (url) {
            if (me !== busy) return;
            portrait = url; save.disabled = false; info.textContent = "Portrait animé prêt (" + Math.round(url.length * 0.75 / 1024) + " Ko)."; paint();
          }).catch(function (err) { if (me !== busy) return; save.disabled = false; info.textContent = err.message; });
          return;
        }
        var W = 300, H = 400, c = document.createElement("canvas"), bm = media.el; c.width = W; c.height = H;
        var z = Math.max(W / bm.width, H / bm.height), dw = bm.width * z, dh = bm.height * z;
        c.getContext("2d").drawImage(bm, (W - dw) * cx, (H - dh) * cy, dw, dh);
        var q = 0.82; do { portrait = c.toDataURL("image/jpeg", q); q -= 0.1; } while (portrait.length > 150000 && q > 0.3);
        info.textContent = ""; paint();
      }
      el.querySelector("[data-portrait]").onchange = function (e) {
        var file = e.target.files[0]; if (!file) return;
        e.target.value = ""; // permet de reprendre le meme fichier
        el.querySelector(".pf-tip").hidden = false;
        info.textContent = "Chargement...";
        window.RWGazette.tools.loadMedia(file).then(function (md) {
          if (media && media.kind === "video") { media.el.pause(); URL.revokeObjectURL(media.el.src); }
          media = md; clip = null; el.querySelector(".pf-crop").hidden = false;
          if (srcUrl) URL.revokeObjectURL(srcUrl);
          srcUrl = md.kind !== "video" ? URL.createObjectURL(file) : "";
          el.querySelector("[data-crop]").value = 25; el.querySelector("[data-cropx]").value = 50;
          var vid = md.kind === "video", st = el.querySelector("[data-start]");
          el.querySelector(".pf-clip").hidden = !vid;
          if (vid) { st.max = Math.max(0, Math.floor(((md.el.duration || md.dur) - 2) * 10) / 10); st.value = 0; el.querySelector("[data-startv]").textContent = "0"; }
          encode();
        }).catch(function (err) { info.textContent = err.message || "Image illisible."; });
      };
      var timer = 0;
      el.querySelector("[data-crop]").oninput = function () { clearTimeout(timer); timer = setTimeout(encode, media && media.kind !== "image" ? 350 : 0); };
      el.querySelector("[data-start]").oninput = function () {
        el.querySelector("[data-startv]").textContent = (+this.value).toFixed(1).replace(".", ",");
        clip = null; clearTimeout(timer); timer = setTimeout(encode, 500);
      };
      el.querySelector("[data-len]").onchange = function () { clip = null; encode(); };
      el.querySelector("[data-noportrait]").onclick = function () { portrait = ""; media = null; clip = null; busy++; el.querySelector(".pf-clip").hidden = true; save.disabled = false; info.textContent = ""; el.querySelector(".pf-crop").hidden = true; paint(); };
      var del = el.querySelector("[data-del]");
      if (del) del.onclick = function () {
        if (!confirm("Supprimer la carte de " + p.name + " ?")) return;
        call("rw_profs_delete", { p_name: ses.name, p_password: ses.secret, p_id: p.id }).then(function () { m.close(); load(); })
          .catch(function (e) { msg.className = "staff-msg err"; msg.textContent = e.message; });
      };
      f.onsubmit = function (e) {
        e.preventDefault();
        var o = val();
        if (!o.name) { msg.className = "staff-msg err"; msg.textContent = "Indique un nom."; return; }
        msg.className = "staff-msg"; msg.textContent = "Enregistrement...";
        call("rw_profs_save", { p_name: ses.name, p_password: ses.secret, p_id: p.id || null, p_subject: o.subject, p_pname: o.name,
          p_title: o.title, p_house: o.house, p_bio: o.bio, p_portrait: o.portrait, p_pos: o.pos })
          .then(function () { m.close(); load(); })
          .catch(function (err) { msg.className = "staff-msg err"; msg.textContent = err.message; });
      };
      paint();
      setTimeout(function () { el.querySelector('[data-f="name"]').focus(); }, 30);
    }
    load();
  }

  window.RWProfs = { page: page, strip: strip, fetch: fetchProfs };
})();
