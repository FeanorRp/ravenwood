// Ravenwood - parchemin plie de l'ecran de connexion : clic -> les deux volets se deplient et revelent le portail.
// Dessin a l'encre original (chateau, couloirs, empreintes), genere en SVG.
(function () {
  "use strict";
  function r1(n) { return Math.round(n * 10) / 10; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  // Couverture : chateau a l'encre (assets/chateau.webp, dessin fourni par le staff), devise manuscrite, tache, pas.
  function cover() {
    var s = '<svg viewBox="0 0 340 442" preserveAspectRatio="xMidYMid meet" aria-hidden="true">';
    s += '<text x="170" y="34" class="mm-hand mm-c mm-write">' + ink("Je jure solennellement", .6) + '</text><text x="170" y="56" class="mm-hand mm-hand-s mm-c mm-write">' + ink("que mes intentions sont mauvaises...", 1.75) + "</text>";
    s += '<image href="assets/chateau.webp" x="4" y="64" width="332" height="294" class="mm-castle"/>';
    var B = rng(3), blot = "";
    for (var q = 0; q < 9; q++) blot += '<circle cx="' + r1(60 + B() * 50) + '" cy="' + r1(388 + B() * 22) + '" r="' + r1(3 + B() * 8) + '"/>';
    for (var q2 = 0; q2 < 8; q2++) blot += '<circle cx="' + r1(40 + B() * 100) + '" cy="' + r1(376 + B() * 44) + '" r="' + r1(.8 + B() * 2) + '"/>';
    s += '<defs><filter id="mmBlot" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4"/>' +
      '<feDisplacementMap in="SourceGraphic" scale="9"/><feGaussianBlur stdDeviation=".5"/></filter></defs>';
    s += '<g fill="#7a2c14" opacity=".55" filter="url(#mmBlot)" style="mix-blend-mode:multiply">' + blot + "</g>";
    s += '<path d="M120 372 H220" class="mm-thin"/><text x="170" y="388" class="mm-caps">LES ARCHIVES</text><text x="170" y="402" class="mm-hand mm-c" style="font-size:12px">de Ravenwood</text>';
    s += '<text x="300" y="424" class="mm-hand mm-hand-s mm-hint" text-anchor="end">Touche le parchemin</text>';
    s += steps(178, 436, 4, 90);
    return s + "</svg>";
  }
  function ink(t, d) { // texte ecrit lettre a lettre (delai de depart d, en secondes)
    var o = "";
    for (var j = 0; j < t.length; j++) o += '<tspan class="mm-ch" style="animation-delay:' + (d + j * .05).toFixed(2) + 's">' + t.charAt(j) + "</tspan>";
    return o;
  }
  // personnages qui marchent : un nom suit ses empreintes (noms inventes, tires au hasard a chaque scene)
  var WHO = {
    eleve: ["Iris Morel", "Théo Lambert", "Mira Vosk", "Elio Brandt", "Nora Fenwick", "Alden Croft", "Lise Ombreval", "Côme Arden"],
    prefet: ["Préfète Ashby", "Préfet Delorme", "Préfète Quill"],
    prof: ["Prof. Hargreave", "Prof. Sélène Mott", "Prof. Varrow", "Prof. Aubépine"],
    feanor: ["by Feanor"] // signature, toujours la meme
  };
  // empreintes de pas qui avancent (vers le haut)
  function steps(x, y, n, rot, who) {
    var s = '<g transform="rotate(' + rot + " " + x + " " + y + ')">';
    for (var i = 0; i < n; i++) {
      var px = x + (i % 2 ? 6 : 0), py = y - i * 13;
      s += '<g class="mm-step" style="animation-delay:' + r1(i * 0.45) + 's"><ellipse cx="' + px + '" cy="' + py + '" rx="2.3" ry="4" style="fill:var(--encre)"/><ellipse cx="' + px + '" cy="' + (py + 6) + '" rx="1.7" ry="1.9" style="fill:var(--encre)"/></g>';
    }
    if (who && WHO[who]) {
      var nm = WHO[who][Math.floor(Math.random() * WHO[who].length)], ty = y + 2, lx = x + (who === "feanor" ? 19 : 14);
      s += '<g class="mm-walk" style="--d:' + (-(n - 1) * 13) + 'px"><text x="' + lx + '" y="' + ty + '" class="mm-lab mm-who"' + (who === "feanor" ? ' style="font-size:11px"' : "") + ' transform="rotate(' + (-rot) + " " + lx + " " + ty + ')">' + nm + "</text></g>";
    }
    return s + "</g>";
  }
  // interieur des volets : plan a l'encre (murs a double trait, tours rondes, couloirs courbes, escaliers)
  function dl(d, w) { // mur a double trait : trait d'encre epais, evide par un trait parchemin
    w = w || 6;
    return '<path d="' + d + '" fill="none" style="stroke:var(--encre)" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#c1a676" stroke-width="' + (w - 2.2) + '" stroke-linecap="round" stroke-linejoin="round" class="mm-dlin"/>';
  }
  // etiquette manuscrite : chaque lettre est un tspan qui s'ecrit a son tour (delai croissant d'une etiquette a l'autre)
  var LBL = 0;
  var GO = {"Cachots": "d/potions", "CACHOTS": "d/potions", "Salle des potions": "d/potions", "Potions": "d/potions", "Serres": "d/botanique", "Tour d'astronomie": "d/divination", "TOUR D'ASTRONOMIE": "d/divination", "Salle des cartes célestes": "d/divination", "Bibliothèque": "archives", "BIBLIOTHÈQUE": "archives", "Salle de lecture": "archives", "Réserve": "archives", "Salle des archives": "archives", "Grande Salle": "professeurs", "GRANDE SALLE": "professeurs", "Table des professeurs": "professeurs", "Tableau d'affichage": "reglement", "Volière": "gazette", "VOLIÈRE": "gazette", "Courrier": "gazette", "Salle commune": "revisions", "SALLE COMMUNE": "revisions", "Dortoir": "revisions", "MÉTAMORPHOSE": "d/metamorphose", "Salle de métamorphose": "d/metamorphose", "SORTILÈGES": "d/sortilege", "Salle des sortilèges": "d/sortilege", "DÉFENSE": "d/defense-contre-les-forces-du-mal", "Salle de défense": "d/defense-contre-les-forces-du-mal", "HISTOIRE": "d/histoire-de-la-magie", "Salle d'histoire": "d/histoire-de-la-magie", "PARC": "d/etude-des-creatures-magiques", "Enclos des créatures": "d/etude-des-creatures-magiques", "Lisière de la forêt": "d/etude-des-creatures-magiques"}; // lieu -> page des archives
  function lab(x, y, t, size, rot, caps) {
    var base = .9 + Math.min(LBL++ * .12, 1.6), inner = "";
    for (var j = 0; j < t.length; j++) inner += '<tspan class="mm-ch" style="animation-delay:' + (base + j * .04).toFixed(2) + 's">' + t.charAt(j) + "</tspan>";
    return '<text x="' + x + '" y="' + y + '" class="mm-lab' + (caps ? " mm-labc" : "") + (GO[t] ? ' mm-go" data-go="' + GO[t] : "") + '"' + (size ? ' style="font-size:' + size + 'px"' : "") +
      (rot ? ' transform="rotate(' + rot + " " + x + " " + y + ')"' : "") + ">" + inner + "</text>";
  }
  function flourish(x, y, w) {
    return '<path d="M' + (x - w) + " " + y + " q" + (w / 4) + " -4 " + (w / 2) + " 0 t" + (w / 2) + " 0 M" + x + " " + y + " q" + (w / 4) + " 4 " + (w / 2) + " 0 t" + (w / 2) + ' 0" class="mm-thin"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="1.3" style="fill:var(--encre)"/>';
  }
  function spiral(cx, cy, r) {
    var d = "", n = 60;
    for (var i = 0; i <= n; i++) { var a = i / n * Math.PI * 5, rr = r * i / n; d += (i ? " L" : "M") + r1(cx + Math.cos(a) * rr) + " " + r1(cy + Math.sin(a) * rr); }
    return '<path d="' + d + '" class="mm-thin"/>';
  }
  function stairs(x, y, w, h, n, rot) {
    var s = '<g transform="rotate(' + (rot || 0) + " " + (x + w / 2) + " " + (y + h / 2) + ')">' + dl("M" + x + " " + y + " V" + (y + h) + " M" + (x + w) + " " + y + " V" + (y + h), 4);
    for (var i = 1; i < n; i++) s += '<path d="M' + x + " " + r1(y + h * i / n) + " H" + (x + w) + '" class="mm-thin"/>';
    return s + "</g>";
  }
  function poly(cx, cy, r, k, rot) {
    var p = [];
    for (var i = 0; i < k; i++) { var a = (rot || 0) + i * Math.PI * 2 / k; p.push(r1(cx + Math.cos(a) * r) + " " + r1(cy + Math.sin(a) * r)); }
    return "M" + p.join(" L") + " Z";
  }
  function compass(x, y, r) {
    return '<g class="mm-thin"><circle cx="' + x + '" cy="' + y + '" r="' + r + '"/><circle cx="' + x + '" cy="' + y + '" r="' + (r * .72) + '" stroke-dasharray="1 2"/>' +
      '<path d="M' + x + " " + (y - r - 4) + " L" + (x + 3) + " " + y + " L" + x + " " + (y + r + 4) + " L" + (x - 3) + " " + y + ' Z" style="fill:var(--encre)"/>' +
      '<path d="M' + (x - r - 4) + " " + y + " L" + x + " " + (y + 3) + " L" + (x + r + 4) + " " + y + " L" + x + " " + (y - 3) + ' Z"/></g>' +
      '<text x="' + x + '" y="' + (y - r - 6) + '" class="mm-lab" style="font-size:7px">N</text>';
  }
  // scenes des volets : chaque lieu est un plan complet (170 x 442) ; la boucle les fait defiler
  var SC = ["ouest", "salle", "metamorphose", "astro", "sortileges", "commune", "est", "defense", "cachots", "infirmerie", "histoire", "biblio", "creatures", "voliere"];
  function scene(name) {
    LBL = 0;
    var s = SCENES[name](), R = rng(11 + SC.indexOf(name) * 12);
    for (var q = 0; q < 10; q++) s += '<path d="M' + r1(R() * 160 + 5) + " " + r1(R() * 430 + 6) + ' l3 -1" class="mm-hatch"/>';
    return s;
  }
  function inside(name, pre) {
    return '<svg viewBox="0 0 170 442" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g class="mm-sc' + (pre ? " pre" : "") + '" data-sc="' + name + '">' + scene(name) + "</g></svg>";
  }
  var SCENES = {};
  SCENES.salle = function () {
    var s = lab(85, 22, "GRANDE SALLE", 8, 0, true) + flourish(85, 29, 26), R = rng(41);
    s += dl("M70 300 H22 V52 H148 V300 H100");
    // estrade et table des professeurs
    s += '<path d="M30 90 H140" class="mm-thin"/><path d="M44 72 H126" class="mm-thin" style="stroke-width:1.8"/>';
    for (var c = 0; c < 8; c++) s += '<circle cx="' + (50 + c * 10) + '" cy="66" r="1.5" style="fill:var(--encre)"/>';
    s += lab(85, 84, "Table des professeurs", 6.5);
    // quatre longues tables et leurs bancs
    for (var t = 0; t < 4; t++) {
      var x = 46 + t * 26;
      s += '<path d="M' + x + ' 104 V268" class="mm-thin" style="stroke-width:1.8"/><path d="M' + (x - 5) + " 106 V266 M" + (x + 5) + ' 106 V266" class="mm-hatch" stroke-dasharray="3 2"/>';
    }
    // bougies flottantes
    for (var k = 0; k < 16; k++) {
      var cx = r1(28 + R() * 114), cy = r1(100 + R() * 172);
      s += '<path d="M' + cx + " " + cy + ' v-4" class="mm-thin"/><ellipse cx="' + cx + '" cy="' + r1(cy - 5.6) + '" rx=".9" ry="1.5" style="fill:var(--encre)"/>';
    }
    s += lab(85, 291, "Grande Salle", 9.5) + lab(13, 176, "plafond enchanté", 6.5, -90);
    s += '<path d="M70 300 q2 10 12 12 M100 300 q-2 10 -12 12" class="mm-thin"/>';
    // hall d'entree, grand escalier, grandes portes
    s += dl("M70 300 V318 H22 V398 H60 M110 398 H148 V318 H100 V300");
    s += stairs(116, 328, 20, 50, 9, 0) + lab(108, 353, "grand escalier", 6.5, -90) + lab(72, 364, "Hall d'entrée", 8.5);
    s += '<path d="M60 398 q2 10 12 12 M110 398 q-2 10 -12 12" class="mm-thin"/>' + lab(85, 428, "Grandes portes", 7);
    s += steps(34, 390, 4, 0, "eleve");
    return s;
  };
  SCENES.astro = function () {
    var s = lab(85, 22, "TOUR D'ASTRONOMIE", 7.5, 0, true) + flourish(85, 29, 30), R = rng(57);
    // plate-forme crenelee et carte du ciel
    s += dl(poly(85, 108, 56, 48));
    for (var k = 0; k < 28; k++) { var a = k * Math.PI * 2 / 28; s += '<path d="M' + r1(85 + Math.cos(a) * 59) + " " + r1(108 + Math.sin(a) * 59) + " L" + r1(85 + Math.cos(a) * 64) + " " + r1(108 + Math.sin(a) * 64) + '" class="mm-thin" style="stroke-width:2.2"/>'; }
    s += '<circle cx="85" cy="108" r="40" class="mm-thin" stroke-dasharray="1.5 2.5"/>';
    for (var st = 0; st < 18; st++) { var ra = R() * Math.PI * 2, rr = 6 + R() * 30; s += '<circle cx="' + r1(85 + Math.cos(ra) * rr) + '" cy="' + r1(108 + Math.sin(ra) * rr) + '" r=".8" style="fill:var(--encre)"/>'; }
    var pts = [[62, 92], [74, 80], [90, 86], [104, 76], [112, 92], [100, 104]];
    s += '<path d="M' + pts.map(function (p) { return p[0] + " " + p[1]; }).join(" L") + '" class="mm-thin"/>';
    pts.forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.5" style="fill:var(--encre)"/>'; });
    s += '<path d="M70 134 L102 114" class="mm-thin" style="stroke-width:3.2"/><path d="M84 125 L78 142 M84 125 L90 142 M84 125 L86 144" class="mm-thin"/>';
    s += lab(128, 186, "Plate-forme", 8);
    // escalier en colimacon
    s += dl("M85 164 V206") + dl(poly(85, 234, 28, 40)) + spiral(85, 234, 20) + lab(134, 238, "escalier en colimaçon", 7, -90);
    // salle des cartes celestes (sphere armillaire)
    s += dl("M85 262 V294") + dl(poly(85, 332, 42, 8, Math.PI / 8));
    s += '<circle cx="85" cy="332" r="16" class="mm-thin"/><ellipse cx="85" cy="332" rx="16" ry="6" class="mm-thin" transform="rotate(30 85 332)"/>' +
      '<ellipse cx="85" cy="332" rx="16" ry="6" class="mm-thin" transform="rotate(-30 85 332)"/><circle cx="85" cy="332" r="2" style="fill:var(--encre)"/>';
    s += lab(85, 388, "Salle des cartes célestes", 7.5);
    // remparts
    var d = "M10 414"; for (var m = 0; m < 14; m++) d += " h5 v-5 h5 v5";
    s += dl(d, 4) + lab(85, 434, "Remparts", 7.5);
    s += compass(28, 292, 8) + steps(146, 352, 5, 0, "prefet");
    return s;
  };
  SCENES.cachots = function () {
    var s = lab(85, 22, "CACHOTS", 8, 0, true) + flourish(85, 29, 22);
    s += stairs(76, 40, 18, 40, 8, 0) + lab(124, 62, "vers le hall", 6.5);
    s += dl("M85 80 C85 110 62 118 62 150 C62 190 112 196 112 238 C112 280 72 288 72 330 V356");
    // cellules a barreaux
    s += dl("M12 92 H46 V188 H12 Z M12 124 H46 M12 156 H46");
    for (var c = 0; c < 3; c++) for (var b = 0; b < 4; b++) s += '<path d="M' + (19 + b * 6) + " " + (99 + c * 32) + ' v10" class="mm-hatch" style="stroke-width:1"/>';
    s += lab(29, 202, "Cellules", 7.5);
    // salle des potions et chaudrons
    s += dl("M100 92 H156 V178 H100 Z");
    [[116, 116], [140, 116], [116, 154], [140, 154]].forEach(function (p) {
      s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" class="mm-thin"/><circle cx="' + (p[0] - 2) + '" cy="' + (p[1] - 10) + '" r="1.2" class="mm-thin"/><circle cx="' + (p[0] + 2) + '" cy="' + (p[1] - 13) + '" r=".8" class="mm-thin"/>';
    });
    s += lab(128, 194, "Salle des potions", 7);
    // reserve d'ingredients
    s += dl("M12 230 H56 V292 H12 Z");
    for (var y = 240; y <= 284; y += 9) s += '<path d="M17 ' + y + ' H51" class="mm-hatch" stroke-dasharray="2 1.5"/>';
    s += lab(34, 305, "Réserve", 7.5) + lab(34, 314, "d'ingrédients", 6.5);
    // salle sous le lac
    s += dl("M24 362 C50 352 120 352 146 366 C158 392 150 410 128 416 C96 424 60 424 38 414 C20 404 16 382 24 362 Z");
    for (var w = 0; w < 3; w++) s += '<path d="M' + (46 + w * 30) + ' 404 q4 -3 8 0 t8 0 t8 0" class="mm-hatch"/>';
    s += lab(85, 386, "Salle sous le lac", 8);
    s += steps(66, 160, 5, 180, "prof") + compass(150, 300, 8);
    return s;
  };
  SCENES.biblio = function () {
    var s = lab(85, 22, "BIBLIOTHÈQUE", 8, 0, true) + flourish(85, 29, 28);
    s += dl("M70 300 H16 V48 H154 V300 H100");
    // rayonnages
    for (var y = 68; y <= 224; y += 26) {
      s += '<path d="M24 ' + y + " H66 M104 " + y + ' H146" class="mm-thin" style="stroke-width:3.4"/>' +
        '<path d="M24 ' + (y + 5) + " H66 M104 " + (y + 5) + ' H146" class="mm-hatch" stroke-dasharray="1.2 1.6"/>';
    }
    s += lab(85, 246, "Bibliothèque", 9.5);
    // tables de lecture
    s += '<path d="M28 258 h36 v10 h-36 Z M106 258 h36 v10 h-36 Z" class="mm-thin"/>';
    [34, 46, 58, 112, 124, 136].forEach(function (x) { s += '<circle cx="' + x + '" cy="253" r="1.6" class="mm-thin"/><circle cx="' + x + '" cy="273" r="1.6" class="mm-thin"/>'; });
    s += lab(85, 290, "Salle de lecture", 7);
    // reserve interdite
    s += dl("M70 300 V318 H16 V412 H154 V318 H100 V300") + '<path d="M70 318 H100" class="mm-thin" stroke-dasharray="2 2"/>';
    s += '<path d="M24 334 H66 M104 334 H146 M24 396 H66 M104 396 H146" class="mm-thin" style="stroke-width:3.4"/>';
    s += '<path d="M120 352 h16 v12 h-16 Z M120 352 l16 12 M136 352 l-16 12" class="mm-thin"/>';
    s += lab(85, 376, "Réserve", 9) + lab(85, 386, "accès interdit", 6.5);
    s += steps(52, 386, 3, 0, "eleve");
    return s;
  };
  SCENES.commune = function () {
    var s = lab(85, 22, "SALLE COMMUNE", 8, 0, true) + flourish(85, 29, 28);
    // tableau qui garde l'entree
    s += '<path d="M70 42 h30 v24 h-30 Z M74 46 h22 v16 h-22 Z" class="mm-thin"/><ellipse cx="85" cy="53" rx="4" ry="5" class="mm-thin"/>' + lab(132, 56, "entrée secrète", 6.5);
    s += dl("M85 66 V100");
    // salle ronde : cheminee, fauteuils, tapis
    s += dl(poly(85, 160, 62, 48));
    s += '<path d="M30 138 h12 v44 h-12" class="mm-thin" style="stroke-width:2"/><path d="M35 168 q4 -7 1 -12 q6 5 3 12 M37 150 q3 -5 1 -9 q4 4 2 9" class="mm-thin"/>' + lab(52, 160, "cheminée", 6, -90);
    s += '<circle cx="96" cy="160" r="24" class="mm-thin" stroke-dasharray="2 2"/><circle cx="96" cy="160" r="6" class="mm-thin"/>';
    [[78, 146], [112, 146], [78, 170], [112, 170], [96, 136]].forEach(function (p) { s += '<path d="M' + (p[0] - 5) + " " + (p[1] - 3) + " v7 h10 v-7 M" + (p[0] - 5) + " " + p[1] + ' h10" class="mm-thin"/>'; });
    s += lab(85, 205, "Salle commune", 9);
    // escaliers vers les dortoirs
    s += stairs(52, 216, 16, 32, 6, 0) + stairs(102, 216, 16, 32, 6, 0);
    s += dl("M18 248 H80 V330 H18 Z M90 248 H152 V330 H90 Z");
    [24, 40, 56, 96, 112, 128].forEach(function (x) {
      for (var r = 0; r < 2; r++) { var y = 262 + r * 34; s += '<path d="M' + x + " " + y + " h12 v20 h-12 Z M" + x + " " + (y + 5) + ' h12" class="mm-thin"/>'; }
    });
    s += lab(49, 344, "Dortoir", 7.5) + lab(121, 344, "Dortoir", 7.5);
    // tableau d'affichage
    s += '<path d="M58 366 h54 v30 h-54 Z" class="mm-thin" style="stroke-width:1.6"/><path d="M63 372 h14 v10 h-14 Z M82 371 h12 v14 h-12 Z M98 374 h10 v9 h-10 Z M68 386 h20 v6 h-20 Z" class="mm-hatch"/>';
    s += lab(85, 410, "Tableau d'affichage", 7) + compass(146, 424, 7);
    s += steps(128, 192, 4, -20, "eleve");
    return s;
  };
  SCENES.infirmerie = function () {
    var s = lab(85, 22, "INFIRMERIE", 8, 0, true) + flourish(85, 29, 26);
    // longue salle aux lits alignes
    s += dl("M70 46 H18 V300 H152 V46 H100") + '<path d="M70 46 q2 10 12 12 M100 46 q-2 10 -12 12" class="mm-thin"/>';
    for (var y = 66; y <= 272; y += 30) {
      s += '<path d="M26 ' + y + " h22 v11 h-22 Z M30 " + y + " v11 M122 " + y + " h22 v11 h-22 Z M140 " + y + ' v11" class="mm-thin"/>';
      if ((y - 66) % 60 === 30) s += '<path d="M54 ' + (y - 4) + " l4 4 l-4 4 l4 4 l-4 4 M116 " + (y - 4) + ' l-4 4 l4 4 l-4 4 l4 4" class="mm-thin"/>';
    }
    s += lab(85, 160, "Infirmerie", 9.5);
    // chariot de soins
    s += '<path d="M76 196 h18 v10 h-18 Z" class="mm-thin"/><circle cx="80" cy="194" r="1.6" class="mm-thin"/><circle cx="86" cy="193" r="1.2" class="mm-thin"/><circle cx="91" cy="194" r="1.6" class="mm-thin"/>';
    s += steps(80, 290, 5, 0, "eleve");
    // bureau et reserve de potions
    s += dl("M57 300 V316") + dl("M18 316 H96 V392 H18 Z") + dl("M129 300 V316") + dl("M106 316 H152 V392 H106 Z");
    s += '<path d="M28 334 h36" class="mm-thin" style="stroke-width:3"/><circle cx="46" cy="346" r="3" class="mm-thin"/><path d="M28 372 h58 M28 380 h58" class="mm-hatch" stroke-dasharray="2 1.5"/>';
    for (var b = 0; b < 12; b++) s += '<circle cx="' + (115 + (b % 4) * 10) + '" cy="' + (332 + Math.floor(b / 4) * 18) + '" r="2.6" class="mm-thin"/><path d="M' + (115 + (b % 4) * 10) + " " + (329.4 + Math.floor(b / 4) * 18) + ' v-3" class="mm-thin"/>';
    s += lab(57, 404, "Bureau", 7.5) + lab(57, 413, "de l'infirmière", 6.5) + lab(129, 404, "Potions", 7.5) + lab(129, 413, "de soin", 6.5);
    return s;
  };
  // salles de classe : rangees de pupitres (n rangees de 2 x k places)
  function desks(x, y, rows, k, gap) {
    var s = "";
    for (var r = 0; r < rows; r++) for (var c = 0; c < 2; c++) {
      var dx = x + c * (k * 11 + 14), dy = y + r * gap;
      s += '<path d="M' + dx + " " + dy + " h" + (k * 11) + " v6 h-" + (k * 11) + ' Z" class="mm-thin"/>';
      for (var i = 0; i < k; i++) s += '<circle cx="' + (dx + 5.5 + i * 11) + '" cy="' + (dy + 10) + '" r="1.6" class="mm-thin"/>';
    }
    return s;
  }
  SCENES.metamorphose = function () {
    var s = lab(85, 22, "MÉTAMORPHOSE", 8, 0, true) + flourish(85, 29, 26);
    s += dl("M70 46 H18 V262 H152 V46 H100") + '<path d="M70 46 q2 10 12 12 M100 46 q-2 10 -12 12" class="mm-thin"/>';
    // bureau du professeur, chat tigre sur le bureau, tableau
    s += '<path d="M40 232 H130" class="mm-thin" style="stroke-width:2"/><path d="M58 214 h54 v10 h-54 Z" class="mm-thin"/>';
    s += '<ellipse cx="100" cy="210" rx="5" ry="3" style="fill:var(--encre)"/><path d="M104 208 l2 -3 l1 3 M96 208 l-2 -3 l-1 3 M95 211 q-6 2 -8 -3" class="mm-thin"/>';
    s += desks(26, 80, 5, 4, 24) + lab(85, 246, "Salle de métamorphose", 7.5);
    // cages : la souris devient tasse
    s += dl("M18 290 H152 V396 H18 Z");
    [[40, 330], [85, 330], [130, 330]].forEach(function (p, i) {
      s += '<path d="M' + (p[0] - 12) + " " + (p[1] - 16) + " h24 v28 h-24 Z" + '" class="mm-thin"/>';
      for (var b = 1; b < 4; b++) s += '<path d="M' + (p[0] - 12 + b * 6) + " " + (p[1] - 16) + ' v28" class="mm-hatch"/>';
      s += i === 0 ? '<ellipse cx="' + p[0] + '" cy="' + (p[1] + 6) + '" rx="4" ry="2.4" style="fill:var(--encre)"/><path d="M' + (p[0] + 4) + " " + (p[1] + 6) + ' q5 1 6 -3" class="mm-thin"/>' :
        i === 1 ? spiral(p[0], p[1] + 2, 7) : '<path d="M' + (p[0] - 5) + " " + (p[1]) + " h10 v8 q0 3 -3 3 h-4 q-3 0 -3 -3 Z M" + (p[0] + 5) + " " + (p[1] + 2) + ' q4 0 4 3 q0 3 -4 3" class="mm-thin"/>';
    });
    s += '<path d="M54 330 h12 l-3 -2 M101 330 h12 l-3 -2" class="mm-thin"/>' + lab(85, 372, "souris, tourbillon, tasse", 6.5) + lab(85, 410, "Ménagerie", 7.5);
    s += steps(36, 280, 4, 0, "eleve") + compass(140, 424, 7);
    return s;
  };
  SCENES.sortileges = function () {
    var s = lab(85, 22, "SORTILÈGES", 8, 0, true) + flourish(85, 29, 24), R = rng(73);
    // salle en gradins : arcs concentriques autour de l'estrade
    s += dl("M18 46 H152 V300 H100 M70 300 H18 Z".replace(" Z", " V46"));
    s += '<path d="M60 76 h50 v14 h-50 Z" class="mm-thin"/><path d="M78 70 h14" class="mm-thin" style="stroke-width:3"/>';
    for (var g = 0; g < 5; g++) s += '<path d="M' + (28 - g * 0) + " " + (118 + g * 30) + " Q85 " + (150 + g * 30) + " " + 142 + " " + (118 + g * 30) + '" class="mm-thin"' + (g % 2 ? ' stroke-dasharray="4 2"' : "") + "/>";
    // plumes qui flottent (Wingardium)
    for (var k = 0; k < 7; k++) { var x = r1(36 + R() * 98), y = r1(110 + R() * 150); s += '<g class="mm-float" style="animation-delay:' + r1(k * .4) + 's"><path d="M' + x + " " + y + " q4 -6 10 -8 q-2 6 -10 8 l9 -7" + '" class="mm-thin"/></g>'; }
    s += lab(85, 286, "Salle des sortilèges", 8);
    s += '<path d="M70 300 q2 10 12 12 M100 300 q-2 10 -12 12" class="mm-thin"/>';
    // couloir des charmes et piles de livres
    s += dl("M70 312 V336 M100 312 V336");
    for (var b = 0; b < 4; b++) s += '<path d="M' + (24 + b * 8) + " " + (360 - b * 3) + " h7 v" + (30 + b * 3) + ' h-7 Z" class="mm-thin"/><path d="M' + (124 + b * 8) + " " + (352 + b * 4) + " h7 v" + (38 - b * 4) + ' h-7 Z" class="mm-thin"/>';
    s += lab(85, 356, "Couloir des charmes", 7) + steps(80, 424, 5, 0, "prof");
    return s;
  };
  SCENES.defense = function () {
    var s = lab(85, 22, "DÉFENSE", 8, 0, true) + flourish(85, 29, 22);
    s += dl("M70 46 H18 V250 H152 V46 H100") + '<path d="M70 46 q2 10 12 12 M100 46 q-2 10 -12 12" class="mm-thin"/>';
    // squelette de dragon suspendu
    s += '<path d="M40 74 q45 -12 90 0 M50 72 v10 M62 70 v12 M74 69 v13 M86 68 v13 M98 69 v13 M110 70 v12 M122 72 v10 M130 74 q12 -2 16 6 l-6 -2" class="mm-thin"/>';
    s += desks(26, 104, 4, 4, 26) + lab(85, 222, "Salle de défense", 8.5);
    // armoire tremblante (epouvantard) et mannequins d'entrainement
    s += dl("M18 270 H152 V392 H18 Z");
    s += '<g class="mm-shake"><path d="M30 290 h24 v40 h-24 Z M42 290 v40" class="mm-thin"/></g><circle cx="39" cy="312" r=".9" style="fill:var(--encre)"/><circle cx="45" cy="312" r=".9" style="fill:var(--encre)"/>';
    s += lab(42, 346, "Armoire", 7) + lab(42, 355, "à épouvantard", 6.5);
    [[100, 300], [130, 300], [115, 340]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" class="mm-thin"/><path d="M' + p[0] + " " + (p[1] + 4) + " v16 M" + (p[0] - 8) + " " + (p[1] + 9) + " h16 M" + (p[0] - 5) + " " + (p[1] + 26) + " l5 -6 l5 6" + '" class="mm-thin"/>'; });
    s += lab(115, 380, "Duel", 7.5) + steps(60, 424, 4, 0, "prefet");
    return s;
  };
  SCENES.histoire = function () {
    var s = lab(85, 22, "HISTOIRE", 8, 0, true) + flourish(85, 29, 22), R = rng(89);
    s += dl("M70 46 H18 V270 H152 V46 H100") + '<path d="M70 46 q2 10 12 12 M100 46 q-2 10 -12 12" class="mm-thin"/>';
    // le professeur fantome traverse le tableau
    s += '<path d="M36 64 H134" class="mm-thin" style="stroke-width:3"/><g class="mm-float"><path d="M78 96 q7 -22 14 0 q0 8 -3 10 l-2 -3 l-2 3 l-2 -3 l-2 3 q-3 -2 -3 -10 Z" class="mm-thin" stroke-dasharray="2 1.5"/></g>';
    s += desks(26, 118, 4, 4, 30) + lab(85, 254, "Salle d'histoire", 8.5);
    // frise des grandes dates et cartes anciennes
    s += dl("M18 294 H152 V400 H18 Z") + '<path d="M28 314 H142" class="mm-thin" style="stroke-width:1.8"/>';
    for (var t = 0; t < 7; t++) { var x = 32 + t * 18; s += '<path d="M' + x + ' 309 v10" class="mm-thin"/>' + '<text x="' + x + '" y="330" class="mm-lab" style="font-size:5px">' + (1289 + t * 113) + "</text>"; }
    s += '<path d="M34 344 h40 v34 h-40 Z M96 344 h40 v34 h-40 Z" class="mm-thin"/>';
    for (var k = 0; k < 8; k++) s += '<path d="M' + r1(38 + R() * 30) + " " + r1(350 + R() * 22) + ' l4 1" class="mm-hatch"/><path d="M' + r1(100 + R() * 30) + " " + r1(350 + R() * 22) + ' l3 -2" class="mm-hatch"/>';
    s += lab(85, 416, "Frise des siècles", 7.5) + steps(30, 288, 3, 0, "eleve");
    return s;
  };
  SCENES.creatures = function () {
    var s = lab(85, 22, "PARC", 8, 0, true) + flourish(85, 29, 18), R = rng(97);
    // lisiere de la foret : arbres
    for (var k = 0; k < 22; k++) { var x = r1(12 + R() * 146), y = r1(44 + R() * 70); s += '<circle cx="' + x + '" cy="' + y + '" r="' + r1(5 + R() * 4) + '" class="mm-thin"/><path d="M' + x + " " + y + ' v3" class="mm-hatch"/>'; }
    s += lab(85, 128, "Lisière de la forêt", 7.5);
    // cabane du garde-chasse et potager de citrouilles
    s += dl("M22 160 H66 V200 H22 Z") + '<path d="M18 160 L44 142 L70 160" class="mm-thin"/><path d="M60 146 v-8 h4 v11" class="mm-thin"/>';
    for (var c = 0; c < 6; c++) s += '<circle cx="' + (24 + (c % 3) * 12) + '" cy="' + (218 + Math.floor(c / 3) * 11) + '" r="4" class="mm-thin"/>';
    s += lab(44, 250, "Cabane", 7);
    // enclos et creature ailee
    s += '<path d="M92 160 h60 v70 h-60 Z" class="mm-thin" stroke-dasharray="4 2"/>';
    s += '<ellipse cx="122" cy="200" rx="12" ry="6" style="fill:var(--encre)"/><path d="M114 196 q-10 -18 6 -10 M128 196 q10 -18 -6 -10 M134 198 l8 -4 l-2 5 M110 202 l-6 6" class="mm-thin"/>';
    s += lab(122, 246, "Enclos des créatures", 7);
    // lac, sentier vers le chateau
    s += '<path d="M18 300 q30 -16 66 -4 q40 12 70 -6 v60 q-36 16 -70 4 q-34 -12 -66 6 Z" class="mm-thin"/>';
    for (var w = 0; w < 8; w++) s += '<path d="M' + r1(30 + R() * 110) + " " + r1(312 + R() * 36) + ' q3 -2 6 0" class="mm-hatch"/>';
    s += lab(85, 330, "Lac", 8.5) + dl("M85 236 C85 262 140 270 150 290", 4) + dl("M85 370 V432", 4);
    s += steps(78, 424, 4, 0, "prof") + compass(30, 410, 7);
    return s;
  };
  SCENES.voliere = function () {
    var s = lab(85, 22, "VOLIÈRE", 8, 0, true) + flourish(85, 29, 22);
    // tour ronde, perchoirs en cercle, hiboux
    s += dl(poly(85, 128, 62, 48));
    s += '<circle cx="85" cy="128" r="48" class="mm-thin" stroke-dasharray="1.5 2.5"/><circle cx="85" cy="128" r="28" class="mm-thin" stroke-dasharray="1.5 2.5"/>';
    for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6; s += '<path d="M' + r1(85 + Math.cos(a) * 32) + " " + r1(128 + Math.sin(a) * 32) + " L" + r1(85 + Math.cos(a) * 57) + " " + r1(128 + Math.sin(a) * 57) + '" class="mm-thin"/>'; }
    for (var o = 0; o < 10; o++) {
      var b = o * Math.PI / 5 + .3, ox = r1(85 + Math.cos(b) * 44), oy = r1(128 + Math.sin(b) * 44);
      s += '<ellipse cx="' + ox + '" cy="' + oy + '" rx="2.6" ry="3.6" style="fill:var(--encre)"/><circle cx="' + r1(ox - 1) + '" cy="' + r1(oy - 1.5) + '" r=".6" style="fill:var(--creme)"/><circle cx="' + r1(ox + 1) + '" cy="' + r1(oy - 1.5) + '" r=".6" style="fill:var(--creme)"/>';
    }
    for (var h = 0; h < 7; h++) s += '<path d="M' + (76 + h * 3) + " " + (122 + (h % 3) * 4) + ' l6 -2" class="mm-hatch"/>';
    s += lab(138, 206, "Volière", 9.5);
    // escalier de pierre et allee vers le chateau
    s += stairs(77, 192, 16, 60, 10, 0) + dl("M85 252 C85 290 120 300 120 330 C120 362 70 362 62 392 V430");
    // salle du courrier
    s += dl("M12 286 H70 V350 H12 Z");
    for (var e = 0; e < 6; e++) { var ex = 20 + (e % 3) * 16, ey = 298 + Math.floor(e / 3) * 22; s += '<path d="M' + ex + " " + ey + " h12 v8 h-12 Z M" + ex + " " + ey + " l6 5 l6 -5" + '" class="mm-thin"/>'; }
    s += lab(41, 364, "Courrier", 7.5);
    // plumes
    [[130, 268], [30, 230], [142, 400]].forEach(function (p) { s += '<path d="M' + p[0] + " " + p[1] + " q4 -6 10 -8 q-2 6 -10 8 l9 -7" + '" class="mm-thin"/>'; });
    s += steps(124, 346, 4, 10, "eleve") + lab(100, 428, "vers le château", 6.5) + compass(30, 420, 7);
    return s;
  };
  SCENES.ouest = function () {
    var s = "";
    {
      s += lab(85, 22, "AILE OUEST", 8, 0, true) + flourish(85, 29, 26);
      // tour d'astronomie
      s += dl("M" + poly(42, 78, 27, 40).slice(1)) + '<circle cx="42" cy="78" r="21" class="mm-thin" stroke-dasharray="1.5 2.5"/>' + spiral(42, 78, 15) + lab(112, 56, "Tour d'astronomie", 8.5);
      // couloir courbe vers la grande salle
      s += dl("M69 78 C100 78 128 74 132 104 C135 124 120 140 112 152");
      s += dl("M42 105 C40 140 30 150 30 180 V236");
      // grande salle octogonale, tables
      s += dl(poly(102, 196, 40, 8, Math.PI / 8));
      for (var i = 0; i < 4; i++) s += '<path d="M' + (84 + i * 12) + " 172 V220" + '" class="mm-thin"/>';
      s += '<path d="M80 168 H124" class="mm-thin" stroke-width="1.4"/>' + lab(102, 250, "Grande Salle", 9.5);
      s += dl("M62 196 H30");
      // escalier mouvant
      s += stairs(116, 262, 18, 62, 11, -14) + lab(148, 296, "escalier mouvant", 7, -76);
      // cour du cloitre
      s += dl("M14 262 Q14 256 20 256 H92 Q98 256 98 262 V326 Q98 332 92 332 H20 Q14 332 14 326 Z");
      for (var c = 0; c < 6; c++) s += '<circle cx="' + (24 + c * 13) + '" cy="266" r="1.4" style="fill:var(--encre)"/><circle cx="' + (24 + c * 13) + '" cy="322" r="1.4" style="fill:var(--encre)"/>';
      s += '<path d="M30 300 q8 -16 16 0 t16 0 t16 0" class="mm-thin"/>' + lab(56, 288, "Cour du cloître", 8);
      // serres
      s += dl("M20 404 V380 Q34 362 48 380 V404 M56 404 V380 Q70 362 84 380 V404 M92 404 V380 Q106 362 120 380 V404");
      for (var g = 0; g < 3; g++) s += '<path d="M' + (27 + g * 36) + " 400 l14 -16 M" + (27 + g * 36) + " 386 l14 14" + '" class="mm-hatch"/>';
      s += lab(70, 420, "Serres", 9) + dl("M56 332 V362");
      s += compass(150, 412, 10);
      s += steps(27, 232, 6, 0, "prof") + steps(82, 339, 6, 90, "feanor");
    }
    return s;
  };
  SCENES.est = function () {
    var s = "";
    {
      s += lab(85, 22, "AILE EST", 8, 0, true) + flourish(85, 29, 24);
      // voliere
      s += dl("M" + poly(124, 74, 24, 40).slice(1)) + '<path d="M104 62 L124 44 L144 62" class="mm-thin"/>';
      for (var o = 0; o < 5; o++) s += '<path d="M' + (112 + o * 6) + " 86 q2 -3 4 0" + '" class="mm-thin"/>';
      s += lab(124, 112, "Volière", 9);
      s += dl("M100 74 C70 74 52 84 50 110 V138");
      // bibliotheque a abside, rayonnages
      s += dl("M20 140 H80 A30 30 0 0 1 80 200 H20 Z");
      for (var b = 0; b < 5; b++) s += '<path d="M' + (28 + b * 11) + " 150 V190" + '" class="mm-hatch" stroke-width=".9"/>';
      s += lab(58, 214, "Bibliothèque", 9.5) + lab(58, 223, "réserve", 6.5);
      s += dl("M110 170 C140 170 150 196 140 226 C134 240 120 244 112 250");
      // salle des archives (rotonde)
      s += dl("M" + poly(86, 282, 34, 48).slice(1));
      for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6; s += '<path d="M' + r1(86 + Math.cos(a) * 12) + " " + r1(282 + Math.sin(a) * 12) + " L" + r1(86 + Math.cos(a) * 28) + " " + r1(282 + Math.sin(a) * 28) + '" class="mm-thin"/>'; }
      s += '<circle cx="86" cy="282" r="6" class="mm-thin"/>' + lab(86, 330, "Salle des archives", 9);
      // passage secret
      s += '<path d="M120 300 C150 320 150 350 130 370" class="mm-thin" stroke-dasharray="2 3"/>' + lab(156, 346, "passage secret", 6.5, -80);
      // escalier vers les cachots
      s += stairs(28, 318, 16, 44, 8, 0) + lab(16, 346, "vers les cachots", 6.5, -90);
      // cachots : galerie irreguliere
      s += dl("M22 376 C40 366 62 382 82 372 C104 362 122 380 132 392 C138 404 118 418 96 410 C74 402 54 420 34 412 C18 406 14 386 22 376 Z");
      s += lab(76, 396, "Cachots", 9.5);
      // lac
      for (var w = 0; w < 4; w++) s += '<path d="M112 ' + (424 + w * 0) + " q5 -3 10 0 t10 0 t10 0 t10 0" + '" class="mm-hatch" transform="translate(' + (w % 2 ? -8 : 0) + " " + (w * -5) + ')"/>';
      s += lab(146, 438, "Lac", 7);
      s += steps(120, 232, 6, -150, "prof");
    }
    return s;
  };

  // html : contenu du portail (formulaire) a placer au centre. Retourne le HTML de la carte.
  function html(content) {
    var open = !!window.__rwCarteOpen; // deja deplie dans cette page (re-affichage apres une erreur) ; sinon animation a chaque visite
    var c = cover();
    return '<div class="mm-zone"><div class="mm' + (open ? " open instant" : "") + '" id="mm">' +
      '<div class="mm-center"><div class="mm-mob" aria-hidden="true">' + inside("salle", !open) + '</div><div class="mm-in">' + content + "</div></div>" +
      '<button type="button" class="mm-door mm-l" aria-label="Déplier le parchemin"><span class="mm-f"><span class="mm-art">' + c + '</span></span><span class="mm-b">' + inside("ouest", !open) + "</span></button>" +
      '<button type="button" class="mm-door mm-r" aria-label="Déplier le parchemin" tabindex="-1"><span class="mm-f"><span class="mm-art">' + c + '</span></span><span class="mm-b">' + inside("est", !open) + "</span></button>" +
      "</div></div>";
  }
  function bind(root, onOpen) {
    var mm = root.querySelector("#mm"); if (!mm) return;
    // taille : le parchemin deplie (2u de large) occupe toute la zone principale disponible
    function fit() {
      if (!mm.isConnected) { window.removeEventListener("resize", fit); return; }
      if (window.innerWidth <= 760) { mm.style.removeProperty("--u"); return; }
      var zone = mm.parentNode, w = zone.getBoundingClientRect().width;
      var u = Math.max(300, Math.min(w / 2 - 6, (window.innerHeight - 30) / 0.95));
      mm.style.setProperty("--u", u.toFixed(1) + "px");
    }
    fit(); window.addEventListener("resize", fit);
    // boucle des volets : le lieu se dessine a l'encre, reste, s'efface, puis le suivant se dessine.
    // gauche et droite sont decales d'un demi-cycle et de 3 lieux (jamais le meme lieu des deux cotes).
    var IN = 3600, HOLD = 3800, OUT = 1600; // dessin 3,6 s + lieu complet 3,8 s + effacement 1,6 s = 9 s par volet
    function prep(g) {
      var i = 0, last = 0;
      g.querySelectorAll("path").forEach(function (p) {
        if (p.hasAttribute("stroke-dasharray")) { p.classList.add("mm-ink"); return; }
        p.setAttribute("pathLength", "1");
        var dl = p.classList.contains("mm-dlin") ? last : Math.min(i++ * .035, 1.3); last = dl; // le trait parchemin suit son trait d'encre
        p.classList.add("mm-d"); p.style.animationDelay = dl.toFixed(2) + "s";
      });
      g.querySelectorAll("circle, ellipse, text:not(.mm-lab)").forEach(function (e) { if (!e.closest(".mm-step")) e.classList.add("mm-ink"); });
    }
    function play(g) { g.classList.remove("pre", "in", "out"); g.getBoundingClientRect(); g.classList.add("in"); }
    var typed = 0; // pause pendant la frappe (le champ a le focus des l'arrivee, on ne se base donc pas sur le focus)
    mm.addEventListener("keydown", function () { typed = Date.now(); });
    function calm() { return document.documentElement.classList.contains("rw-calme"); }
    function paused(g) { // les volets tournent sur grand ecran, le filigrane sur mobile
      var mob = !!g.closest(".mm-mob");
      return document.hidden || calm() || (window.innerWidth <= 760) !== mob || Date.now() - typed < 5000;
    }
    function loop(g, delay) {
      var idx = SC.indexOf(g.getAttribute("data-sc"));
      function hold(ms) {
        setTimeout(function () {
          if (!mm.isConnected) return;
          if (paused(g)) return hold(1500);
          g.classList.remove("in"); g.classList.add("out");
          setTimeout(function () {
            if (!mm.isConnected) return;
            idx = (idx + 1) % SC.length;
            g.setAttribute("data-sc", SC[idx]); g.innerHTML = scene(SC[idx]); prep(g); play(g);
            hold(IN + HOLD);
          }, OUT);
        }, ms);
      }
      hold(delay);
    }
    var gs = mm.querySelectorAll(".mm-sc");
    gs.forEach(prep);
    function start(instant) {
      var half = Math.round((IN + HOLD + OUT) / 2);
      gs.forEach(function (g, k) {
        if (instant) { g.classList.remove("pre"); loop(g, HOLD + k * half); return; }
        setTimeout(function () { play(g); }, 450 + k * 250);
        loop(g, 450 + k * 250 + IN + HOLD + k * half);
      });
    }
    function openIt() {
      if (mm.classList.contains("open")) return;
      mm.classList.add("open");
      window.__rwCarteOpen = true;
      start(false);
      setTimeout(function () { if (onOpen) onOpen(); }, mm.classList.contains("instant") ? 0 : 1700);
    }
    mm.querySelectorAll(".mm-door").forEach(function (d) { d.addEventListener("click", openIt); });
    // lieux cliquables : menent a la page correspondante (archives reservees aux professeurs et au Ministere)
    mm.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("[data-go]");
      if (!t || !mm.classList.contains("open") || document.documentElement.classList.contains("rw-locked")) return;
      e.stopPropagation(); location.hash = "#/" + t.getAttribute("data-go");
    }, true);
    if (mm.classList.contains("open")) { start(true); if (onOpen) onOpen(); }
  }
  window.RWCarte = { html: html, bind: bind };
})();
