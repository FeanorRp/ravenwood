// Ravenwood - Atelier Gazette (#/atelier) : creation d'une page de journal a poster sur Discord.
// Tout se passe dans le navigateur : les images ne sont envoyees nulle part.
// Rendu sur <canvas> (memes fonctions pour l'apercu et l'export), export PNG ou GIF anime
// (encodeur GIF maison : palette par coupe mediane, seules les zones animees sont reecrites).
(function () {
  "use strict";
  var W = 720, H = 1080, M = 26;
  var LIMIT = 10 * 1024 * 1024 - 200 * 1024; // limite Discord (10 Mo) avec marge

  /* ---------- Styles des deux journaux ---------- */
  var J = {
    // Gazette du Sorcier actuelle : titre gothique, grande chouette, gros titre gothique, texte machine a ecrire
    gothique: {
      name: "La Gazette du Sorcier", paper: "#ede1c3", ink: "#1b1510", accent: "#1b1510",
      mast: '"UnifrakturMaguntia", serif', head: '"Grenze Gotisch", serif', headBold: true, title: '"Special Elite", monospace',
      body: '"Special Elite", monospace', bodyBold: false, info: '"Special Elite", monospace', emblem: "owlbig", upper: true, filter: "nb"
    },
    // Gazette du Sorcier : journal a l'ancienne (caracteres en bois, grasse a fort contraste, texte serre)
    sorcier: {
      name: "La Gazette du Sorcier", paper: "#ece0c0", ink: "#1d1610", accent: "#1d1610",
      mast: '"Abril Fatface", serif', head: '"Ultra", serif', title: '"Oswald", sans-serif', titleBold: true,
      body: '"Old Standard TT", serif', bodyBold: true, info: '"Special Elite", monospace', emblem: "owl", caps: true, upper: true
    },
    poudlard: {
      name: "La Gazette de Poudlard", paper: "#f1e5c8", ink: "#2a1610", accent: "#7a1d1d",
      mast: '"Cinzel Decorative", serif', head: '"Cinzel", serif', title: '"Cinzel", serif', titleBold: true, headBold: true,
      body: '"IM Fell English", serif', bodyBold: true, info: '"Cinzel", serif', emblem: "crest", sub: "Le journal des élèves"
    }
  };
  var FONTS = ['72px "UnifrakturMaguntia"', '700 40px "Grenze Gotisch"', '80px "Abril Fatface"', '40px "Ultra"', '700 20px "Oswald"', '18px "Old Standard TT"', '700 18px "Old Standard TT"',
    'italic 30px "Old Standard TT"', '18px "Special Elite"', '40px "Cinzel Decorative"', '700 30px "Cinzel"', '18px "IM Fell English"',
    'italic 18px "IM Fell English"'];

  /* ---------- Etat ---------- */
  // Modeles de texte (le premier est celui par defaut). Seuls les textes changent, pas le journal ni la mise en page.
  var MODELES = {
    paroles: { label: "Paroles de sorciers (citations)",
      bandeau: "Édition spéciale",
      headline: "Paroles de sorciers : les grandes leçons de nos aînés",
      a1: "Il est des mots qui traversent les générations. Pour __Albus Dumbledore__, tout commence par nos décisions : « Ce sont nos choix qui montrent qui nous sommes vraiment, bien plus que nos aptitudes. » Le vieux directeur ajoutait qu'on peut trouver le bonheur même dans les heures les plus sombres, **pour peu que l'on se souvienne d'allumer la lumière**.",
      b1t: "Le courage : faire face, même à ses amis",
      b1: "« Il faut beaucoup de bravoure pour s'opposer à ses ennemis, mais encore davantage pour s'opposer à ses amis. » Une leçon que le jeune __Neville Londubat__ a apprise à ses dépens, et qui lui a rapporté dix points décisifs.",
      b2t: "L'amitié, l'arme secrète d'Hermione Granger",
      b2: "Les livres ne font pas tout, selon **Hermione Granger** : « Il y a des choses plus importantes : l'amitié et le courage. » Et __Hagrid__ de conclure : « Ce qui doit arriver arrivera. Il faudra l'accueillir quand ça viendra. »",
      caption: "Les grands sorciers, source d'inspiration pour les élèves.",
      earL: "Courrier des lecteurs : envoyez vos plus belles citations ! Page 4",
      earR: "Météo sorcière : ciel clair sur Pré-au-Lard, vent de sagesse" }
  };
  var DEF = {
    journal: "gothique", layout: "une", filter: "nb",
    num: "n°1", edition: "Édition de la Gazette", date: "", autoDate: true, autoNum: true
  };
  (function () { var m = MODELES.paroles; for (var k in m) if (k !== "label") DEF[k] = m[k]; })();
  function applyModel(name) { var m = MODELES[name]; if (!m) return; for (var k in m) if (k !== "label") st[k] = m[k]; save(); }
  var st = load();
  var media = { main: null, side: null };
  var logos = { sorcier: null, poudlard: null }, logoVer = 0;  // logo importe (garde dans le navigateur)
  function loadLogos() {
    ["sorcier", "poudlard"].forEach(function (k) {
      var d = ""; try { d = localStorage.getItem("rw-gazette-logo-" + k) || ""; } catch (e) {}
      if (!d) { logos[k] = null; return; }
      var im = new Image(); im.onload = function () { logos[k] = im; logoVer++; }; im.src = d;
    });
  }
  loadLogos();       // medias charges (non sauvegardes)
  var view = { main: { zoom: 1, x: 50, y: 50 }, side: { zoom: 1, x: 50, y: 50 } };
  function load() {
    var s = {}; try { s = JSON.parse(localStorage.getItem("rw-gazette-2") || "{}"); } catch (e) {}
    var o = {}; for (var k in DEF) o[k] = s[k] != null ? s[k] : DEF[k];
    return o;
  }
  function save() { try { localStorage.setItem("rw-gazette-2", JSON.stringify(st)); } catch (e) {} }

  /* ---------- Outils ---------- */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; }

  /* ---------- Papier vieilli (genere une fois par journal et par echelle) ---------- */
  var paperCache = {};
  function paper(jn, s) {
    var key = jn + s;
    if (paperCache[key]) return paperCache[key];
    var j = J[jn], c = canvas(W * s, H * s), g = c.getContext("2d"), r = rng(7);
    g.scale(s, s);
    g.fillStyle = j.paper; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 70; i++) { // taches et nuances
      var x = r() * W, y = r() * H, rad = 30 + r() * 160, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(120,85,40," + (0.025 + r() * 0.05) + ")"); gr.addColorStop(1, "rgba(120,85,40,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    var v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75); // bords brunis
    v.addColorStop(0, "rgba(90,60,25,0)"); v.addColorStop(1, "rgba(90,60,25,.38)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.setTransform(1, 0, 0, 1, 0, 0);
    var d = g.getImageData(0, 0, c.width, c.height), p = d.data; // grain
    for (var k = 0; k < p.length; k += 4) { var n = (r() - 0.5) * 16; p[k] += n; p[k + 1] += n; p[k + 2] += n * 0.8; }
    g.putImageData(d, 0, 0);
    return (paperCache[key] = c);
  }

  /* ---------- Ornements (dessines, originaux) ---------- */
  function star(g, x, y, r) {
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.18, y - r * 0.18); g.lineTo(x + r, y); g.lineTo(x + r * 0.18, y + r * 0.18);
    g.lineTo(x, y + r); g.lineTo(x - r * 0.18, y + r * 0.18); g.lineTo(x - r, y); g.lineTo(x - r * 0.18, y - r * 0.18); g.closePath(); g.fill();
  }
  function crescent(g, x, y, r, ink) {
    // disque moins un disque decale (sans effacer le papier en dessous)
    g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    g.beginPath(); g.rect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); g.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, Math.PI * 2, true);
    g.fillStyle = ink; g.fill("evenodd"); g.restore();
  }
  var CORNER = ["M3 3 H30 M3 3 V30", "M7 7 H20 M7 7 V20", "M7 7 C17 7 21 12 18 17 C16 20 12 19 12.5 15.5 C13 13 16 13.5 15.5 15.5",
    "M20 7 C24 7 26 5 27 3 M7 20 C7 24 5 26 3 27"];
  var LEAF = ["M18 17 C22 20 27 20 31 17 C28 15 23 15 18 17 Z", "M18 17 C20 21 20 26 17 30 C15 27 15 22 18 17 Z"];
  function corner(g, x, y, sx, sy, k, ink) {
    g.save(); g.translate(x, y); g.scale(sx * k, sy * k); g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = "round";
    CORNER.forEach(function (d, i) { g.lineWidth = [1.6, 0.8, 1.2, 1][i]; g.stroke(new Path2D(d)); });
    g.globalAlpha = 0.45; LEAF.forEach(function (d) { g.fill(new Path2D(d)); }); g.globalAlpha = 1;
    g.beginPath(); g.arc(3, 3, 2.2, 0, 7); g.fill(); g.restore();
  }
  function flourish(g, x, y, w, dir, ink) { // volute horizontale (dir = 1 vers la droite)
    g.save(); g.translate(x, y); g.scale(dir * w / 160, w / 160); g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = "round";
    [["M0 0 H118", 1.4], ["M10 3 H112", 0.6], ["M118 0 C128 0 132 -8 140 -8 C147 -8 149 -1 144 1 C140 3 137 -1 140 -3", 1.4],
      ["M118 0 C128 0 132 8 140 8 C147 8 149 1 144 -1", 1.4]].forEach(function (p) { g.lineWidth = p[1]; g.stroke(new Path2D(p[0])); });
    g.fill(new Path2D("M150 0 L156 -3 L160 0 L156 3 Z")); g.beginPath(); g.arc(100, 0, 1.8, 0, 7); g.fill(); g.restore();
  }
  function divider(g, cx, y, w, ink) { flourish(g, cx - 14, y, w, -1, ink); flourish(g, cx + 14, y, w, 1, ink); g.fillStyle = ink; star(g, cx, y, 8); }

  function owl(g, cx, cy, ink, pap) { // chouette en vol tenant une lettre
    g.save(); g.lineJoin = "round"; g.lineCap = "round";
    g.strokeStyle = rgba(ink, 0.35); g.lineWidth = 0.8; // rayons
    for (var a = 0; a < 26; a++) { var an = Math.PI + a * Math.PI / 25; g.beginPath(); g.moveTo(cx + Math.cos(an) * 40, cy + 8 + Math.sin(an) * 40); g.lineTo(cx + Math.cos(an) * 66, cy + 8 + Math.sin(an) * 66); g.stroke(); }
    function feather(bx, by, ang, len, wid) {
      var dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, tx = bx + dx * len, ty = by + dy * len;
      g.beginPath(); g.moveTo(bx + nx * wid * 0.5, by + ny * wid * 0.5);
      g.quadraticCurveTo(bx + dx * len * 0.6 + nx * wid, by + dy * len * 0.6 + ny * wid, tx, ty);
      g.quadraticCurveTo(bx + dx * len * 0.6 - nx * wid * 0.6, by + dy * len * 0.6 - ny * wid * 0.6, bx - nx * wid * 0.5, by - ny * wid * 0.5);
      g.closePath(); g.fillStyle = pap; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.1; g.stroke();
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + dx * len * 0.85, by + dy * len * 0.85); g.lineWidth = 0.6; g.stroke();
    }
    [-1, 1].forEach(function (sd) {
      var wx = cx + sd * 70, wy = cy - 26, i;
      for (i = 0; i < 9; i++) { // secondaires le long du bras
        var t = i / 8, bx = cx + sd * (16 + t * 54), by = cy - 2 - t * 24;
        feather(bx, by, sd > 0 ? 0.35 + t * 0.05 : Math.PI - 0.35 - t * 0.05, 26 + t * 10, 9);
      }
      for (i = 0; i < 9; i++) { // primaires depuis le poignet
        var a2 = -0.55 + i * 0.11, ang = sd > 0 ? a2 : Math.PI - a2;
        feather(wx, wy, ang, 86 - Math.abs(i - 2) * 6, 10);
      }
      g.beginPath(); g.moveTo(cx + sd * 14, cy - 2); g.quadraticCurveTo(cx + sd * 44, cy - 24, wx, wy); g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke();
    });
    g.beginPath(); g.ellipse(cx, cy + 14, 20, 27, 0, 0, 7); g.fillStyle = pap; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.4; g.stroke();
    g.lineWidth = 0.8; for (var r2 = 0; r2 < 3; r2++) for (var c2 = -1; c2 <= 1; c2++) { var x0 = cx + c2 * 8, y0 = cy + 8 + r2 * 8; g.beginPath(); g.moveTo(x0 - 3, y0); g.lineTo(x0, y0 + 3); g.lineTo(x0 + 3, y0); g.stroke(); }
    g.beginPath(); g.arc(cx, cy - 20, 18, 0, 7); g.fillStyle = pap; g.fill(); g.lineWidth = 1.4; g.stroke();
    g.beginPath(); g.moveTo(cx - 15, cy - 30); g.lineTo(cx - 12, cy - 42); g.lineTo(cx - 6, cy - 34); g.moveTo(cx + 15, cy - 30); g.lineTo(cx + 12, cy - 42); g.lineTo(cx + 6, cy - 34); g.stroke();
    [-1, 1].forEach(function (sd) {
      g.beginPath(); g.arc(cx + sd * 7.5, cy - 21, 7, 0, 7); g.lineWidth = 1; g.stroke();
      g.beginPath(); g.arc(cx + sd * 7.5, cy - 21, 3.6, 0, 7); g.fillStyle = ink; g.fill();
      g.beginPath(); g.arc(cx + sd * 7.5 - 1, cy - 22.2, 1, 0, 7); g.fillStyle = pap; g.fill();
    });
    g.beginPath(); g.moveTo(cx - 3, cy - 15); g.lineTo(cx, cy - 9); g.lineTo(cx + 3, cy - 15); g.closePath(); g.fillStyle = ink; g.fill();
    g.save(); g.translate(cx, cy + 50); g.rotate(-0.06); // lettre
    g.fillStyle = pap; g.fillRect(-19, -11, 38, 24); g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(-19, -11, 38, 24);
    g.beginPath(); g.moveTo(-19, -11); g.lineTo(0, 4); g.lineTo(19, -11); g.lineWidth = 0.9; g.stroke();
    g.beginPath(); g.arc(0, 4, 4, 0, 7); g.fillStyle = "#7a1d1d"; g.fill(); g.restore();
    g.lineWidth = 1.2; g.strokeStyle = ink; [-6, 6].forEach(function (o) { g.beginPath(); g.moveTo(cx + o, cy + 39); g.lineTo(cx + o * 0.7, cy + 45); g.stroke(); });
    g.restore();
  }
  // Texte pose lettre par lettre le long d'une courbe (banderole arquee).
  function textOnCurve(g, text, p0, p1, p2, font, color) {
    function pt(t) { var u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; }
    var samples = [], len = 0, prev = pt(0);
    for (var i = 0; i <= 200; i++) { var q = pt(i / 200); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); samples.push([len, i / 200]); prev = q; }
    function tAt(d) { for (var k = 0; k < samples.length; k++) if (samples[k][0] >= d) return samples[k][1]; return 1; }
    g.font = font; g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
    var spacing = 2, widths = text.split("").map(function (c) { return g.measureText(c).width + spacing; }), total = widths.reduce(function (a, b) { return a + b; }, 0) - spacing;
    var d = (len - total) / 2;
    text.split("").forEach(function (c, k) {
      var t = tAt(d + widths[k] / 2), a = pt(t), b = pt(Math.min(1, t + 0.01)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.save(); g.translate(a[0], a[1]); g.rotate(ang); g.fillText(c, 0, 0); g.restore(); d += widths[k];
    });
    g.textBaseline = "alphabetic";
  }
  function banner(g, cx, y, w, lift, text, ink, pap) { // banderole arquee avec bouts replies
    var x1 = cx - w / 2, x2 = cx + w / 2, th = 22;
    g.save(); g.lineJoin = "round"; g.strokeStyle = ink; g.lineWidth = 1.6;
    [-1, 1].forEach(function (sd) { // bouts replies derriere
      var ex = sd < 0 ? x1 : x2;
      g.beginPath(); g.moveTo(ex - sd * 4, y + 6); g.lineTo(ex + sd * 26, y + 4); g.lineTo(ex + sd * 16, y + 16); g.lineTo(ex + sd * 26, y + 28); g.lineTo(ex - sd * 4, y + 28); g.closePath();
      g.fillStyle = pap; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(ex - sd * 4, y + 28); g.lineTo(ex + sd * 2, y + th + 10); g.stroke();
    });
    g.beginPath(); g.moveTo(x1, y); g.quadraticCurveTo(cx, y - lift, x2, y); g.lineTo(x2, y + th); g.quadraticCurveTo(cx, y + th - lift, x1, y + th); g.closePath();
    g.fillStyle = pap; g.fill(); g.stroke();
    g.lineWidth = 0.7; g.beginPath(); g.moveTo(x1 + 6, y + 3); g.quadraticCurveTo(cx, y + 3 - lift, x2 - 6, y + 3); g.moveTo(x1 + 6, y + th - 3); g.quadraticCurveTo(cx, y + th - 3 - lift, x2 - 6, y + th - 3); g.stroke();
    textOnCurve(g, text, [x1 + 10, y + th / 2 + 1], [cx, y + th / 2 + 1 - lift], [x2 - 10, y + th / 2 + 1], '700 16px "Cinzel", serif', ink);
    g.restore();
  }
  function crest(g, cx, cy, ink, acc, pap) { // blason original : banderole, ecu a quatre quartiers, petit ecu central
    banner(g, cx, 22, 230, 22, "POUDLARD", ink, pap);
    g.save(); g.translate(cx, cy + 14);
    var sh = new Path2D("M-44 -40 C-30 -33 -14 -40 0 -31 C14 -40 30 -33 44 -40 C40 -22 41 -10 41 2 C41 26 20 40 0 47 C-20 40 -41 26 -41 2 C-41 -10 -40 -22 -44 -40 Z");
    g.fillStyle = pap; g.fill(sh);
    g.save(); g.clip(sh); g.strokeStyle = rgba(ink, 0.45); g.lineWidth = 0.7; // hachures gravees sur deux quartiers
    for (var k = -60; k < 60; k += 4) { g.beginPath(); g.moveTo(k, -40); g.lineTo(k + 40, 0); g.stroke(); }
    g.globalCompositeOperation = "source-over"; g.fillStyle = pap; g.fillRect(-45, -45, 45, 43); g.fillRect(0, -2, 45, 50);
    g.restore();
    g.strokeStyle = ink; g.lineWidth = 2.4; g.stroke(sh); g.lineWidth = 0.8; g.save(); g.scale(0.9, 0.9); g.stroke(sh); g.restore();
    g.beginPath(); g.moveTo(0, -31); g.lineTo(0, 47); g.moveTo(-41, -2); g.lineTo(41, -2); g.lineWidth = 2; g.stroke();
    g.fillStyle = ink; star(g, -21, -17, 9); crescent(g, 21, -17, 9, ink);
    g.beginPath(); g.arc(-23, 14, 4.5, 0, 7); g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.moveTo(-20, 18); g.lineTo(-12, 28); g.moveTo(-15, 24); g.lineTo(-12, 21); g.stroke();
    g.beginPath(); g.moveTo(13, 32); g.quadraticCurveTo(15, 14, 29, 8); g.quadraticCurveTo(25, 22, 13, 32); g.fill();
    [-1, 1].forEach(function (sd) { // volutes aux coins
      g.beginPath(); g.moveTo(sd * 44, -40); g.bezierCurveTo(sd * 56, -46, sd * 60, -30, sd * 50, -28); g.bezierCurveTo(sd * 44, -27, sd * 45, -35, sd * 50, -34); g.lineWidth = 1.6; g.stroke();
    });
    var ins = new Path2D("M-12 -12 H12 V2 C12 10 0 15 0 15 C0 15 -12 10 -12 2 Z"); // petit ecu central
    g.fillStyle = pap; g.fill(ins); g.lineWidth = 1.8; g.stroke(ins);
    g.fillStyle = ink; g.font = '700 17px "Cinzel", serif'; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText("P", 0, 7);
    g.restore();
  }
  function quill(g, x, y, ink) {
    g.save(); g.translate(x, y); g.rotate(-0.6); g.strokeStyle = ink; g.fillStyle = rgba(ink, 0.12); g.lineWidth = 1.1;
    var p = new Path2D("M0 0 C6 -14 12 -34 8 -58 C2 -40 -6 -22 0 0 Z"); g.fill(p); g.stroke(p);
    g.beginPath(); g.moveTo(0, 6); g.lineTo(7, -50); g.stroke();
    for (var i = 1; i < 8; i++) { g.beginPath(); g.moveTo(1 + i * 0.8, -i * 6); g.lineTo(-2 + i * 0.3, -i * 6 - 6); g.lineWidth = 0.5; g.stroke(); }
    g.restore();
  }

  /* ---------- Texte (balises : **gras** et __souligne__) ---------- */
  function runs(text) {
    var out = [], bold = false, und = false;
    String(text || "").split(/(\*\*|__)/).forEach(function (p) {
      if (p === "**") bold = !bold; else if (p === "__") und = !und;
      else if (p) p.split(/(\s+)/).forEach(function (w) { if (w) out.push({ w: w, b: bold, u: und, sp: /^\s+$/.test(w) }); });
    });
    return out;
  }
  function wrap(g, text, maxW, font, boldFont) { // maxW : nombre, ou fonction(numero de ligne) pour les lettrines
    var lines = [], line = [], lw = 0, mw = function () { return typeof maxW === "function" ? maxW(lines.length) : maxW; };
    runs(text).forEach(function (r) {
      if (r.w.indexOf("\n") >= 0) { lines.push(line); line = []; lw = 0; return; }
      g.font = r.b && boldFont ? boldFont : font;
      var w = g.measureText(r.sp ? " " : r.w).width;
      if (r.sp) { if (line.length) { line.push({ w: " ", width: w, b: r.b, u: r.u, sp: true }); lw += w; } return; }
      if (lw + w > mw() && line.length) { while (line.length && line[line.length - 1].sp) lw -= line.pop().width; lines.push(line); line = []; lw = 0; }
      line.push({ w: r.w, width: w, b: r.b, u: r.u }); lw += w;
    });
    if (line.length) lines.push(line);
    return lines;
  }
  function drawLines(g, lines, x, y, lh, size, font, boldFont, ink, align, maxW, fakeBold, indent) {
    lines.forEach(function (ln, i) {
      var tw = ln.reduce(function (a, r) { return a + r.width; }, 0), cx = align === "center" ? x + (maxW - tw) / 2 : x, by = y + i * lh;
      if (indent) cx += indent(i);
      ln.forEach(function (r) {
        g.font = r.b && boldFont ? boldFont : font; g.fillStyle = ink;
        if (!r.sp) { g.fillText(r.w, cx, by); if (r.b && fakeBold) g.fillText(r.w, cx + 0.7, by); }
        if (r.u) { g.fillRect(cx, by + size * 0.16, r.width, Math.max(1, size * 0.07)); }
        cx += r.width;
      });
    });
  }
  // Ecrit un bloc dans une boite : taille de police reduite jusqu'a ce que le texte tienne.
  // Lettrine encadree (journal a l'ancienne) : retire la 1re lettre du texte, renvoie la place prise.
  function capInfo(text, size, lh, on) {
    var m = on && /^(\s*(?:\*\*|__)*)([A-Za-zÀ-ÖØ-öø-ÿ])/.exec(text || "");
    if (!m) return null;
    var hgt = lh * 2 + size * 0.15;
    return { letter: m[2].toUpperCase(), rest: m[1] + text.slice(m[0].length), w: hgt + 6, h: hgt, lines: 2 };
  }
  function drawCap(g, cap, x, y, ink, font) {
    g.save(); g.strokeStyle = ink; g.lineWidth = 1.6; g.strokeRect(x + 0.5, y + 1, cap.h - 1, cap.h - 1);
    g.lineWidth = 0.7; g.strokeRect(x + 3.5, y + 4, cap.h - 7, cap.h - 7);
    g.fillStyle = ink; g.font = Math.round(cap.h * 0.74) + "px " + font; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillText(cap.letter, x + cap.h / 2, y + cap.h * 0.8); g.restore();
  }
  function block(g, text, box, o) {
    var size = o.max, lines, lh, cap;
    for (; size >= o.min; size -= 0.5) {
      lh = size * (o.lh || 1.3); cap = capInfo(text, size, lh, o.cap);
      lines = wrap(g, cap ? cap.rest : text, cap ? function (i) { return i < cap.lines ? box.w - cap.w : box.w; } : box.w,
        (o.style || "") + " " + size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null);
      if (lines.length * lh <= box.h) break;
    }
    var maxL = Math.floor(box.h / lh); if (lines.length > maxL) lines = lines.slice(0, maxL);
    g.textBaseline = "alphabetic";
    var y0 = box.y + size * 0.95 + (o.vcenter ? (box.h - lines.length * lh) / 2 : 0);
    if (cap) drawCap(g, cap, box.x, box.y + 1, o.ink, o.capFont);
    drawLines(g, lines, box.x, y0, lh, size, (o.style || "") + " " + size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null,
      o.ink, o.align, box.w, o.fakeBold, cap ? function (i) { return i < cap.lines ? cap.w : 0; } : null);
    return lines.length * lh;
  }
  function flowColumns(g, text, cols, o) { // texte qui continue d'une colonne a l'autre
    var size = o.max, lines, lh, per, cap;
    for (; size >= o.min; size -= 0.5) {
      lh = size * (o.lh || 1.3); per = Math.floor(cols[0].h / lh); cap = capInfo(text, size, lh, o.cap);
      lines = wrap(g, cap ? cap.rest : text, cap ? function (i) { return i < cap.lines ? cols[0].w - cap.w : cols[0].w; } : cols[0].w,
        size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null);
      if (lines.length <= per * cols.length) break;
    }
    if (cap) drawCap(g, cap, cols[0].x, cols[0].y + 1, o.ink, o.capFont);
    cols.forEach(function (c, i) {
      drawLines(g, lines.slice(i * per, (i + 1) * per), c.x, c.y + size * 0.95, lh, size, size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null,
        o.ink, "left", c.w, o.fakeBold, cap && i === 0 ? function (k) { return k < cap.lines ? cap.w : 0; } : null);
    });
  }

  /* ---------- Mises en page ---------- */
  function slots(s) {
    return s.layout === "une"
      ? { main: { x: M, y: 392, w: 446, h: 298 }, side: { x: 247, y: 730, w: 226, h: 268 } }
      : { main: { x: M, y: 392, w: W - 2 * M, h: 366 } };
  }
  function rule(g, y, ink, dbl) { g.fillStyle = ink; g.fillRect(M, y, W - 2 * M, 1.6); if (dbl) g.fillRect(M, y + 4, W - 2 * M, 0.8); }
  function vrule(g, x, y1, y2, ink) { g.fillStyle = ink; g.fillRect(x, y1, 1.2, y2 - y1); }

  // Partie fixe de la page (papier, en-tete, textes) : redessinee seulement quand le texte change.
  function drawStatic(g, s, sc) {
    var j = J[s.journal], ink = j.ink, acc = j.accent;
    g.drawImage(paper(s.journal, sc), 0, 0, W, H);
    corner(g, 8, 8, 1, 1, 1.5, ink); corner(g, W - 8, 8, -1, 1, 1.5, ink); corner(g, 8, H - 8, 1, -1, 1.5, ink); corner(g, W - 8, H - 8, -1, -1, 1.5, ink);
    g.fillStyle = ink;
    var logo = logos[s.journal];
    if (j.emblem === "owlbig") {
      if (logo) drawLogo(g, logo, W / 2 - 150, 6, 300, 110);
      else {
        owl(g, W / 2, 66, ink, j.paper);
        crescent(g, 96, 52, 14, ink); crescent(g, W - 96, 52, 14, ink);
        [[150, 32, 6], [196, 88, 4], [W - 150, 32, 6], [W - 196, 88, 4], [62, 104, 4], [W - 62, 104, 4]].forEach(function (pt) { star(g, pt[0], pt[1], pt[2]); });
      }
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      fitFont(g, j.name, j.mast, 84, W - 2 * M - 16);
      g.fillStyle = rgba(ink, 0.22); g.fillText(j.name, W / 2 + 2, 190 + 2); g.fillStyle = ink; g.fillText(j.name, W / 2, 190);
      divider(g, W / 2, 208, 140, ink);
    } else if (j.emblem === "owl") {
      ear(g, s.earL, M + 18, j); ear(g, s.earR, W - M - 168, j);
      if (logo) drawLogo(g, logo, W / 2 - 100, 10, 200, 92);
      else {
        g.save(); g.translate(W / 2, 58); g.scale(0.62, 0.62); g.translate(-W / 2, -58); owl(g, W / 2, 58, ink, j.paper); g.restore();
        crescent(g, 214, 40, 9, ink); crescent(g, W - 214, 40, 9, ink);
        [[236, 82, 4], [W - 236, 82, 4]].forEach(function (p) { star(g, p[0], p[1], p[2]); });
      }
      masthead(g, j, 204);
    } else {
      if (logo) drawLogo(g, logo, W / 2 - 110, 8, 220, 116);
      else {
        crest(g, W / 2, 72, ink, acc, j.paper);
        [[110, 46, 6], [W - 110, 46, 6], [150, 96, 4], [W - 150, 96, 4]].forEach(function (p) { star(g, p[0], p[1], p[2]); });
      }
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      fitFont(g, j.name, j.mast, 52, W - 2 * M - 30);
      g.fillStyle = rgba(acc, 0.3); g.fillText(j.name, W / 2 + 2, 172 + 2); g.fillStyle = ink; g.fillText(j.name, W / 2, 172);
      ribbon(g, W / 2, 196, 300, acc, j.paper);
      g.font = 'italic 17px "IM Fell English", serif'; g.fillStyle = j.paper; g.fillText(j.sub, W / 2, 202);
      flourish(g, W / 2 - 170, 196, 120, -1, ink); flourish(g, W / 2 + 170, 196, 120, 1, ink);
    }
    rule(g, 222, ink, true);
    g.textAlign = "left"; g.font = "13px " + j.info; g.fillStyle = ink;
    g.fillText(((s.num ? s.num + " : " : "") + (s.edition || "")).toUpperCase(), M + 4, 246);
    g.textAlign = "right"; g.fillText(s.date || "", W - M - 4, 246);
    rule(g, 256, ink, true);
    g.textAlign = "left";
    var hy = 268, hh = 98;
    if (s.bandeau) { tag(g, s.bandeau, M + 4, 266, j); hy = 298; hh = 70; }
    block(g, j.upper ? (s.headline || "").toUpperCase() : s.headline, { x: M + 10, y: hy, w: W - 2 * M - 20, h: hh },
      { font: j.head, max: s.layout === "une" ? 40 : 44, min: 16, lh: 1.12, ink: j.journal === "poudlard" ? acc : ink, align: "center", bold: j.headBold, vcenter: true });
    rule(g, 374, ink, true);
    var body = { font: j.body, max: 19, min: 11, lh: 1.3, ink: ink, bold: j.bodyBold, fakeBold: !j.bodyBold, cap: j.caps, capFont: j.head };
    if (s.layout === "une") {
      vrule(g, 482, 392, 690, ink);
      block(g, s.a1, { x: 494, y: 394, w: W - M - 494, h: 296 }, body);
      rule(g, 706, ink, false);
      vrule(g, 237, 722, 1000, ink); vrule(g, 483, 722, 1000, ink);
      colTitle(g, s.b1t, M, 236, j); colTitle(g, s.b2t, 492, W - M, j);
      block(g, s.b1, { x: M + 2, y: 804, w: 236 - M - 10, h: 196 }, body);
      block(g, s.b2, { x: 494, y: 804, w: W - M - 494, h: 196 }, body);
    } else {
      g.font = 'italic 15px "IM Fell English", serif'; g.fillStyle = ink; g.textAlign = "center";
      g.fillText(s.caption || "", W / 2, 780);
      g.textAlign = "left"; rule(g, 792, ink, false);
      vrule(g, W / 2, 806, 1000, ink);
      flowColumns(g, s.a1, [{ x: M + 2, y: 806, w: W / 2 - M - 14, h: 194 }, { x: W / 2 + 12, y: 806, w: W / 2 - M - 14, h: 194 }], body);
    }
    rule(g, 1010, ink, false);
    divider(g, W / 2, 1040, 120, ink);
    quill(g, W - 70, 1058, ink);
  }
  // Titre "La GAZETTE du SORCIER" : grands mots en grasse, petits mots en italique.
  function masthead(g, j, base) {
    var words = j.name.split(" "), parts = [];
    words.forEach(function (w, i) { var small = /^(la|le|les|du|de|des|d')$/i.test(w); parts.push({ t: small ? w : w.toUpperCase(), small: small, first: i === 0 }); });
    var size = 92, total;
    function measure() {
      total = 0;
      parts.forEach(function (p) {
        if (p.first && p.small) { p.w = 0; return; }
        g.font = (p.small ? "italic " + Math.round(size * 0.42) + 'px "Old Standard TT", serif' : size + "px " + j.mast);
        p.w = g.measureText(p.t).width; total += p.w + size * 0.12;
      });
      total -= size * 0.12;
    }
    for (measure(); total > W - 2 * M - 10 && size > 40; size -= 2) measure();
    var x = (W - total) / 2;
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    parts.forEach(function (p) {
      if (p.first && p.small) { // "La" pose en haut a gauche du premier grand mot
        g.font = "italic " + Math.round(size * 0.36) + 'px "Old Standard TT", serif'; g.fillStyle = j.ink;
        g.fillText(p.t, x + 2, base - size * 0.74); return;
      }
      g.font = (p.small ? "italic " + Math.round(size * 0.42) + 'px "Old Standard TT", serif' : size + "px " + j.mast);
      if (!p.small) { g.fillStyle = rgba(j.ink, 0.22); g.fillText(p.t, x + 2.5, base + 2.5); }
      g.fillStyle = j.ink; g.fillText(p.t, x, p.small ? base - size * 0.08 : base);
      x += p.w + size * 0.12;
    });
  }
  function ear(g, text, x, j) { // encadre de part et d'autre du titre
    if (!text) return;
    g.strokeStyle = j.ink; g.lineWidth = 1.6; g.strokeRect(x, 16, 150, 96); g.lineWidth = 0.7; g.strokeRect(x + 4, 20, 142, 88);
    block(g, text.toUpperCase(), { x: x + 10, y: 24, w: 130, h: 80 }, { font: j.title, max: 15, min: 9, lh: 1.18, ink: j.ink, align: "center", vcenter: true, bold: j.titleBold });
  }
  function tag(g, text, x, y, j) { // bandeau noir "EXCLUSIF" avec une encoche
    g.font = "700 15px " + j.title; var w = g.measureText(text.toUpperCase()).width + 34;
    g.fillStyle = j.ink; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + 13); g.lineTo(x + w, y + 26); g.lineTo(x, y + 26); g.closePath(); g.fill();
    g.fillStyle = j.paper; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(text.toUpperCase(), x + 10, y + 19);
  }
  function drawLogo(g, img, x, y, w, h) { // "multiply" : le blanc disparait dans le papier, l'encre reste
    var z = Math.min(w / img.width, h / img.height), dw = img.width * z, dh = img.height * z;
    g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); g.restore();
  }
  function fitFont(g, text, family, max, w) { var s = max; do { g.font = s + "px " + family; s -= 1; } while (g.measureText(text).width > w && s > 20); }
  function ribbon(g, cx, cy, w, col, pap) {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(cx - w / 2, cy - 13); g.lineTo(cx + w / 2, cy - 13); g.lineTo(cx + w / 2 - 12, cy); g.lineTo(cx + w / 2, cy + 13);
    g.lineTo(cx - w / 2, cy + 13); g.lineTo(cx - w / 2 + 12, cy); g.closePath(); g.fill();
    g.strokeStyle = rgba(pap, 0.5); g.lineWidth = 0.8; g.strokeRect(cx - w / 2 + 16, cy - 9, w - 32, 18);
  }
  function colTitle(g, text, x1, x2, j) {
    g.fillStyle = j.ink; g.fillRect(x1 + 4, 724, x2 - x1 - 14, 1.2); g.fillRect(x1 + 4, 792, x2 - x1 - 14, 1.2);
    block(g, (text || "").toUpperCase(), { x: x1 + 6, y: 728, w: x2 - x1 - 18, h: 62 }, { font: j.title, max: j.upper ? 19 : 15, min: 10, lh: 1.12, ink: j.accent, align: "center", vcenter: true, bold: j.titleBold });
  }

  /* ---------- Medias (image fixe, GIF / WebP anime, video) ---------- */
  function loadMedia(file) {
    var type = file.type || "";
    if (/^video\//.test(type)) {
      return new Promise(function (ok, ko) {
        var v = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
        v.onloadeddata = function () { v.play().catch(function () {}); ok({ kind: "video", el: v, w: v.videoWidth, h: v.videoHeight, dur: Math.min(v.duration || 4, 15) }); };
        v.onerror = function () { ko(new Error("Vidéo illisible.")); };
        v.src = URL.createObjectURL(file);
      });
    }
    if (window.ImageDecoder && /gif|webp|png|apng/.test(type)) {
      return file.arrayBuffer().then(function (buf) {
        var dec = new ImageDecoder({ data: buf, type: type });
        return dec.tracks.ready.then(function () {
          var n = Math.min(dec.tracks.selectedTrack.frameCount || 1, 300), frames = [], t = 0, i = 0;
          function next() {
            if (i >= n) { dec.close(); return frames; }
            return dec.decode({ frameIndex: i++ }).then(function (r) {
              var f = r.image, sc = Math.min(1, 900 / Math.max(f.displayWidth, f.displayHeight));
              return createImageBitmap(f, { resizeWidth: Math.round(f.displayWidth * sc), resizeHeight: Math.round(f.displayHeight * sc) }).then(function (bm) {
                var d = (f.duration || 100000) / 1e6; f.close(); frames.push({ bm: bm, t: t, d: d < 0.02 ? 0.1 : d }); t += d < 0.02 ? 0.1 : d; return next();
              });
            });
          }
          return next();
        }).then(function (frames) {
          if (frames.length <= 1) return { kind: "image", el: frames[0].bm, w: frames[0].bm.width, h: frames[0].bm.height, dur: 0 };
          var last = frames[frames.length - 1];
          return { kind: "anim", frames: frames, w: frames[0].bm.width, h: frames[0].bm.height, dur: last.t + last.d };
        });
      });
    }
    return createImageBitmap(file).then(function (bm) { return { kind: "image", el: bm, w: bm.width, h: bm.height, dur: 0 }; });
  }
  function frameAt(m, t) { // image du media a l'instant t (en boucle)
    if (m.kind === "image") return m.el;
    if (m.kind === "video") return m.el;
    var tt = m.dur ? t % m.dur : 0, f = m.frames, lo = 0, hi = f.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (f[mid].t <= tt) lo = mid; else hi = mid - 1; }
    return f[lo].bm;
  }
  var FILTERS = { sepia: "grayscale(1) sepia(.42) contrast(1.15) brightness(.98)", nb: "grayscale(1) contrast(1.22)", couleur: "saturate(.75) sepia(.18)" };
  function drawSlot(g, s, name, box, t, sc, preview) {
    var j = J[s.journal], m = media[name], v = view[name];
    g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip();
    if (m) {
      var src = frameAt(m, t), z = Math.max(box.w / m.w, box.h / m.h) * v.zoom, dw = m.w * z, dh = m.h * z;
      var dx = box.x + (box.w - dw) * v.x / 100, dy = box.y + (box.h - dh) * v.y / 100;
      g.fillStyle = j.paper; g.fillRect(box.x, box.y, box.w, box.h);
      g.filter = FILTERS[s.filter] || "none"; g.drawImage(src, dx, dy, dw, dh); g.filter = "none";
      g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.5; // grain du papier sur l'image
      g.drawImage(paper(s.journal, sc), box.x * sc, box.y * sc, box.w * sc, box.h * sc, box.x, box.y, box.w, box.h);
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    } else {
      g.fillStyle = rgba(j.ink, 0.07); g.fillRect(box.x, box.y, box.w, box.h);
      g.strokeStyle = rgba(j.ink, 0.12); g.lineWidth = 1;
      for (var k = -box.h; k < box.w; k += 12) { g.beginPath(); g.moveTo(box.x + k, box.y + box.h); g.lineTo(box.x + k + box.h, box.y); g.stroke(); }
      if (preview) { g.fillStyle = rgba(j.ink, 0.55); g.font = "15px " + j.body; g.textAlign = "center"; g.fillText("Ajoute une image ou un GIF", box.x + box.w / 2, box.y + box.h / 2); g.textAlign = "left"; }
    }
    g.restore();
    g.strokeStyle = j.ink; g.lineWidth = 2; g.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);
  }

  // Page complete a l'instant t (sc = echelle de sortie).
  var staticCache = { key: "", c: null };
  function render(g, t, sc, preview) {
    var key = JSON.stringify(st) + "|" + sc + "|" + logoVer;
    if (staticCache.key !== key) {
      var c = staticCache.c && staticCache.c.width === W * sc ? staticCache.c : canvas(W * sc, H * sc), sg = c.getContext("2d");
      sg.setTransform(sc, 0, 0, sc, 0, 0); drawStatic(sg, st, sc); staticCache = { key: key, c: c };
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(staticCache.c, 0, 0);
    g.setTransform(sc, 0, 0, sc, 0, 0);
    var sl = slots(st);
    Object.keys(sl).forEach(function (n) { drawSlot(g, st, n, sl[n], t, sc, preview); });
  }
  function animDuration() {
    var d = 0, sl = slots(st);
    Object.keys(sl).forEach(function (n) { var m = media[n]; if (m && m.kind !== "image") d = Math.max(d, m.dur); });
    return d;
  }

  /* ---------- Encodeur GIF ---------- */
  function medianCut(hist, n) {
    var cols = [];
    for (var k = 0; k < 32768; k++) if (hist[k]) cols.push(k);
    function stats(list) {
      var mn = [31, 31, 31], mx = [0, 0, 0];
      list.forEach(function (k) { var c = [k >> 10, k >> 5 & 31, k & 31]; for (var i = 0; i < 3; i++) { if (c[i] < mn[i]) mn[i] = c[i]; if (c[i] > mx[i]) mx[i] = c[i]; } });
      var r = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], ax = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2;
      return { range: r[ax], axis: ax };
    }
    var boxes = [{ list: cols }]; boxes[0].s = stats(cols);
    while (boxes.length < n) {
      var bi = -1, best = 0;
      boxes.forEach(function (b, i) { var sc = b.s.range * Math.sqrt(b.list.length); if (b.list.length > 1 && sc > best) { best = sc; bi = i; } });
      if (bi < 0) break;
      var b = boxes[bi], ax = b.s.axis, sh = ax === 0 ? 10 : ax === 1 ? 5 : 0;
      b.list.sort(function (p, q) { return (p >> sh & 31) - (q >> sh & 31); });
      var tot = 0, half = 0, cut = 0; b.list.forEach(function (k) { tot += hist[k]; });
      for (cut = 0; cut < b.list.length - 1; cut++) { half += hist[b.list[cut]]; if (half >= tot / 2) break; }
      var a = b.list.slice(0, cut + 1), c = b.list.slice(cut + 1);
      if (!c.length) { b.s.range = 0; continue; }
      boxes.splice(bi, 1, { list: a, s: stats(a) }, { list: c, s: stats(c) });
    }
    return boxes.map(function (b) {
      var r = 0, gg = 0, bb = 0, w = 0;
      b.list.forEach(function (k) { var h = hist[k]; r += (k >> 10) * h; gg += (k >> 5 & 31) * h; bb += (k & 31) * h; w += h; });
      return [Math.round(r / w * 255 / 31), Math.round(gg / w * 255 / 31), Math.round(bb / w * 255 / 31)];
    });
  }
  function Mapper(pal) {
    var cache = new Int16Array(32768).fill(-1);
    return function (r, g, b) {
      var k = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3), v = cache[k];
      if (v >= 0) return v;
      var bd = 1e9, bi = 0;
      for (var i = 0; i < pal.length; i++) { var p = pal[i], d = (p[0] - r) * (p[0] - r) * 3 + (p[1] - g) * (p[1] - g) * 4 + (p[2] - b) * (p[2] - b) * 2; if (d < bd) { bd = d; bi = i; } }
      cache[k] = bi; return bi;
    };
  }
  function Bytes() {
    var buf = new Uint8Array(1 << 20), n = 0;
    function grow(k) { if (n + k > buf.length) { var b = new Uint8Array(Math.max(buf.length * 2, n + k)); b.set(buf.subarray(0, n)); buf = b; } }
    return {
      b: function (x) { grow(1); buf[n++] = x; },
      w: function (x) { grow(2); buf[n++] = x & 255; buf[n++] = x >> 8 & 255; },
      a: function (arr) { grow(arr.length); buf.set(arr, n); n += arr.length; },
      s: function (str) { for (var i = 0; i < str.length; i++) this.b(str.charCodeAt(i)); },
      out: function () { return buf.subarray(0, n); }, size: function () { return n; }
    };
  }
  function lzw(out, idx, minCode) { // compression LZW du GIF, table de hachage a epoques (pas de remise a zero couteuse)
    var clear = 1 << minCode, eoi = clear + 1, size = minCode + 1, next = eoi + 1;
    var HS = 8192, keys = new Int32Array(HS), vals = new Int16Array(HS), ep = new Int32Array(HS), epoch = 1;
    var sub = new Uint8Array(255), sn = 0, acc = 0, bits = 0;
    out.b(minCode);
    function put(code) {
      acc |= code << bits; bits += size;
      while (bits >= 8) { sub[sn++] = acc & 255; acc >>>= 8; bits -= 8; if (sn === 255) { out.b(255); out.a(sub); sn = 0; } }
    }
    put(clear);
    var prefix = idx[0];
    for (var i = 1; i < idx.length; i++) {
      var k = idx[i], key = prefix << 8 | k, h = (key * 2654435761 >>> 19) & (HS - 1), found = -1;
      while (ep[h] === epoch) { if (keys[h] === key) { found = vals[h]; break; } h = (h + 1) & (HS - 1); }
      if (found >= 0) { prefix = found; continue; }
      put(prefix);
      if (next < 4096) { ep[h] = epoch; keys[h] = key; vals[h] = next++; if (next > (1 << size) && size < 12) size++; }
      else { put(clear); epoch++; size = minCode + 1; next = eoi + 1; }
      prefix = k;
    }
    put(prefix); put(eoi);
    if (bits > 0) { sub[sn++] = acc & 255; if (sn === 255) { out.b(255); out.a(sub); sn = 0; } }
    if (sn) { out.b(sn); out.a(sub.subarray(0, sn)); }
    out.b(0);
  }
  function wait() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function seekAll(t) { // videos : place chaque video a l'instant voulu avant de dessiner
    var ps = [];
    Object.keys(media).forEach(function (n) {
      var m = media[n]; if (!m || m.kind !== "video") return;
      ps.push(new Promise(function (ok) { var v = m.el, tt = m.dur ? t % m.dur : 0; v.pause(); if (Math.abs(v.currentTime - tt) < 0.001) return ok(); v.onseeked = function () { v.onseeked = null; ok(); }; v.currentTime = tt; }));
    });
    return Promise.all(ps);
  }
  function encodeGif(opt, progress) {
    var sc = opt.scale, w = Math.round(W * sc), h = Math.round(H * sc), fps = opt.fps, n = Math.max(2, Math.round(opt.dur * fps));
    var c = canvas(w, h), g = c.getContext("2d", { willReadFrequently: true }), frames = [];
    var hist = new Uint32Array(32768), i = 0;
    function grab() {
      if (i >= n) return Promise.resolve();
      var t = i / fps;
      return seekAll(t).then(function () {
        render(g, t, sc, false);
        var d = g.getImageData(0, 0, w, h).data; frames.push(d);
        var step = i === 0 ? 2 : 7; // histogramme : toute la page au debut, puis un echantillon
        for (var p = 0; p < d.length; p += 4 * step) hist[(d[p] >> 3) << 10 | (d[p + 1] >> 3) << 5 | (d[p + 2] >> 3)]++;
        i++; progress(0.45 * i / n); return wait().then(grab);
      });
    }
    return grab().then(function () {
      var pal = medianCut(hist, 255), map = Mapper(pal), out = Bytes(), T = 255;
      while (pal.length < 256) pal.push([0, 0, 0]);
      out.s("GIF89a"); out.w(w); out.w(h); out.b(0xF7); out.b(0); out.b(0);
      pal.forEach(function (p) { out.b(p[0]); out.b(p[1]); out.b(p[2]); });
      out.b(0x21); out.b(0xFF); out.b(11); out.s("NETSCAPE2.0"); out.b(3); out.b(1); out.w(0); out.b(0);
      var prev = null, pending = null, delay = Math.round(100 / fps), k = 0;
      function flush() {
        if (!pending) return;
        out.b(0x21); out.b(0xF9); out.b(4); out.b(4 | (pending.trans ? 1 : 0)); out.w(pending.delay); out.b(T); out.b(0);
        out.b(0x2C); out.w(pending.x); out.w(pending.y); out.w(pending.w); out.w(pending.h); out.b(0);
        lzw(out, pending.idx, 8); pending = null;
      }
      function one() {
        if (k >= frames.length) { flush(); out.b(0x3B); return Promise.resolve(new Blob([out.out()], { type: "image/gif" })); }
        var d = frames[k], cur = new Uint8Array(w * h);
        for (var p = 0, q = 0; q < cur.length; p += 4, q++) cur[q] = map(d[p], d[p + 1], d[p + 2]);
        frames[k] = null;
        if (!prev) { pending = { x: 0, y: 0, w: w, h: h, idx: cur, delay: delay, trans: false }; }
        else {
          var x1 = w, y1 = h, x2 = -1, y2 = -1;
          for (var yy = 0; yy < h; yy++) { var row = yy * w; for (var xx = 0; xx < w; xx++) if (cur[row + xx] !== prev[row + xx]) { if (xx < x1) x1 = xx; if (xx > x2) x2 = xx; if (yy < y1) y1 = yy; y2 = yy; } }
          if (x2 < 0) pending.delay += delay; // rien n'a bouge : on allonge l'image precedente
          else {
            flush();
            var bw = x2 - x1 + 1, bh = y2 - y1 + 1, idx = new Uint8Array(bw * bh);
            for (var y3 = 0; y3 < bh; y3++) for (var x3 = 0; x3 < bw; x3++) { var o = (y1 + y3) * w + x1 + x3; idx[y3 * bw + x3] = cur[o] === prev[o] ? T : cur[o]; }
            pending = { x: x1, y: y1, w: bw, h: bh, idx: idx, delay: delay, trans: true };
          }
        }
        prev = cur; k++; progress(0.45 + 0.55 * k / frames.length);
        return wait().then(one);
      }
      return one();
    });
  }

  /* ---------- Page de l'atelier ---------- */
  var running = 0;
  function esc(s) { return window.RW.esc(s); }
  function field(id, label, long, ph) {
    return '<label class="gz-f">' + label + (long ? '<textarea data-k="' + id + '" rows="4"' : '<input data-k="' + id + '"') +
      (ph ? ' placeholder="' + esc(ph) + '"' : "") + (long ? "></textarea>" : ">") + "</label>";
  }
  // Fond uni (blanc, ou damier gris/blanc d'une fausse transparence) relie aux bords -> transparent.
  function removeBackground(cg, w, h) {
    var d = cg.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), stack = [];
    var c0 = [p[0], p[1], p[2], p[3]];
    function light(i) { var r = p[i], g2 = p[i + 1], b = p[i + 2]; return Math.min(r, g2, b) > 185 && Math.max(r, g2, b) - Math.min(r, g2, b) < 16; }
    function bg(i) {
      if (p[i + 3] < 20) return true;
      var dr = p[i] - c0[0], dg = p[i + 1] - c0[1], db = p[i + 2] - c0[2];
      return dr * dr + dg * dg + db * db < 48 * 48 || (light(0) && light(i));
    }
    if (c0[3] < 20 && p[(w * h - 1) * 4 + 3] < 20) return; // deja transparent
    for (var x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
    for (var y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
    while (stack.length) {
      var k = stack.pop();
      if (seen[k]) continue; seen[k] = 1;
      if (!bg(k * 4)) continue;
      p[k * 4 + 3] = 0;
      var px = k % w, py = (k - px) / w;
      if (px > 0) stack.push(k - 1); if (px < w - 1) stack.push(k + 1); if (py > 0) stack.push(k - w); if (py < h - 1) stack.push(k + w);
    }
    cg.putImageData(d, 0, 0);
  }
  // Logo importe : reduit (400 px max) et garde dans le navigateur pour ce journal.
  function setLogo(file) {
    createImageBitmap(file).then(function (bm) {
      var z = Math.min(1, 400 / Math.max(bm.width, bm.height)), c = canvas(Math.round(bm.width * z), Math.round(bm.height * z));
      var cg = c.getContext("2d", { willReadFrequently: true });
      cg.drawImage(bm, 0, 0, c.width, c.height);
      removeBackground(cg, c.width, c.height);
      var url = c.toDataURL("image/png"), im = new Image(), j = st.journal;
      im.onload = function () { logos[j] = im; logoVer++; };
      im.src = url;
      try { localStorage.setItem("rw-gazette-logo-" + j, url); } catch (e) {}
    }).catch(function () { alert("Image illisible."); });
  }
  function today() { // "lundi 30 Novembre" (comme la Gazette actuelle)
    var s = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    return s.replace(/ ([a-zéû]+)$/, function (m, mo) { return " " + mo.charAt(0).toUpperCase() + mo.slice(1); });
  }
  function slotUi(name, label) {
    return '<fieldset class="gz-slot" data-slot="' + name + '"><legend>' + label + '</legend>' +
      '<label class="gz-file"><input type="file" accept="image/*,video/mp4,video/webm"><span>Choisir une image, un GIF ou une vidéo</span></label>' +
      '<div class="gz-info"></div>' +
      '<div class="gz-adj"><label>Zoom<input type="range" min="1" max="3" step="0.05" data-v="zoom"></label>' +
      '<label>Horizontal<input type="range" min="0" max="100" data-v="x"></label><label>Vertical<input type="range" min="0" max="100" data-v="y"></label>' +
      '<button type="button" data-clear>Retirer</button></div></fieldset>';
  }
  function page(main) {
    running++;
    var me = running;
    main.innerHTML = '<div class="wrap wide gz"><div class="crumbs"><a href="#/">Portail</a> &rsaquo; Atelier Gazette</div>' +
      '<div class="hero"><h1>Atelier Gazette</h1><p>Compose une page de journal, puis télécharge-la pour Discord.</p><div class="ornament"></div></div>' +
      '<div class="gz-grid"><form class="gz-form" autocomplete="off">' +
      '<div class="gz-row"><label class="gz-f">Journal<select data-k="journal"><option value="gothique">La Gazette du Sorcier (gothique)</option><option value="sorcier">La Gazette du Sorcier (journal ancien)</option><option value="poudlard">La Gazette de Poudlard</option></select></label>' +
      '<label class="gz-f">Mise en page<select data-k="layout"><option value="une">Une (comme un journal)</option><option value="article">Article (grande image)</option></select></label>' +
      '<label class="gz-f">Images<select data-k="filter"><option value="sepia">Vieillies (sépia)</option><option value="nb">Noir et blanc</option><option value="couleur">Couleurs passées</option></select></label></div>' +
      '<div class="gz-row">' + field("num", "Numéro", false, "n°3") + field("edition", "Édition", false) + field("date", "Date", false) + "</div>" +
      '<div class="gz-row gz-auto"><label><input type="checkbox" data-auto="autoNum"> Numéro automatique (partagé par toute la rédaction)</label>' +
      '<label><input type="checkbox" data-auto="autoDate"> Date du jour</label></div><p class="gz-info gz-numinfo"></p>' +
      '<fieldset class="gz-slot gz-logo"><legend>Logo du journal (facultatif)</legend>' +
      '<label class="gz-file"><input type="file" accept="image/*" data-logo><span>Importer mon logo</span></label> ' +
      '<button type="button" data-logo-clear>Remettre le logo par défaut</button>' +
      '<div class="gz-info">Remplace la chouette ou le blason. Gardé dans ce navigateur. Un PNG à fond transparent rend mieux.</div></fieldset>' +
      '<div class="gz-only-sorcier gz-row">' + field("earL", "Encadré à gauche du titre", false) + field("earR", "Encadré à droite du titre", false) + "</div>" +
      field("bandeau", "Bandeau au-dessus du gros titre (facultatif)", false, "Exclusif, Édition spéciale...") +
      field("headline", "Gros titre", true) +
      slotUi("main", "Image principale") +
      '<div class="gz-only-une">' + field("a1", "Article à côté de l'image", true) + "</div>" +
      '<div class="gz-only-article">' + field("caption", "Légende de l'image", false) + field("a1", "Article (deux colonnes)", true) + "</div>" +
      '<div class="gz-only-une">' + field("b1t", "Bas gauche : titre", false) + field("b1", "Bas gauche : texte", true) +
      slotUi("side", "Image du bas") + field("b2t", "Bas droite : titre", false) + field("b2", "Bas droite : texte", true) + "</div>" +
      '<p class="gz-help">Mise en forme : <code>**gras**</code> et <code>__souligné__</code>. Les textes trop longs sont réduits automatiquement. ' +
      "Les images restent sur ton ordinateur : rien n'est envoyé.</p>" +
      '<button type="button" class="gz-reset">Recommencer avec le modèle</button></form>' +
      '<div class="gz-side"><canvas class="gz-canvas" width="' + W + '" height="' + H + '"></canvas>' +
      '<div class="gz-export"><div class="gz-row"><label class="gz-f">Images / s<select class="gz-fps"><option>8</option><option selected>10</option><option>12</option><option>15</option></select></label>' +
      '<label class="gz-f">Durée (s)<input class="gz-dur" type="number" min="1" max="15" step="0.5"></label></div>' +
      '<div class="gz-btns"><button type="button" class="primary gz-gif">Télécharger le GIF animé</button><button type="button" class="gz-png">Télécharger en PNG</button></div>' +
      '<div class="gz-bar" hidden><span></span></div><p class="gz-msg" role="status"></p></div></div></div></div>';
    var form = main.querySelector(".gz-form"), cv = main.querySelector(".gz-canvas"), g = cv.getContext("2d");
    var msg = main.querySelector(".gz-msg"), bar = main.querySelector(".gz-bar"), dur = main.querySelector(".gz-dur");

    function syncForm() {
      if (st.autoDate) st.date = today();
      form.querySelectorAll("[data-k]").forEach(function (el) { el.value = st[el.dataset.k]; });
      form.querySelectorAll("[data-auto]").forEach(function (el) { el.checked = !!st[el.dataset.auto]; });
      form.querySelector('[data-k="num"]').readOnly = !!st.autoNum; form.querySelector('[data-k="date"]').readOnly = !!st.autoDate;
      main.querySelector(".gz").dataset.layout = st.layout; main.querySelector(".gz").dataset.journal = st.journal;
      form.querySelectorAll("[data-slot]").forEach(function (fs) {
        var n = fs.dataset.slot, v = view[n], m = media[n];
        fs.querySelectorAll("[data-v]").forEach(function (r) { r.value = v[r.dataset.v]; });
        fs.querySelector(".gz-info").textContent = m ? (m.kind === "image" ? "Image fixe" : (m.kind === "video" ? "Vidéo" : "Animation") + " de " + m.dur.toFixed(1) + " s") + " · " + m.w + " x " + m.h : "";
        fs.classList.toggle("has", !!m);
      });
      var d = animDuration(); if (!dur.value || !dur.dataset.touched) dur.value = d ? Math.min(Math.round(d * 2) / 2, 15) || 1 : "";
      main.querySelector(".gz-gif").disabled = !d;
      main.querySelector(".gz-gif").title = d ? "" : "Ajoute un GIF ou une vidéo pour faire un GIF animé.";
    }
    form.addEventListener("input", function (e) {
      var k = e.target.dataset.k;
      if (k === "journal" && J[e.target.value].filter) { st.filter = J[e.target.value].filter; }
      if (k) { st[k] = e.target.value; if (k === "a1") form.querySelectorAll('[data-k="a1"]').forEach(function (x) { if (x !== e.target) x.value = st.a1; }); save(); if (k === "layout") syncForm(); }
      var fs = e.target.closest("[data-slot]");
      if (fs && e.target.dataset.v) view[fs.dataset.slot][e.target.dataset.v] = +e.target.value;
    });
    form.addEventListener("change", function (e) {
      if (e.target.dataset.auto) { st[e.target.dataset.auto] = e.target.checked; save(); if (e.target.dataset.auto === "autoNum") refreshNum(); syncForm(); return; }
      if (e.target.dataset.k === "journal") { reserved = null; refreshNum(); }
      if (e.target.matches("[data-logo]") && e.target.files[0]) { setLogo(e.target.files[0]); e.target.value = ""; return; }
      var fs = e.target.closest("[data-slot]");
      if (e.target.type === "file" && fs && e.target.files[0]) {
        var f = e.target.files[0], n = fs.dataset.slot;
        fs.querySelector(".gz-info").textContent = "Chargement...";
        loadMedia(f).then(function (m) {
          if (media[n] && media[n].kind === "video") media[n].el.pause();
          media[n] = m; view[n] = { zoom: 1, x: 50, y: 50 }; dur.dataset.touched = ""; syncForm();
        }).catch(function (err) { fs.querySelector(".gz-info").textContent = "Impossible de lire ce fichier (" + (err.message || err) + ")."; });
        e.target.value = "";
      }
      if (e.target.dataset.k === "layout" || e.target.dataset.k === "journal") syncForm();
    });
    form.addEventListener("click", function (e) {
      var fs = e.target.closest("[data-slot]");
      if (e.target.matches("[data-logo-clear]")) { try { localStorage.removeItem("rw-gazette-logo-" + st.journal); } catch (err) {} logos[st.journal] = null; logoVer++; return; }
      if (e.target.matches("[data-clear]") && fs) { var n = fs.dataset.slot; if (media[n] && media[n].kind === "video") media[n].el.pause(); media[n] = null; syncForm(); }
      if (e.target.matches(".gz-reset") && confirm("Remplacer les textes par ce modèle ? (le texte actuel sera perdu)")) { applyModel("paroles"); syncForm(); }
    });
    dur.oninput = function () { dur.dataset.touched = "1"; };

    // Numero : le serveur garde le dernier numero telecharge de chaque journal ; le suivant est propose.
    var reserved = null, numInfo = main.querySelector(".gz-numinfo");
    function call(take) {
      var S = window.RWStaff, ses = S && S.session();
      if (!ses) return Promise.reject(new Error("Connexion requise."));
      return S.rpc("rw_gazette_number", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret, p_journal: st.journal, p_take: !!take });
    }
    function refreshNum() {
      if (!st.autoNum) { numInfo.textContent = ""; return; }
      if (reserved && reserved.j === st.journal) { setNum(reserved.n); numInfo.textContent = "Numéro n°" + reserved.n + " réservé pour cette gazette. "; addNext(); return; }
      numInfo.textContent = "Recherche du prochain numéro...";
      call(false).then(function (r) { setNum(r.last + 1); numInfo.textContent = "Prochain numéro : n°" + (r.last + 1) + " (réservé au premier téléchargement)."; })
        .catch(function (e) { numInfo.textContent = "Numéro automatique indisponible (" + e.message + "). Remplis-le à la main."; });
    }
    function setNum(n) { st.num = "n°" + n; save(); var f = form.querySelector('[data-k="num"]'); if (f) f.value = st.num; }
    function addNext() {
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Préparer le numéro suivant";
      b.onclick = function () { reserved = null; refreshNum(); }; numInfo.appendChild(b);
    }
    function reserve() { // au telechargement : prend le numero (une seule fois par gazette)
      if (!st.autoNum || (reserved && reserved.j === st.journal)) return Promise.resolve();
      return call(true).then(function (r) { reserved = { j: st.journal, n: r.last }; setNum(r.last); refreshNum(); })
        .catch(function (e) { numInfo.textContent = "Numéro non réservé (" + e.message + ")."; });
    }

    var busy = false;
    function loop() { // apercu anime
      if (me !== running || !document.body.contains(cv)) return;
      if (!busy) render(g, performance.now() / 1000, 1, true);
      requestAnimationFrame(loop);
    }
    function fileName(ext) { return (J[st.journal].name + " " + (st.num || "")).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + ext; }
    function download(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    function mo(b) { return (b / 1024 / 1024).toFixed(1).replace(".", ",") + " Mo"; }
    main.querySelector(".gz-png").onclick = function () {
      reserve().then(function () {
        var c = canvas(W * 2, H * 2); render(c.getContext("2d"), performance.now() / 1000, 2, false);
        c.toBlob(function (b) { download(b, fileName("png")); msg.textContent = "PNG téléchargé (" + mo(b.size) + ")."; }, "image/png");
      });
    };
    main.querySelector(".gz-gif").onclick = function () {
      if (busy) return;
      var fps = +main.querySelector(".gz-fps").value, d = Math.max(1, Math.min(15, +dur.value || animDuration() || 3));
      var tries = [{ scale: 1, fps: fps }, { scale: 1, fps: Math.min(fps, 8) }, { scale: 0.85, fps: 8 }, { scale: 0.7, fps: 8 }, { scale: 0.7, fps: 6 }];
      busy = true; bar.hidden = false; var btns = main.querySelectorAll(".gz-btns button"); btns.forEach(function (b) { b.disabled = true; });
      function attempt(i) {
        var o = tries[i]; msg.textContent = i ? "Fichier trop lourd pour Discord, nouvel essai plus léger..." : "Création du GIF...";
        return encodeGif({ scale: o.scale, fps: o.fps, dur: d }, function (p) { bar.firstChild.style.width = Math.round(p * 100) + "%"; }).then(function (blob) {
          if (blob.size > LIMIT && i < tries.length - 1) return attempt(i + 1);
          download(blob, fileName("gif"));
          msg.textContent = "GIF téléchargé : " + mo(blob.size) + ", " + Math.round(W * o.scale) + " x " + Math.round(H * o.scale) + " px, " + o.fps + " images/s." +
            (blob.size > LIMIT ? " Attention : plus de 10 Mo, Discord sans Nitro le refusera. Réduis la durée." : " Prêt pour Discord.");
        });
      }
      reserve().then(function () { return attempt(0); }).catch(function (err) { msg.textContent = "Erreur : " + (err.message || err); }).then(function () {
        busy = false; bar.hidden = true; btns.forEach(function (b) { b.disabled = false; }); syncForm();
        Object.keys(media).forEach(function (n) { if (media[n] && media[n].kind === "video") media[n].el.play().catch(function () {}); });
      });
    };
    syncForm(); refreshNum();
    Promise.all(FONTS.map(function (f) { return document.fonts.load(f).catch(function () {}); })).then(function () { staticCache.key = ""; });
    loop();
  }

  window.RWGazette = { page: page, _test: { removeBackground: removeBackground, st: st, media: media, view: view, render: render, encodeGif: encodeGif, loadMedia: loadMedia, W: W, H: H } };
})();
