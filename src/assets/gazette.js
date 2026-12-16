// Ravenwood - Atelier Gazette (#/atelier) : creation d'une page de journal a poster sur Discord.
// Tout se passe dans le navigateur : les images ne sont envoyees nulle part.
// Rendu sur <canvas> (memes fonctions pour l'apercu et l'export), export PNG ou GIF anime
// (encodeur GIF maison : palette par coupe mediane, seules les zones animees sont reecrites).
(function () {
  "use strict";
  var W = 720, H = 1080, M = 26;
  function setDims() { var wide = st && st.layout === "large"; W = wide ? 1200 : 720; H = wide ? 675 : 1080; }
  var loopLen = 2; // periode des effets animes (baguettes, film), ajustee a la duree du GIF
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
  // Format large (paysage, trois colonnes) : typographie propre a chaque journal.
  var WIDE = {
    gothique: { mast: '"UnifrakturMaguntia", serif', mastW: "", head: '"Grenze Gotisch", serif', headS: "700", sub: '"IM Fell English", serif', subS: "italic",
      body: '"Special Elite", monospace', small: '"Special Elite", monospace', smallS: "", cap: '"UnifrakturMaguntia", serif', upper: true },
    sorcier: { mast: '"Abril Fatface", serif', mastW: "", head: '"Ultra", serif', headS: "", sub: '"Old Standard TT", serif', subS: "italic",
      body: '"Old Standard TT", serif', small: '"Oswald", sans-serif', smallS: "500", cap: '"Ultra", serif', upper: true },
    poudlard: { mast: '"Cormorant Garamond", serif', mastW: "600", head: '"Cormorant Garamond", serif', headS: "italic 700", sub: '"Cormorant Garamond", serif', subS: "italic 600",
      body: '"EB Garamond", serif', small: '"Cormorant Garamond", serif', smallS: "700", cap: '"Cormorant Garamond", serif', upper: true }
  };
  var FONTS = ['72px "UnifrakturMaguntia"', '700 40px "Grenze Gotisch"', '80px "Abril Fatface"', '40px "Ultra"', '700 20px "Oswald"', '18px "Old Standard TT"', '700 18px "Old Standard TT"',
    'italic 30px "Old Standard TT"', '18px "Special Elite"', '40px "Cinzel Decorative"', '700 30px "Cinzel"', '18px "IM Fell English"',
    'italic 18px "IM Fell English"', '600 40px "Cormorant Garamond"', 'italic 700 40px "Cormorant Garamond"', 'italic 600 20px "Cormorant Garamond"',
    '700 14px "Cormorant Garamond"', '16px "EB Garamond"', '600 16px "EB Garamond"'];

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
    num: "n°1", edition: "Édition de la Gazette", date: "", autoDate: true, autoNum: true,
    name_gothique: "", name_sorcier: "", name_poudlard: "", // nom du journal (vide = nom par defaut)
    // Avis de recherche
    r_name: "Le voleur de la réserve de Potions",
    r_desc: "Recherché pour le vol de plusieurs ingrédients rares dans la réserve du maître des Potions. Signalement : cape sombre, gants en peau de dragon, une odeur de soufre sur son passage. **Ne pas approcher seul.**",
    r_reward: "Récompense : 50 Gallions",
    // Breves
    br1t: "Quidditch : Serdaigle l'emporte", br1: "Au terme d'un match serré, l'attrapeur de Serdaigle a saisi le Vif d'or sous une pluie battante. Les supporters ont fêté la victoire jusqu'au couvre-feu.",
    br2t: "La bibliothèque prolonge ses horaires", br2: "En période d'examens, la bibliothèque restera ouverte jusqu'à 22 h. La Réserve demeure interdite sans autorisation signée.",
    br3t: "Un hibou égaré dans la Grande Salle", br3: "Un hibou postal a survolé les tables pendant tout le dîner avant de retrouver son destinataire, un élève de première année.",
    br4t: "Rappel : couvre-feu à 21 h", br4: "Tout élève surpris dans les couloirs après le couvre-feu fera perdre des points à sa maison.",
    // Interview
    iv_caption: "Le professeur de Botanique, dans les serres.",
    iv_intro: "Rencontre avec le professeur de Botanique, qui ouvre pour la première fois les portes de la serre numéro trois aux lecteurs de la Gazette.",
    // Format large (trois colonnes)
    w_motto: "« Les nouvelles du château, à l'encre encore fraîche. »", w_page: "page 1",
    w_t1: "Le lac noir a gelé en une seule nuit",
    w_a1: "Les élèves matinaux ont eu la surprise de découvrir, ce lundi, le lac noir entièrement pris par la glace. La veille encore, le calmar géant se prélassait au soleil.\n\nSelon le garde-chasse, aucun hiver ne fige une telle étendue d'eau en quelques heures. Plusieurs témoins affirment avoir aperçu une lueur bleutée au-dessus de l'eau peu après minuit.\n\nEn attendant d'en savoir plus, l'accès à la rive est interdit. Les amateurs de patinage sont priés de patienter.",
    w_cap2: "La rive du lac noir au petit matin.",
    w_t2: "Bal d'hiver : les préparatifs commencent",
    w_a2: "La Grande Salle se pare déjà de ses décorations d'hiver. Douze sapins ont été acheminés depuis la forêt, et les fantômes du château ont promis de se tenir à l'écart des danseurs.\n\nLes élèves à partir de la quatrième année pourront y assister. Les plus jeunes seront conviés, sur invitation, par un élève plus âgé.\n\nL'orchestre n'a pas encore été annoncé, mais la rumeur parle d'un groupe venu de Pré-au-Lard. La rédaction ouvrira bientôt un sondage : quelle chanson pour la première danse ?",
    w_cap1: "La Grande Salle, en pleins préparatifs.",
    w_a3: "Votre gazette a besoin de vous ! La rédaction recherche des plumes pour couvrir les matchs de Quidditch, les cours et la vie des maisons.\n\nLes candidatures se déposent à la volière, à l'attention de la rédaction. Les articles anonymes sont acceptés, à condition de rester respectueux.\n\nProchain numéro : la semaine prochaine, si les hiboux le permettent.",
    w_foot: "Météo : ciel gris, risque de neige ✦ Rédaction : la Gazette de Poudlard",
    iv_qa: "**Gazette :** Quelle est la plante la plus dangereuse de vos serres ?\n**Professeur :** La Mandragore, sans hésiter. Son cri peut assommer un élève distrait.\n**Gazette :** Un conseil pour les premières années ?\n**Professeur :** Toujours porter ses cache-oreilles, et ne jamais tourner le dos au Filet du Diable.\n**Gazette :** Votre plus beau souvenir ?\n**Professeur :** Le jour où un élève timide a sauvé toute une portée de Bubobulbs."
  };
  (function () { var m = MODELES.paroles; for (var k in m) if (k !== "label") DEF[k] = m[k]; })();
  function applyModel(name) { var m = MODELES[name]; if (!m) return; for (var k in m) if (k !== "label") st[k] = m[k]; save(); }
  var st = load();
  var media = { main: null, side: null };
  var logos = { sorcier: null, poudlard: null }, logoVer = 0;
  var logoAnim = {}, logoBox = null, curJ = "", syncHook = null; // logo GIF : garde en memoire, dessine a chaque image
  var slotSel = ""; // emplacement d'image selectionne (gizmo de cadrage)
  var decos = [], decoSel = -1; // decorations (GIF / images) posees sur la page, decoration selectionnee (gizmo)
  function decoBox(d) { var w = W * d.size / 100; return { cx: W * d.x / 100, cy: H * d.y / 100, w: w, h: w * d.m.h / d.m.w, r: d.rot || 0 }; }  // logo importe (garde dans le navigateur)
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
  function jn(s) { var v = s["name_" + s.journal]; return v && String(v).trim() ? String(v).trim() : J[s.journal].name; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; }

  /* ---------- Papier vieilli (genere une fois par journal et par echelle) ---------- */
  var paperCache = {};
  function tornPath(r) { // contour de parchemin dechire
    var x0 = 16, y0 = 12, x1 = W - 16, y1 = H - 13, pts = [], k;
    function j(a) { return (r() - 0.5) * a + (r() < 0.08 ? (r() - 0.5) * 9 : 0); }
    for (k = x0; k < x1; k += 7) pts.push([k, y0 + j(6)]);
    for (k = y0; k < y1; k += 7) pts.push([x1 + j(6), k]);
    for (k = x1; k > x0; k -= 7) pts.push([k, y1 + j(6)]);
    for (k = y1; k > y0; k -= 7) pts.push([x0 + j(6), k]);
    var path = new Path2D(); path.moveTo(pts[0][0], pts[0][1]); pts.forEach(function (q) { path.lineTo(q[0], q[1]); }); path.closePath();
    return path;
  }
  function wood(g, r) { // fond de bois sombre
    g.fillStyle = "#24170f"; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 260; i++) {
      var y = r() * H, a = 0.03 + r() * 0.09, amp = 1 + r() * 4, ph = r() * 6;
      g.strokeStyle = r() < 0.5 ? "rgba(0,0,0," + a + ")" : "rgba(120,80,45," + a + ")"; g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath(); for (var x = 0; x <= W; x += 20) { var yy = y + Math.sin(x / 140 + ph) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
    }
  }
  function paper(jn, s) {
    var key = jn + s + "|" + W;
    if (paperCache[key]) return paperCache[key];
    var j = J[jn], c = canvas(W * s, H * s), g = c.getContext("2d"), r = rng(7), wide = W > H, torn = null;
    g.scale(s, s);
    if (wide) {
      wood(g, r); torn = tornPath(r);
      g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 14; g.shadowOffsetY = 3; g.fillStyle = j.paper; g.fill(torn); g.restore();
      g.save(); g.clip(torn);
    }
    g.fillStyle = j.paper; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 70; i++) { // taches et nuances
      var x = r() * W, y = r() * H, rad = 30 + r() * 160, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(120,85,40," + (0.025 + r() * 0.05) + ")"); gr.addColorStop(1, "rgba(120,85,40,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    var big = Math.max(W, H), v = g.createRadialGradient(W / 2, H / 2, big * 0.32, W / 2, H / 2, big * 0.7); // bords brunis
    v.addColorStop(0, "rgba(90,60,25,0)"); v.addColorStop(1, "rgba(90,60,25,.38)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (wide) { // bord brule
      g.strokeStyle = "rgba(70,40,15,.55)"; g.lineWidth = 9; g.filter = "blur(4px)"; g.stroke(torn); g.filter = "none";
      g.strokeStyle = "rgba(50,28,10,.8)"; g.lineWidth = 1.6; g.stroke(torn); g.restore();
    }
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
      if (r.w.indexOf("\n") >= 0) { lines.push(line); for (var nl = r.w.split("\n").length - 2; nl > 0; nl--) lines.push([]); line = []; lw = 0; return; }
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
  function capInfo(text, size, lh, on, g, font) {
    var m = on && /^(\s*(?:\*\*|__)*)([A-Za-zÀ-ÖØ-öø-ÿ])/.exec(text || "");
    if (!m) return null;
    if (on === "plain") {
      var fs = (2 * lh + size * 0.72) / 0.68; g.font = "600 " + fs + "px " + font;
      return { plain: true, letter: m[2].toUpperCase(), rest: m[1] + text.slice(m[0].length), w: g.measureText(m[2].toUpperCase()).width + size * 0.4, fs: fs, lines: 3 };
    }
    var hgt = lh * 2 + size * 0.15;
    return { letter: m[2].toUpperCase(), rest: m[1] + text.slice(m[0].length), w: hgt + 6, h: hgt, lines: 2 };
  }
  function drawCap(g, cap, x, y, ink, font, base, lh) {
    if (cap.plain) { g.fillStyle = ink; g.font = "600 " + cap.fs + "px " + font; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(cap.letter, x, base + 2 * lh); return; }
    g.save(); g.strokeStyle = ink; g.lineWidth = 1.6; g.strokeRect(x + 0.5, y + 1, cap.h - 1, cap.h - 1);
    g.lineWidth = 0.7; g.strokeRect(x + 3.5, y + 4, cap.h - 7, cap.h - 7);
    g.fillStyle = ink; g.font = Math.round(cap.h * 0.74) + "px " + font; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillText(cap.letter, x + cap.h / 2, y + cap.h * 0.8); g.restore();
  }
  function block(g, text, box, o) {
    var size = o.max, lines, lh, cap;
    for (; size >= o.min; size -= 0.5) {
      lh = size * (o.lh || 1.3); cap = capInfo(text, size, lh, o.cap, g, o.capFont);
      lines = wrap(g, cap ? cap.rest : text, cap ? function (i) { return i < cap.lines ? box.w - cap.w : box.w; } : box.w,
        (o.style || "") + " " + size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null);
      if (lines.length * lh <= box.h) break;
    }
    var maxL = Math.floor(box.h / lh); if (lines.length > maxL) lines = lines.slice(0, maxL);
    g.textBaseline = "alphabetic";
    var y0 = box.y + size * 0.95 + (o.vcenter ? (box.h - lines.length * lh) / 2 : 0);
    if (cap) drawCap(g, cap, box.x, box.y + 1, o.ink, o.capFont, y0, lh);
    drawLines(g, lines, box.x, y0, lh, size, (o.style || "") + " " + size + "px " + o.font, o.bold ? "700 " + size + "px " + o.font : null,
      o.ink, o.align, box.w, o.fakeBold, cap ? function (i) { return i < cap.lines ? cap.w : 0; } : null);
    return lines.length * lh;
  }
  function flowColumns(g, text, cols, o) { // texte qui continue d'une colonne a l'autre
    var size = o.max, lines, lh, per, cap, f, total;
    for (; size >= o.min; size -= 0.5) {
      lh = size * (o.lh || 1.3); per = cols.map(function (c) { return Math.floor(c.h / lh); }); total = per.reduce(function (a, b) { return a + b; }, 0);
      cap = capInfo(text, size, lh, o.cap, g, o.capFont); f = (o.style || "") + " " + size + "px " + o.font;
      lines = wrap(g, cap ? cap.rest : text, cap ? function (i) { return i < cap.lines ? cols[0].w - cap.w : cols[0].w; } : cols[0].w,
        f, o.bold ? "700 " + size + "px " + o.font : null);
      if (lines.length <= total) break;
    }
    if (cap) drawCap(g, cap, cols[0].x, cols[0].y + 1, o.ink, o.capFont, cols[0].y + size * 0.95, lh);
    var from = 0;
    cols.forEach(function (c, i) {
      var part = lines.slice(from, from + per[i]); from += per[i];
      while (i > 0 && part.length && !part[0].length) part.shift(); // pas de ligne vide en haut de colonne
      drawLines(g, part, c.x, c.y + size * 0.95, lh, size, f, o.bold ? "700 " + size + "px " + o.font : null,
        o.ink, "left", c.w, o.fakeBold, cap && i === 0 ? function (k) { return k < cap.lines ? cap.w : 0; } : null);
    });
  }

  /* ---------- Mises en page ---------- */
  function slots(s) {
    switch (s.layout) {
      case "une": return { main: { x: M, y: 392, w: 446, h: 298 }, side: { x: 247, y: 730, w: 226, h: 268 } };
      case "recherche": return { main: { x: 170, y: 398, w: 380, h: 366 } };
      case "breves": return { main: { x: M, y: 392, w: 322, h: 226 } };
      case "interview": return { main: { x: 424, y: 392, w: W - M - 424, h: 332 } };
      case "large": return { main: { x: 900, y: 226, w: 250, h: 166 }, side: { x: 272, y: 436, w: 198, h: 142 } };
      default: return { main: { x: M, y: 392, w: W - 2 * M, h: 366 } };
    }
  }
  function rule(g, y, ink, dbl) { g.fillStyle = ink; g.fillRect(M, y, W - 2 * M, 1.6); if (dbl) g.fillRect(M, y + 4, W - 2 * M, 0.8); }
  function vrule(g, x, y1, y2, ink) { g.fillStyle = ink; g.fillRect(x, y1, 1.2, y2 - y1); }

  // Baguette (dessinee) : de la poignee (bx, by) vers la pointe (tx, ty).
  function wand(g, bx, by, tx, ty) {
    var len = Math.hypot(tx - bx, ty - by);
    g.save(); g.translate(bx, by); g.rotate(Math.atan2(ty - by, tx - bx));
    g.shadowColor = "rgba(40,20,5,.45)"; g.shadowBlur = 4; g.shadowOffsetY = 3;
    var gr = g.createLinearGradient(0, -5, 0, 5); gr.addColorStop(0, "#8a6038"); gr.addColorStop(0.45, "#5a3a20"); gr.addColorStop(1, "#2e1c0e");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(len * 0.3, -4); g.lineTo(len, -1.2); g.lineTo(len, 1.2); g.lineTo(len * 0.3, 4); g.lineTo(0, 5); g.closePath(); g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#24150a"; g.beginPath(); g.ellipse(0, 0, 4, 6, 0, 0, 7); g.fill();
    [len * 0.07, len * 0.29].forEach(function (x) { g.fillStyle = "#b08a52"; g.fillRect(x - 2, -5.2, 4, 10.4); g.fillStyle = "#3a2410"; g.fillRect(x + 2, -5, 1, 10); });
    g.strokeStyle = "rgba(30,15,5,.6)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(len * 0.3, -4); g.lineTo(len, -1.2); g.moveTo(len * 0.3, 4); g.lineTo(len, 1.2); g.stroke();
    g.restore();
  }
  var wandTips = [];
  function wandGlow(g, t) { // lueur animee au bout des baguettes
    wandTips.forEach(function (p, i) {
      var a = 2 * Math.PI * t / loopLen + i * Math.PI, k = 0.5 + 0.5 * Math.sin(a), rad = 9 + 7 * k;
      var gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 1.8);
      gr.addColorStop(0, "rgba(255,250,225," + (0.75 + 0.25 * k) + ")"); gr.addColorStop(0.35, "rgba(255,214,120," + (0.35 + 0.3 * k) + ")"); gr.addColorStop(1, "rgba(255,200,90,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], rad * 1.8, 0, 7); g.fill();
      for (var n = 0; n < 3; n++) {
        var b = a + n * 2.1, d = 10 + 8 * (0.5 + 0.5 * Math.sin(b * 1.5 + n));
        g.fillStyle = "rgba(255,226,140," + (0.5 + 0.5 * Math.sin(b + n)) + ")"; star(g, p[0] + Math.cos(b) * d, p[1] + Math.sin(b) * d, 2.5 + 1.5 * k);
      }
    });
  }
  function drawWide(g, s, sc) {
    var j = J[s.journal], w = WIDE[s.journal], ink = j.ink, X0 = 50, X1 = W - 50;
    function hr(x1, x2, y, dbl) { g.fillStyle = ink; g.fillRect(x1, y, x2 - x1, 1.4); if (dbl) g.fillRect(x1, y + 4, x2 - x1, 0.8); }
    function caption(text, cx, y) { g.font = "italic 11px " + w.sub; g.fillStyle = rgba(ink, 0.8); g.textAlign = "center"; g.fillText(text || "", cx, y); g.textAlign = "left"; }
    g.drawImage(paper(s.journal, sc), 0, 0, W, H);
    // titre, encadre par deux baguettes
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    var size = 48; do { g.font = (w.mastW ? w.mastW + " " : "") + size + "px " + w.mast; size--; } while (g.measureText(jn(s)).width > 440 && size > 20);
    var tw = g.measureText(jn(s)).width; g.fillStyle = ink; g.fillText(jn(s), W / 2, 86);
    wandTips = [[W / 2 - tw / 2 - 28, 58], [W / 2 + tw / 2 + 28, 58]];
    wand(g, wandTips[0][0] - 150, 104, wandTips[0][0], wandTips[0][1]); wand(g, wandTips[1][0] + 150, 104, wandTips[1][0], wandTips[1][1]);
    g.font = "italic 18px " + w.sub; g.fillText(s.w_motto || "", W / 2, 114);
    // encadre du numero (et logo a gauche)
    g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(X1 - 150, 34, 150, 70); g.lineWidth = 0.6; g.strokeRect(X1 - 146, 38, 142, 62);
    g.font = (w.smallS ? w.smallS + " " : "") + "17px " + w.small; g.fillText((s.num || "").replace(/^n°\s*/i, "N° "), X1 - 75, 66);
    g.font = (w.smallS ? w.smallS + " " : "") + "12px " + w.small; g.fillText((s.w_page || "").toUpperCase(), X1 - 75, 86);
    if (logos[s.journal]) drawLogo(g, logos[s.journal], X0, 26, 150, 84);
    // date
    hr(X0, X1, 128, true);
    g.font = (w.smallS ? w.smallS + " " : "") + "13px " + w.small; g.fillStyle = ink;
    var ds = (s.date || "").toUpperCase(), dw = g.measureText(ds).width; g.fillText(ds, W / 2, 150);
    star(g, W / 2 - dw / 2 - 14, 146, 5); star(g, W / 2 + dw / 2 + 14, 146, 5);
    hr(X0, X1, 160, false);
    // gros titre
    g.textAlign = "left";
    block(g, w.upper ? (s.headline || "").toUpperCase() : s.headline, { x: X0 + 30, y: 166, w: X1 - X0 - 60, h: 52 },
      { font: w.head, style: w.headS, max: 40, min: 16, lh: 1.05, ink: ink, align: "center", vcenter: true });
    var body = { font: w.body, max: 15, min: 9, lh: 1.32, ink: ink, bold: true, fakeBold: s.journal === "gothique", cap: "plain", capFont: w.cap };
    var subt = { font: w.sub, style: w.subS, max: 20, min: 11, lh: 1.05, ink: ink, vcenter: true };
    // article 1 (deux colonnes, image en bas de la seconde)
    block(g, s.w_t1, { x: X0, y: 226, w: 420, h: 26 }, subt);
    flowColumns(g, s.w_a1, [{ x: X0 + 2, y: 258, w: 198, h: 334 }, { x: 272, y: 258, w: 198, h: 170 }], body);
    caption(s.w_cap2, 371, 592);
    g.fillStyle = ink; g.fillRect(484, 226, 1, 366);
    // article 2 (deux colonnes)
    block(g, s.w_t2, { x: 498, y: 226, w: 386, h: 26 }, subt);
    flowColumns(g, s.w_a2, [{ x: 500, y: 258, w: 182, h: 334 }, { x: 702, y: 258, w: 182, h: 334 }], body);
    // article 3 (sous l'image principale)
    caption(s.w_cap1, 1025, 406);
    block(g, s.w_a3, { x: 900, y: 416, w: 250, h: 176 }, body);
    // pied de page
    hr(X0, X1, 604, true);
    g.font = (w.smallS ? w.smallS + " " : "") + "13px " + w.small; g.fillStyle = ink; g.textAlign = "center";
    g.fillText((s.w_foot || "").toUpperCase(), W / 2, 632); g.textAlign = "left";
  }

  // Partie fixe de la page (papier, en-tete, textes) : redessinee seulement quand le texte change.
  function drawStatic(g, s, sc) {
    curJ = s.journal; logoBox = null;
    if (s.layout === "large") return drawWide(g, s, sc);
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
      fitFont(g, jn(s), j.mast, 84, W - 2 * M - 16);
      g.fillStyle = rgba(ink, 0.22); g.fillText(jn(s), W / 2 + 2, 190 + 2); g.fillStyle = ink; g.fillText(jn(s), W / 2, 190);
      divider(g, W / 2, 208, 140, ink);
    } else if (j.emblem === "owl") {
      ear(g, s.earL, M + 18, j); ear(g, s.earR, W - M - 168, j);
      if (logo) drawLogo(g, logo, W / 2 - 100, 10, 200, 92);
      else {
        g.save(); g.translate(W / 2, 58); g.scale(0.62, 0.62); g.translate(-W / 2, -58); owl(g, W / 2, 58, ink, j.paper); g.restore();
        crescent(g, 214, 40, 9, ink); crescent(g, W - 214, 40, 9, ink);
        [[236, 82, 4], [W - 236, 82, 4]].forEach(function (p) { star(g, p[0], p[1], p[2]); });
      }
      masthead(g, j, 204, s);
    } else {
      if (logo) drawLogo(g, logo, W / 2 - 110, 8, 220, 116);
      else {
        crest(g, W / 2, 72, ink, acc, j.paper);
        [[110, 46, 6], [W - 110, 46, 6], [150, 96, 4], [W - 150, 96, 4]].forEach(function (p) { star(g, p[0], p[1], p[2]); });
      }
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      fitFont(g, jn(s), j.mast, 52, W - 2 * M - 30);
      g.fillStyle = rgba(acc, 0.3); g.fillText(jn(s), W / 2 + 2, 172 + 2); g.fillStyle = ink; g.fillText(jn(s), W / 2, 172);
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
    } else if (s.layout === "recherche") {
      // cadre d'affiche autour du portrait
      g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(156, 384, 408, 394); g.lineWidth = 1; g.strokeRect(162, 390, 396, 382);
      corner(g, 150, 378, 1, 1, 0.9, ink); corner(g, 570, 378, -1, 1, 0.9, ink); corner(g, 150, 784, 1, -1, 0.9, ink); corner(g, 570, 784, -1, -1, 0.9, ink);
      g.fillStyle = ink; star(g, 112, 580, 9); star(g, W - 112, 580, 9);
      block(g, j.upper ? (s.r_name || "").toUpperCase() : s.r_name, { x: M + 20, y: 792, w: W - 2 * M - 40, h: 58 },
        { font: j.head, max: 34, min: 14, lh: 1.08, ink: j.journal === "poudlard" ? acc : ink, align: "center", bold: j.headBold, vcenter: true });
      block(g, s.r_desc, { x: M + 40, y: 856, w: W - 2 * M - 80, h: 92 }, { font: j.body, max: 17, min: 10, lh: 1.28, ink: ink, bold: j.bodyBold, fakeBold: !j.bodyBold, align: "center", vcenter: true });
      g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(150, 954, W - 300, 48); g.lineWidth = 0.8; g.strokeRect(155, 959, W - 310, 38);
      block(g, (s.r_reward || "").toUpperCase(), { x: 164, y: 960, w: W - 328, h: 36 }, { font: j.title, max: 22, min: 10, lh: 1.05, ink: j.journal === "poudlard" ? acc : ink, align: "center", bold: true, vcenter: true });
    } else if (s.layout === "breves") {
      vrule(g, 360, 392, 1000, ink);
      colTitleAt(g, s.br1t, M, 356, 630, j);
      block(g, s.br1, { x: M + 2, y: 704, w: 356 - M - 12, h: 296 }, body);
      [["br2t", "br2", 392], ["br3t", "br3", 598], ["br4t", "br4", 804]].forEach(function (b, i) {
        if (i) { g.fillStyle = ink; g.fillRect(372, b[2] - 6, W - M - 372, 1.2); }
        colTitleAt(g, s[b[0]], 366, W - M, b[2], j);
        block(g, s[b[1]], { x: 376, y: b[2] + 74, w: W - M - 380, h: 120 }, body);
      });
    } else if (s.layout === "interview") {
      vrule(g, 412, 392, 750, ink);
      block(g, s.iv_intro, { x: M + 2, y: 394, w: 412 - M - 14, h: 352 }, Object.assign({}, body, { max: 27, lh: 1.35, vcenter: true }));
      g.font = 'italic 14px "IM Fell English", serif'; g.fillStyle = ink; g.textAlign = "center";
      g.fillText(s.iv_caption || "", 424 + (W - M - 424) / 2, 742); g.textAlign = "left";
      rule(g, 756, ink, true);
      vrule(g, W / 2, 772, 1000, ink);
      flowColumns(g, s.iv_qa, [{ x: M + 2, y: 772, w: W / 2 - M - 14, h: 228 }, { x: W / 2 + 12, y: 772, w: W / 2 - M - 14, h: 228 }], Object.assign({}, body, { cap: false, max: 17 }));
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
  function masthead(g, j, base, s) {
    var words = jn(s).split(" "), parts = [];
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
    if (logoAnim[curJ]) { logoBox = { x: x, y: y, w: w, h: h }; return; } // logo anime : dessine par render()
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
  function colTitle(g, text, x1, x2, j) { colTitleAt(g, text, x1, x2, 724, j); }
  function colTitleAt(g, text, x1, x2, y, j) {
    g.fillStyle = j.ink; g.fillRect(x1 + 4, y, x2 - x1 - 14, 1.2); g.fillRect(x1 + 4, y + 68, x2 - x1 - 14, 1.2);
    block(g, (text || "").toUpperCase(), { x: x1 + 6, y: y + 4, w: x2 - x1 - 18, h: 62 }, { font: j.title, max: j.upper ? 19 : 15, min: 10, lh: 1.12, ink: j.accent, align: "center", vcenter: true, bold: j.titleBold });
  }

  /* ---------- Medias (image fixe, GIF / WebP anime, video) ---------- */
  function loadMedia(file) { return loadMedia0(file).then(function (m) { m.file = file; return m; }); }
  function loadMedia0(file) {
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
  var FILTERS = { film: "grayscale(1) sepia(.65) contrast(1.12) brightness(.88)", sepia: "grayscale(1) sepia(.42) contrast(1.15) brightness(.98)", nb: "grayscale(1) contrast(1.22)", couleur: "saturate(.75) sepia(.18)" };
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
      if (s.filter === "film") {
        var fr = rng(Math.floor(t * 12) * 131 + Math.round(box.x)), n2 = fr() < 0.55 ? 1 : 2;
        g.fillStyle = "rgba(255,240,205," + (0.03 + fr() * 0.05) + ")"; g.fillRect(box.x, box.y, box.w, box.h);
        for (var q = 0; q < n2; q++) { g.fillStyle = "rgba(250,238,210," + (0.25 + fr() * 0.3) + ")"; g.fillRect(box.x + fr() * box.w, box.y, 0.8 + fr(), box.h); }
        for (q = 0; q < 4; q++) { g.fillStyle = "rgba(20,12,5," + (0.3 + fr() * 0.4) + ")"; g.beginPath(); g.arc(box.x + fr() * box.w, box.y + fr() * box.h, 0.6 + fr() * 1.4, 0, 7); g.fill(); }
      }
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
    setDims();
    var key = JSON.stringify(st) + "|" + sc + "|" + logoVer;
    if (staticCache.key !== key) {
      var c = staticCache.c && staticCache.c.width === W * sc && staticCache.c.height === H * sc ? staticCache.c : canvas(W * sc, H * sc), sg = c.getContext("2d");
      sg.setTransform(sc, 0, 0, sc, 0, 0); drawStatic(sg, st, sc); staticCache = { key: key, c: c };
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(staticCache.c, 0, 0);
    g.setTransform(sc, 0, 0, sc, 0, 0);
    var sl = slots(st);
    drawDecos(g, t, true);
    Object.keys(sl).forEach(function (n) { drawSlot(g, st, n, sl[n], t, sc, preview); });
    var lm = logoAnim[st.journal];
    if (lm && logoBox) {
      var b = logoBox, z = Math.min(b.w / lm.w, b.h / lm.h), dw = lm.w * z, dh = lm.h * z;
      g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(frameAt(lm, t), b.x + (b.w - dw) / 2, b.y + (b.h - dh) / 2, dw, dh); g.restore();
    }
    drawDecos(g, t, false);
    if (preview && slotSel && sl[slotSel] && media[slotSel] && decoSel < 0) drawSlotGizmo(g, sl[slotSel], gizK(g.canvas));
    if (preview && decos[decoSel]) drawGizmo(g, decoBox(decos[decoSel]), gizK(g.canvas));
    if (st.layout === "large") wandGlow(g, t);
  }
  // Gizmo (apercu seulement) : cadre, poignee de taille (coin), rotation (rond au-dessus), suppression (croix).
  function gizK(c) { var r = c.getBoundingClientRect(); return r.width ? W / r.width : 1; } // unites de page par pixel ecran
  function gizHandles(b, k) {
    return { size: [b.w / 2, b.h / 2], del: [b.w / 2, -b.h / 2], rot: [0, -b.h / 2 - 26 * k], rad: 9 * k };
  }
  function drawGizmo(g, b, k) {
    var H2 = gizHandles(b, k);
    g.save(); g.translate(b.cx, b.cy); g.rotate(b.r);
    g.lineWidth = 1.5 * k; g.strokeStyle = "#d8b465"; g.setLineDash([6 * k, 4 * k]); g.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); g.setLineDash([]);
    g.beginPath(); g.moveTo(0, -b.h / 2); g.lineTo(H2.rot[0], H2.rot[1]); g.stroke();
    function dot(pt, fill) { g.beginPath(); g.arc(pt[0], pt[1], H2.rad, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 1.5 * k; g.strokeStyle = "#2d1f14"; g.stroke(); }
    dot(H2.rot, "#f3dc9b"); dot(H2.size, "#f3dc9b"); dot(H2.del, "#9b2222");
    g.strokeStyle = "#fff"; g.lineWidth = 2 * k; var c = H2.rad * 0.45;
    g.beginPath(); g.moveTo(H2.del[0] - c, H2.del[1] - c); g.lineTo(H2.del[0] + c, H2.del[1] + c); g.moveTo(H2.del[0] + c, H2.del[1] - c); g.lineTo(H2.del[0] - c, H2.del[1] + c); g.stroke();
    g.beginPath(); g.arc(H2.rot[0], H2.rot[1], H2.rad * 0.5, -2.4, 1.6); g.strokeStyle = "#2d1f14"; g.lineWidth = 1.4 * k; g.stroke();
    g.restore();
  }
  function drawDecos(g, t, back) { // back : sous les images, l'encre du texte reste visible (multiplier)
    decos.forEach(function (d) {
      if (!!d.back !== back) return;
      var b = decoBox(d);
      g.save(); g.translate(b.cx, b.cy); g.rotate(b.r); g.globalAlpha = d.op / 100; if (d.mul || d.back) g.globalCompositeOperation = "multiply";
      g.drawImage(frameAt(d.m, t), -b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    });
  }
  function zoomHandle(b, k) { return [b.x + b.w - 16 * k, b.y + b.h - 16 * k]; }
  function drawSlotGizmo(g, b, k) {
    var z = zoomHandle(b, k);
    g.save(); g.lineWidth = 2 * k; g.strokeStyle = "#d8b465"; g.setLineDash([7 * k, 5 * k]); g.strokeRect(b.x + 3 * k, b.y + 3 * k, b.w - 6 * k, b.h - 6 * k); g.setLineDash([]);
    g.beginPath(); g.arc(z[0], z[1], 10 * k, 0, 7); g.fillStyle = "#f3dc9b"; g.fill(); g.strokeStyle = "#2d1f14"; g.lineWidth = 1.5 * k; g.stroke();
    g.beginPath(); g.arc(z[0] - 1.5 * k, z[1] - 1.5 * k, 4.5 * k, 0, 7); g.moveTo(z[0] + 1.8 * k, z[1] + 1.8 * k); g.lineTo(z[0] + 5.5 * k, z[1] + 5.5 * k); g.stroke();
    g.restore();
  }
  function local(b, px, py) { var dx = px - b.cx, dy = py - b.cy, c = Math.cos(b.r), s = Math.sin(b.r); return [dx * c + dy * s, -dx * s + dy * c]; }
  function animDuration() { // les baguettes et le filtre film animent la page meme avec des images fixes
    var d = 0, sl = slots(st), any = false;
    Object.keys(sl).forEach(function (n) { var m = media[n]; if (m) any = true; if (m && m.kind !== "image") d = Math.max(d, m.dur); });
    if (st.layout === "large" || (any && st.filter === "film")) d = Math.max(d, 2);
    var lm = logoAnim[st.journal]; if (lm) d = Math.max(d, lm.dur);
    decos.forEach(function (x) { if (x.m.kind !== "image") d = Math.max(d, x.m.dur); });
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
  /* ---------- Brouillons (IndexedDB, dans le navigateur) ---------- */
  function idb() {
    return new Promise(function (ok, ko) {
      if (!window.indexedDB) return ko(new Error("Brouillons indisponibles dans ce navigateur."));
      var r = indexedDB.open("rw-gazette", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("drafts", { keyPath: "id", autoIncrement: true }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); };
    });
  }
  function dbDo(mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (ok, ko) {
        var tr = db.transaction("drafts", mode), req = fn(tr.objectStore("drafts"));
        tr.oncomplete = function () { ok(req ? req.result : null); }; tr.onerror = function () { ko(tr.error || new Error("Enregistrement impossible (espace plein ?)")); };
      });
    });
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
    setDims(); loopLen = opt.dur / Math.max(1, Math.round(opt.dur / 2)); // boucle sans saut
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
    }).then(function (b) { loopLen = 2; return b; }, function (e) { loopLen = 2; throw e; });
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
    var j0 = st.journal;
    logoAnim[j0] = null;
    if (window.ImageDecoder && /gif|webp|png/.test(file.type || "")) loadMedia(file).then(function (m) {
      if (m.kind === "anim") { logoAnim[j0] = m; logoVer++; if (syncHook) syncHook(); }
    }).catch(function () {});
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
      '<div class="gz-adj"><span class="gz-tip">Sur l\'aperçu : glisse l\'image pour la cadrer, molette ou rond du coin pour zoomer, double-clic pour recentrer.</span>' +
      '<button type="button" data-clear>Retirer</button></div></fieldset>';
  }
  function page(main) {
    running++;
    var me = running;
    main.innerHTML = '<div class="wrap wide gz"><div class="crumbs"><a href="#/">Portail</a> &rsaquo; Atelier Gazette</div>' +
      '<div class="hero"><h1>Atelier Gazette</h1><p>Compose une page de journal, puis télécharge-la pour Discord.</p><div class="ornament"></div></div>' +
      (window.RWStaff && window.RWStaff.tokenWarn ? window.RWStaff.tokenWarn() : "") +
      '<div class="gz-grid"><form class="gz-form" autocomplete="off">' +
      '<div class="gz-row"><label class="gz-f">Journal<select data-k="journal"><option value="gothique">La Gazette du Sorcier (gothique)</option><option value="sorcier">La Gazette du Sorcier (journal ancien)</option><option value="poudlard">La Gazette de Poudlard</option></select></label>' +
      '<label class="gz-f">Mise en page<select data-k="layout"><option value="une">Une (comme un journal)</option><option value="article">Article (grande image)</option><option value="recherche">Avis de recherche</option><option value="breves">Brèves (quatre nouvelles)</option><option value="interview">Interview</option><option value="large">Format large (trois colonnes)</option></select></label>' +
      '<label class="gz-f">Images<select data-k="filter"><option value="sepia">Vieillies (sépia)</option><option value="film">Film ancien (rayures)</option><option value="nb">Noir et blanc</option><option value="couleur">Couleurs passées</option></select></label></div>' +
      '<div class="gz-row">' + field("num", "Numéro", false, "n°3") + field("edition", "Édition", false) + field("date", "Date", false) + "</div>" +
      '<div class="gz-row gz-auto"><label><input type="checkbox" data-auto="autoNum"> Numéro automatique (partagé par toute la rédaction)</label>' +
      '<label><input type="checkbox" data-auto="autoDate"> Date du jour</label></div><p class="gz-info gz-numinfo"></p>' +
      '<fieldset class="gz-slot gz-drafts"><legend>Brouillons</legend>' +
      '<div class="gz-row"><button type="button" class="gz-dsave">Enregistrer le brouillon</button>' +
      '<label class="gz-f">Mes brouillons<select class="gz-dlist"></select></label><button type="button" class="gz-dopen">Ouvrir</button><button type="button" class="gz-ddel">Supprimer</button></div>' +
      '<div class="gz-info gz-dmsg">Gardés dans ce navigateur, images, GIF et décorations compris.</div></fieldset>' +
      '<fieldset class="gz-slot gz-logo"><legend>Logo du journal (facultatif)</legend>' +
      '<label class="gz-file"><input type="file" accept="image/*" data-logo><span>Importer mon logo</span></label> ' +
      '<button type="button" data-logo-clear>Remettre le logo par défaut</button>' +
      '<div class="gz-info">Remplace la chouette ou le blason. Gardé dans ce navigateur. Un PNG à fond transparent rend mieux. Un GIF animé est possible (il reste animé jusqu\'à la fermeture de la page, fixe ensuite).</div></fieldset>' +
      '<label class="gz-f">Nom du journal (vide = nom par défaut)<input data-k="jname" maxlength="60"></label>' +
      '<fieldset class="gz-slot gz-decos"><legend>Décorations animées (facultatif)</legend>' +
      '<label class="gz-file"><input type="file" accept="image/*" data-deco-add><span>Ajouter un GIF ou une image de décoration</span></label>' +
      '<div class="gz-deco-list"></div><div class="gz-info">Hiboux, étoiles, bougies... 4 au maximum. Sur l\'aperçu : glisse pour déplacer, rond du coin pour la taille, rond du haut pour tourner, croix rouge (ou touche Suppr) pour supprimer. Elles restent jusqu\'à la fermeture de la page.</div></fieldset>' +
      '<div class="gz-only-sorcier gz-row">' + field("earL", "Encadré à gauche du titre", false) + field("earR", "Encadré à droite du titre", false) + "</div>" +
      '<div data-show="une article recherche breves interview">' + field("bandeau", "Bandeau au-dessus du gros titre (facultatif)", false, "Exclusif, Édition spéciale...") + "</div>" +
      '<div data-show="large">' + field("w_motto", "Devise sous le titre", false) + field("w_page", "Encadré du numéro : deuxième ligne", false, "page 1") + "</div>" +
      field("headline", "Gros titre", true) +
      slotUi("main", "Image principale") +
      '<div data-show="large">' + field("w_cap1", "Légende de l'image principale (à droite)", false) + field("w_a3", "Article sous l'image principale", true) +
      field("w_t1", "Article 1 : titre", false) + field("w_a1", "Article 1 : texte (deux colonnes, saut de ligne double = paragraphe)", true) +
      slotUi("side", "Image de l'article 1") + field("w_cap2", "Légende de l'image de l'article 1", false) +
      field("w_t2", "Article 2 : titre", false) + field("w_a2", "Article 2 : texte (deux colonnes)", true) + field("w_foot", "Pied de page", false) + "</div>" +
      '<div data-show="une">' + field("a1", "Article à côté de l'image", true) + field("b1t", "Bas gauche : titre", false) + field("b1", "Bas gauche : texte", true) +
      slotUi("side", "Image du bas") + field("b2t", "Bas droite : titre", false) + field("b2", "Bas droite : texte", true) + "</div>" +
      '<div data-show="article">' + field("caption", "Légende de l'image", false) + field("a1", "Article (deux colonnes)", true) + "</div>" +
      '<div data-show="recherche">' + field("r_name", "Nom du sorcier recherché", false) + field("r_desc", "Signalement et motif", true) + field("r_reward", "Récompense", false) + "</div>" +
      '<div data-show="breves">' + field("br1t", "Brève 1 (sous l'image) : titre", false) + field("br1", "Brève 1 : texte", true) +
      field("br2t", "Brève 2 : titre", false) + field("br2", "Brève 2 : texte", true) + field("br3t", "Brève 3 : titre", false) + field("br3", "Brève 3 : texte", true) +
      field("br4t", "Brève 4 : titre", false) + field("br4", "Brève 4 : texte", true) + "</div>" +
      '<div data-show="interview">' + field("iv_caption", "Légende du portrait", false) + field("iv_intro", "Introduction (à côté du portrait)", true) +
      field("iv_qa", "Questions et réponses (une réplique par ligne, ex. **Gazette :** ... )", true) + "</div>" +
      '<p class="gz-help">Mise en forme : <code>**gras**</code> et <code>__souligné__</code>. Les textes trop longs sont réduits automatiquement. ' +
      "Les images restent sur ton ordinateur : rien n'est envoyé.</p>" +
      '<button type="button" class="gz-reset">Recommencer avec le modèle</button></form>' +
      '<div class="gz-side"><canvas class="gz-canvas" width="' + W + '" height="' + H + '"></canvas>' +
      '<div class="gz-export"><div class="gz-row"><label class="gz-f">Images / s<select class="gz-fps"><option>8</option><option selected>10</option><option>12</option><option>15</option></select></label>' +
      '<label class="gz-f">Durée (s)<input class="gz-dur" type="number" min="1" max="15" step="0.5"></label></div>' +
      '<div class="gz-btns"><button type="button" class="primary gz-gif">Télécharger le GIF animé</button><button type="button" class="gz-png">Télécharger en PNG</button></div>' +
      '<div class="gz-btns gz-hist"><button type="button" class="gz-undo" title="Ctrl+Z">&#8630; Annuler</button><button type="button" class="gz-redo" title="Ctrl+Y">&#8631; Rétablir</button></div>' +
      '<div class="gz-bar" hidden><span></span></div><p class="gz-msg" role="status"></p>' +
      '<div class="gz-game" hidden><h4>Publier dans le jeu</h4>' +
      '<p class="gz-help">Les joueurs reçoivent une notification et une lettre apportée par un hibou (boîte aux lettres du jeu) ; la gazette animée s’ouvre en plein écran avec /gazette. ' +
      'Elle apparaît en jeu 1 à 2 minutes après la publication (le temps que GitHub republie le site).</p>' +
      '<label class="gz-f gz-wide">Titre (notification et lettre)<input class="gz-gtitle" type="text" maxlength="200"></label>' +
      '<label class="gz-f gz-wide">Lignes de la lettre du hibou (une info par ligne, 10 au plus)<textarea class="gz-gticker" rows="3" maxlength="1700"></textarea></label>' +
      '<div class="gz-btns"><button type="button" class="primary gz-publish">Publier dans le jeu</button></div>' +
      '<div class="gz-row gz-sched"><label class="gz-f">Ou programmer pour le<input class="gz-gat" type="datetime-local"></label>' +
      '<div class="gz-btns"><button type="button" class="gz-schedule">Programmer</button></div></div>' +
      '<p class="gz-gmsg" role="status"></p>' +
      '<div class="gz-queue" hidden><p class="gz-help">Gazettes programmées :</p><ul class="gz-eds gz-qlist"></ul></div>' +
      '<div class="gz-admin" hidden><h4>Ministère : numéros et éditions</h4>' +
      '<div class="gz-row"><label class="gz-f">Numérotation<select class="gz-aj"><option value="sorcier">La Gazette du Sorcier (les deux styles)</option><option value="poudlard">La Gazette de Poudlard</option></select></label>' +
      '<label class="gz-f">Dernier numéro paru<input class="gz-alast" type="number" min="0" max="100000" step="1" value="0"></label></div>' +
      '<p class="gz-help">0 = la prochaine gazette sera le n°1.</p>' +
      '<div class="gz-btns"><button type="button" class="gz-aset">Fixer le numéro</button></div>' +
      '<label class="gz-f gz-wide">Webhook Discord (annonce de chaque gazette dans un salon)<input class="gz-hook" type="password" placeholder="https://discord.com/api/webhooks/..." autocomplete="off"></label>' +
      '<div class="gz-btns"><button type="button" class="gz-hookset">Enregistrer le webhook</button><button type="button" class="gz-hooktest">Tester</button><span class="gz-hookst gz-help"></span></div>' +
      '<p class="gz-help">Éditions publiées dans le jeu (la plus récente en haut) :</p><ul class="gz-eds gz-elist"></ul>' +
      '<p class="gz-amsg" role="status"></p></div></div></div></div></div></div>';
    var form = main.querySelector(".gz-form"), cv = main.querySelector(".gz-canvas"), g = cv.getContext("2d");
    var msg = main.querySelector(".gz-msg"), bar = main.querySelector(".gz-bar"), dur = main.querySelector(".gz-dur");

    function syncForm() {
      if (st.autoDate) st.date = today();
      form.querySelectorAll("[data-k]").forEach(function (el) { el.value = st[el.dataset.k] == null ? "" : st[el.dataset.k]; });
      var jf = form.querySelector('[data-k="jname"]'); jf.value = st["name_" + st.journal] || ""; jf.placeholder = J[st.journal].name;
      form.querySelectorAll("[data-auto]").forEach(function (el) { el.checked = !!st[el.dataset.auto]; });
      form.querySelector('[data-k="num"]').readOnly = !!st.autoNum; form.querySelector('[data-k="date"]').readOnly = !!st.autoDate;
      main.querySelector(".gz").dataset.layout = st.layout; main.querySelector(".gz").dataset.journal = st.journal;
      form.querySelectorAll("[data-show]").forEach(function (el) { el.hidden = el.dataset.show.split(" ").indexOf(st.layout) < 0; });
      form.querySelectorAll("[data-slot]").forEach(function (fs) {
        var n = fs.dataset.slot, v = view[n], m = media[n];
        fs.querySelectorAll("[data-v]").forEach(function (r) { r.value = v[r.dataset.v]; });
        fs.querySelector(".gz-info").textContent = m ? (m.kind === "image" ? "Image fixe" : (m.kind === "video" ? "Vidéo" : "Animation") + " de " + m.dur.toFixed(1) + " s") + " · " + m.w + " x " + m.h : "";
        fs.classList.toggle("has", !!m);
      });
      cv.style.touchAction = decos.length || media.main || media.side ? "none" : "";
      var d = animDuration(); if (!dur.value || !dur.dataset.touched) dur.value = d ? Math.min(Math.round(d * 2) / 2, 15) || 1 : "";
      main.querySelector(".gz-gif").disabled = !d;
      main.querySelector(".gz-gif").title = d ? "" : "Ajoute un GIF ou une vidéo pour faire un GIF animé.";
    }
    function decoUi() {
      var R = [["op", "Opacité", 10, 100]];
      cv.style.touchAction = decos.length ? "none" : ""; // gestes sur l'apercu seulement s'il y a des decorations
      form.querySelector(".gz-deco-list").innerHTML = decos.map(function (d, i) {
        return '<div class="gz-adj gz-deco' + (i === decoSel ? " on" : "") + '"><strong data-deco-pick="' + i + '">Déco ' + (i + 1) + (d.m.kind === "anim" ? " (animée)" : "") + "</strong>" +
          R.map(function (r) { return "<label>" + r[1] + '<input type="range" min="' + r[2] + '" max="' + r[3] + '" value="' + d[r[0]] + '" data-deco="' + i + '" data-dv="' + r[0] + '"></label>'; }).join("") +
          '<label><input type="checkbox" data-deco="' + i + '" data-dv="mul"' + (d.mul ? " checked" : "") + "> Fondre dans le papier</label>" +
          '<label><input type="checkbox" data-deco="' + i + '" data-dv="back"' + (d.back ? " checked" : "") + "> Derrière le texte et les images</label>" +
          '<button type="button" data-deco-up="' + i + '" title="Passer devant les autres décorations">Avancer</button><button type="button" data-deco-down="' + i + '" title="Passer derrière les autres décorations">Reculer</button>' +
          '<button type="button" data-deco-dup="' + i + '">Dupliquer</button><button type="button" data-deco-del="' + i + '">Retirer</button></div>';
      }).join("");
    }
    var drag = null;
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
    function hit(px, py) { // poignees de la deco selectionnee, puis decos de dessus vers dessous
      var k = gizK(cv), d = decos[decoSel];
      if (d) {
        var b = decoBox(d), l = local(b, px, py), h = gizHandles(b, k);
        for (var n in { del: 1, rot: 1, size: 1 }) if (Math.hypot(l[0] - h[n][0], l[1] - h[n][1]) <= h.rad * 1.4) return { i: decoSel, mode: n };
      }
      for (var i = decos.length - 1; i >= 0; i--) {
        var bb = decoBox(decos[i]), ll = local(bb, px, py);
        if (Math.abs(ll[0]) <= bb.w / 2 && Math.abs(ll[1]) <= bb.h / 2) return { i: i, mode: "move" };
      }
      var sl = slots(st);
      if (slotSel && sl[slotSel] && media[slotSel]) { var zh = zoomHandle(sl[slotSel], k); if (Math.hypot(px - zh[0], py - zh[1]) <= 13 * k) return { slot: slotSel, mode: "zoom" }; }
      for (var n in sl) { var b2 = sl[n]; if (media[n] && px >= b2.x && px <= b2.x + b2.w && py >= b2.y && py <= b2.y + b2.h) return { slot: n, mode: "pan" }; }
      return null;
    }
    cv.addEventListener("pointerdown", function (e) {
      var q = pt(e), h = hit(q[0], q[1]);
      if (!h) { if (decoSel >= 0 || slotSel) { decoSel = -1; slotSel = ""; decoUi(); } return; }
      e.preventDefault();
      if (h.slot) {
        slotSel = h.slot; if (decoSel >= 0) { decoSel = -1; decoUi(); }
        var v0 = view[h.slot], sb = slots(st)[h.slot];
        drag = { slot: h.slot, mode: h.mode, sx: q[0], sy: q[1], v0: { zoom: v0.zoom, x: v0.x, y: v0.y }, d0: Math.hypot(q[0] - (sb.x + sb.w / 2), q[1] - (sb.y + sb.h / 2)) || 1 };
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        return;
      }
      slotSel = "";
      if (h.mode === "del") { decos.splice(h.i, 1); decoSel = -1; decoUi(); syncForm(); histPush(); return; }
      if (decoSel !== h.i) { decoSel = h.i; decoUi(); }
      var d = decos[h.i];
      drag = { mode: h.mode, d: d, ox: q[0] - W * d.x / 100, oy: q[1] - H * d.y / 100 };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener("pointermove", function (e) {
      var q = pt(e);
      if (!drag) { var h = hit(q[0], q[1]); cv.style.cursor = !h ? "" : h.mode === "pan" ? "grab" : h.mode === "move" ? "move" : h.mode === "del" ? "pointer" : h.mode === "rot" ? "grab" : "nwse-resize"; return; }
      if (drag.slot) {
        var v = view[drag.slot], m = media[drag.slot], sb2 = slots(st)[drag.slot];
        if (!m || !sb2) return;
        if (drag.mode === "zoom") v.zoom = Math.max(1, Math.min(4, drag.v0.zoom * Math.hypot(q[0] - (sb2.x + sb2.w / 2), q[1] - (sb2.y + sb2.h / 2)) / drag.d0));
        else {
          var zz = Math.max(sb2.w / m.w, sb2.h / m.h) * v.zoom, sw = sb2.w - m.w * zz, sh = sb2.h - m.h * zz;
          if (Math.abs(sw) > 0.5) v.x = Math.max(0, Math.min(100, drag.v0.x + (q[0] - drag.sx) * 100 / sw));
          if (Math.abs(sh) > 0.5) v.y = Math.max(0, Math.min(100, drag.v0.y + (q[1] - drag.sy) * 100 / sh));
        }
        return;
      }
      var d = drag.d, b = decoBox(d);
      if (drag.mode === "move") { d.x = Math.max(-10, Math.min(110, (q[0] - drag.ox) / W * 100)); d.y = Math.max(-10, Math.min(110, (q[1] - drag.oy) / H * 100)); }
      else if (drag.mode === "rot") { var a = Math.atan2(q[1] - b.cy, q[0] - b.cx) + Math.PI / 2; if (!e.shiftKey) { var sn = Math.round(a / (Math.PI / 12)) * Math.PI / 12; if (Math.abs(a - sn) < 0.06) a = sn; } d.rot = a; }
      else { var l = local(b, q[0], q[1]), half = Math.max(Math.abs(l[0]), Math.abs(l[1]) * d.m.w / d.m.h); d.size = Math.max(3, Math.min(120, 2 * half / W * 100)); }
    });
    function endDrag() { if (drag) { drag = null; histPush(); } }
    cv.addEventListener("pointerup", endDrag); cv.addEventListener("pointercancel", endDrag);
    cv.addEventListener("wheel", function (e) { // molette : zoom de l'image survolee
      var q = pt(e), h = hit(q[0], q[1]); if (!h || !h.slot) return;
      e.preventDefault(); slotSel = h.slot; var v = view[h.slot]; v.zoom = Math.max(1, Math.min(4, v.zoom * Math.exp(-e.deltaY * 0.0015))); histLater();
    }, { passive: false });
    cv.addEventListener("dblclick", function (e) { var q = pt(e), h = hit(q[0], q[1]); if (h && h.slot) { view[h.slot] = { zoom: 1, x: 50, y: 50 }; histPush(); } });
    document.addEventListener("keydown", function (e) {
      if (!document.body.contains(cv) || decoSel < 0 || !decos[decoSel]) return;
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); decos.splice(decoSel, 1); decoSel = -1; decoUi(); syncForm(); histPush(); }
      if (e.key === "Escape") { decoSel = -1; decoUi(); }
    });
    // Historique (Ctrl+Z / Ctrl+Y) : textes, cadrage des images, decorations
    var hist = [], hi = -1, histTimer = 0;
    function snap() { return { st: JSON.stringify(st), view: JSON.stringify(view), decos: decos.map(function (d) { return Object.assign({}, d); }) }; }
    function same(a, b) { return a && b && a.st === b.st && a.view === b.view && JSON.stringify(a.decos.map(function (d) { return [d.m === undefined, d.x, d.y, d.size, d.rot, d.op, d.mul, d.back]; })) ===
      JSON.stringify(b.decos.map(function (d) { return [d.m === undefined, d.x, d.y, d.size, d.rot, d.op, d.mul, d.back]; })) && a.decos.length === b.decos.length &&
      a.decos.every(function (d, i) { return d.m === b.decos[i].m; }); }
    function histPush() {
      clearTimeout(histTimer);
      var s = snap(); if (same(s, hist[hi])) return;
      hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 60) hist.shift(); hi = hist.length - 1; histBtns();
    }
    function histLater() { clearTimeout(histTimer); histTimer = setTimeout(histPush, 700); }
    function histGo(k) {
      histPush();
      var j = hi + k; if (j < 0 || j >= hist.length) return;
      hi = j; var s = hist[hi], o = JSON.parse(s.st), v = JSON.parse(s.view);
      for (var key in o) st[key] = o[key];
      view.main = v.main; view.side = v.side;
      decos.length = 0; s.decos.forEach(function (d) { decos.push(Object.assign({}, d)); });
      if (decoSel >= decos.length) decoSel = -1;
      save(); decoUi(); syncForm(); histBtns();
    }
    function histBtns() { main.querySelector(".gz-undo").disabled = hi <= 0; main.querySelector(".gz-redo").disabled = hi >= hist.length - 1; }
    main.querySelector(".gz-undo").onclick = function () { histGo(-1); };
    main.querySelector(".gz-redo").onclick = function () { histGo(1); };
    document.addEventListener("keydown", function (e) {
      if (!document.body.contains(cv) || !(e.ctrlKey || e.metaKey)) return;
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return; // les champs gardent leur propre Ctrl+Z
      var k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); histGo(-1); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); histGo(1); }
    });
    syncHook = function () { if (document.body.contains(form)) syncForm(); };
    form.addEventListener("input", function (e) {
      histLater();
      if (e.target.dataset.dv) { var dd = decos[+e.target.dataset.deco]; if (dd) dd[e.target.dataset.dv] = e.target.type === "checkbox" ? e.target.checked : +e.target.value; return; }
      if (e.target.dataset.k === "jname") { st["name_" + st.journal] = e.target.value; save(); return; }
      var k = e.target.dataset.k;
      if (k === "journal" && J[e.target.value].filter) { st.filter = J[e.target.value].filter; }
      if (k === "layout" && e.target.value === "large") st.filter = "film";
      if (k) { st[k] = e.target.value; form.querySelectorAll('[data-k="' + k + '"]').forEach(function (x) { if (x !== e.target) x.value = st[k]; }); save(); if (k === "layout") syncForm(); }
      var fs = e.target.closest("[data-slot]");
      if (fs && e.target.dataset.v) view[fs.dataset.slot][e.target.dataset.v] = +e.target.value;
    });
    form.addEventListener("change", function (e) {
      if (e.target.matches("[data-deco-add]") && e.target.files[0]) {
        var fl = e.target.files[0]; e.target.value = "";
        if (decos.length >= 4) { alert("4 décorations au maximum."); return; }
        loadMedia(fl).then(function (m) {
          if (m.kind === "video") throw new Error("video");
          decos.push({ m: m, x: 50, y: 40, size: 24, rot: 0, op: 100, mul: false }); decoSel = decos.length - 1; decoUi(); syncForm(); histPush();
        }).catch(function () { alert("Fichier illisible : utilise un GIF, un PNG ou un WebP."); });
        return;
      }
      if (e.target.dataset.dv) return;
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
      if (e.target.matches("[data-deco-del]")) { decos.splice(+e.target.dataset.decoDel, 1); decoSel = -1; decoUi(); syncForm(); histPush(); return; }
      if (e.target.matches("[data-deco-dup]")) {
        if (decos.length >= 4) { alert("4 décorations au maximum."); return; }
        var o = decos[+e.target.dataset.decoDup], cp = Object.assign({}, o, { x: o.x + 4, y: o.y + 4 });
        decos.push(cp); decoSel = decos.length - 1; decoUi(); syncForm(); histPush(); return;
      }
      if (e.target.matches("[data-deco-up], [data-deco-down]")) {
        var i0 = +(e.target.dataset.decoUp || e.target.dataset.decoDown), i1 = e.target.dataset.decoUp != null ? i0 + 1 : i0 - 1;
        if (i1 < 0 || i1 >= decos.length) return;
        var tmp = decos[i0]; decos[i0] = decos[i1]; decos[i1] = tmp; decoSel = i1; decoUi(); histPush(); return;
      }
      if (e.target.matches("[data-deco-pick]")) { decoSel = +e.target.dataset.decoPick; decoUi(); return; }
      var fs = e.target.closest("[data-slot]");
      if (e.target.matches("[data-logo-clear]")) { try { localStorage.removeItem("rw-gazette-logo-" + st.journal); } catch (err) {} logos[st.journal] = null; logoAnim[st.journal] = null; logoVer++; syncForm(); return; }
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
      if (!busy) { setDims(); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } render(g, performance.now() / 1000, 1, true); }
      requestAnimationFrame(loop);
    }
    function fileName(ext) { return (jn(st) + " " + (st.num || "")).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + ext; }
    function download(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    function mo(b) { return (b / 1024 / 1024).toFixed(1).replace(".", ",") + " Mo"; }
    main.querySelector(".gz-png").onclick = function () {
      reserve().then(function () {
        setDims(); var c = canvas(W * 2, H * 2); render(c.getContext("2d"), performance.now() / 1000, 2, false);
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
    // Publier dans le jeu : GIF plus leger (4,5 Mo au plus), envoye a Supabase qui l'ecrit dans le depot GitHub.
    var GAME_LIMIT = 4.5 * 1024 * 1024;
    var game = main.querySelector(".gz-game"), gmsg = main.querySelector(".gz-gmsg");
    (function () { var S = window.RWStaff, ses = S && S.session(); game.hidden = !(ses && (ses.role === "gazette" || ses.role === "staff")); })();
    main.querySelector(".gz-gtitle").value = (st.headline || "").slice(0, 200);
    function toB64(blob) {
      return new Promise(function (ok, ko) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).replace(/^data:[^,]*,/, "")); }; fr.onerror = function () { ko(fr.error); }; fr.readAsDataURL(blob); });
    }
    main.querySelector(".gz-publish").onclick = function () { send(null); };
    main.querySelector(".gz-schedule").onclick = function () {
      var v = main.querySelector(".gz-gat").value, at = v ? new Date(v) : null;
      if (!at || isNaN(at)) { gmsg.textContent = "Choisis la date et l'heure de parution."; return; }
      if (at - Date.now() < 2 * 60000) { gmsg.textContent = "Choisis une heure au moins 2 minutes plus tard."; return; }
      send(at);
    };
    var qbox = main.querySelector(".gz-queue"), qlist = main.querySelector(".gz-qlist");
    function fmt(d) { return new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
    function loadQueue() {
      var S = window.RWStaff, ses = S && S.session();
      if (!ses || (ses.role !== "gazette" && ses.role !== "staff")) return;
      S.rpc("rw_gazette_queue", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret }).then(function (r) {
        var hs = main.querySelector(".gz-hookst"); if (hs) hs.textContent = r.webhook ? "Annonce Discord activée." : "Pas d'annonce Discord.";
        var rows = (r.pending || []).map(function (q) {
          return "<li><span><strong>" + esc((q.num ? q.num + " · " : "") + q.title) + "</strong><small>Paraîtra le " + esc(fmt(q.at)) + (q.by ? " · " + esc(q.by) : "") +
            '</small></span><button type="button" data-unq="' + q.id + '">Annuler</button></li>';
        }).concat((r.recent || []).filter(function (q) { return q.status === "error"; }).map(function (q) {
          return "<li><span><strong>" + esc(q.title) + "</strong><small>Échec le " + esc(fmt(q.at)) + " : " + esc(q.error || "") + "</small></span></li>";
        }));
        qbox.hidden = !rows.length; qlist.innerHTML = rows.join("");
      }).catch(function (e) { if (!/rw_gazette_queue/.test(e.message)) gmsg.textContent = "Programmation indisponible (" + e.message + ")."; });
    }
    loadQueue();
    qlist.onclick = function (ev) {
      var b = ev.target.closest("[data-unq]"); if (!b || !confirm("Annuler cette gazette programmée ?")) return;
      var S = window.RWStaff, ses = S && S.session(); b.disabled = true;
      S.rpc("rw_gazette_unschedule", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret, p_id: +b.dataset.unq })
        .then(function () { gmsg.textContent = "Gazette programmée annulée."; loadQueue(); })
        .catch(function (e) { b.disabled = false; gmsg.textContent = "Erreur : " + e.message; });
    };
    function send(at) {
      if (busy) return;
      var S = window.RWStaff, ses = S && S.session();
      if (!ses) { gmsg.textContent = "Connexion requise."; return; }
      var title = main.querySelector(".gz-gtitle").value.trim() || (st.headline || "").trim();
      if (!title) { gmsg.textContent = "Indique un titre."; return; }
      if (!confirm(at ? "Programmer cette gazette pour le " + fmt(at) + " ? Elle paraîtra en jeu automatiquement." : "Publier cette gazette dans le jeu ? Elle sera visible par tous les joueurs.")) return;
      var d = Math.max(1, Math.min(15, +dur.value || animDuration() || 3));
      var tries = [{ scale: 0.85, fps: 10 }, { scale: 0.85, fps: 8 }, { scale: 0.7, fps: 8 }, { scale: 0.6, fps: 6 }, { scale: 0.5, fps: 6 }];
      busy = true; bar.hidden = false; var btns = main.querySelectorAll(".gz-btns button"); btns.forEach(function (b) { b.disabled = true; });
      function attempt(i) {
        var o = tries[i]; gmsg.textContent = i ? "Gazette trop lourde pour le jeu, nouvel essai plus léger..." : "Création de la gazette animée...";
        return encodeGif({ scale: o.scale, fps: o.fps, dur: d }, function (p) { bar.firstChild.style.width = Math.round(p * 100) + "%"; }).then(function (blob) {
          if (blob.size > GAME_LIMIT && i < tries.length - 1) return attempt(i + 1);
          if (blob.size > GAME_LIMIT) throw new Error("Gazette trop lourde (" + mo(blob.size) + ") : réduis la durée ou les éléments animés.");
          return blob;
        });
      }
      reserve().then(function () { return attempt(0); }).then(function (blob) {
        gmsg.textContent = "Envoi (" + mo(blob.size) + ")...";
        return toB64(blob).then(function (b64) {
          var args = { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret, p_journal: st.journal,
            p_num: st.num || "", p_title: title, p_ticker: main.querySelector(".gz-gticker").value, p_image: b64, p_mime: "image/gif" };
          if (at) args.p_at = at.toISOString();
          return S.rpc(at ? "rw_gazette_schedule" : "rw_gazette_publish", args);
        });
      }).then(function () {
        gmsg.textContent = at ? "Programmée pour le " + fmt(at) + "." : "Publiée ! Elle apparaîtra en jeu dans 1 à 2 minutes.";
        if (at) loadQueue();
      }).catch(function (err) { gmsg.textContent = "Erreur : " + (err.message || err); }).then(function () {
        busy = false; bar.hidden = true; btns.forEach(function (b) { b.disabled = false; }); syncForm();
        Object.keys(media).forEach(function (n) { if (media[n] && media[n].kind === "video") media[n].el.play().catch(function () {}); });
      });
    };
    // Ministere : fixer le dernier numero d'un journal, retirer une edition publiee.
    (function () {
      var S = window.RWStaff, ses = S && S.session(), box = main.querySelector(".gz-admin");
      if (!ses || ses.role !== "staff") return;
      box.hidden = false;
      var amsg = box.querySelector(".gz-amsg"), eds = box.querySelector(".gz-elist"), aj = box.querySelector(".gz-aj"), al = box.querySelector(".gz-alast");
      function loadNum() {
        S.rpc("rw_gazette_number", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret, p_journal: aj.value, p_take: false })
          .then(function (r) { al.value = r.last; }).catch(function () {});
      }
      aj.onchange = loadNum; loadNum();
      box.querySelector(".gz-hookset").onclick = function () {
        var f = box.querySelector(".gz-hook"), u = f.value.trim();
        if (!u && !confirm("Champ vide : désactiver l'annonce Discord ?")) return;
        amsg.textContent = "Enregistrement...";
        S.rpc("rw_gazette_set_webhook", { p_name: ses.name || "", p_password: ses.secret, p_url: u })
          .then(function () { f.value = ""; box.querySelector(".gz-hookst").textContent = u ? "Annonce Discord activée." : "Pas d'annonce Discord."; amsg.textContent = u ? "Webhook enregistré." : "Annonce Discord désactivée."; })
          .catch(function (e) { amsg.textContent = "Erreur : " + e.message; });
      };
      box.querySelector(".gz-hooktest").onclick = function () {
        amsg.textContent = "Envoi du message d'essai...";
        S.rpc("rw_gazette_test_webhook", { p_name: ses.name || "", p_password: ses.secret })
          .then(function () { amsg.textContent = "Message d'essai envoyé : vérifie le salon Discord."; })
          .catch(function (e) { amsg.textContent = "Erreur : " + e.message; });
      };
      box.querySelector(".gz-aset").onclick = function () {
        var n = Math.floor(+al.value);
        if (!(n >= 0 && n <= 100000)) { amsg.textContent = "Numéro invalide."; return; }
        amsg.textContent = "Enregistrement...";
        S.rpc("rw_gazette_set_number", { p_name: ses.name || "", p_password: ses.secret, p_journal: aj.value, p_last: n })
          .then(function () { amsg.textContent = "Numéro fixé : la prochaine sera le n°" + (n + 1) + "."; reserved = null; refreshNum(); })
          .catch(function (e) { amsg.textContent = "Erreur : " + e.message; });
      };
      function loadEds() {
        fetch("gazette/editions.json?n=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (list) {
          eds.innerHTML = list.length ? list.map(function (e) {
            return '<li><span><strong>' + esc((e.num ? e.num + " · " : "") + e.title) + "</strong><small>" + esc((J[e.journal] ? J[e.journal].name : e.journal) + " · " +
              new Date(e.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) + (e.by ? " · " + e.by : "")) + '</small></span><button type="button" data-rm="' + esc(e.id) + '">Retirer</button></li>';
          }).join("") : "<li><small>Aucune édition publiée.</small></li>";
        });
      }
      loadEds();
      eds.onclick = function (ev) {
        var b = ev.target.closest("[data-rm]"); if (!b) return;
        if (!confirm("Retirer cette gazette du jeu et du site ?")) return;
        b.disabled = true; amsg.textContent = "Retrait en cours...";
        S.rpc("rw_gazette_remove", { p_name: ses.name || "", p_password: ses.secret, p_id: b.dataset.rm })
          .then(function () { b.closest("li").remove(); amsg.textContent = "Retirée. Elle disparaîtra du jeu et du site dans 1 à 2 minutes."; })
          .catch(function (e) { b.disabled = false; amsg.textContent = "Erreur : " + e.message; });
      };
    })();
    var dlist = main.querySelector(".gz-dlist"), dmsg = main.querySelector(".gz-dmsg");
    function drafts() {
      dbDo("readonly", function (s) { return s.getAll(); }).then(function (all) {
        all.sort(function (a, b) { return b.date - a.date; });
        dlist.innerHTML = all.length ? all.map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + " · " + new Date(d.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) + "</option>"; }).join("")
          : "<option value=\"\">Aucun brouillon</option>";
      }).catch(function (e) { dmsg.textContent = e.message; });
    }
    main.querySelector(".gz-dsave").onclick = function () {
      var name = prompt("Nom du brouillon :", (st.headline || "Gazette").slice(0, 50)); if (name === null) return;
      var lm = logoAnim[st.journal];
      var d = { name: name.trim() || "Gazette", date: Date.now(), st: JSON.parse(JSON.stringify(st)), view: JSON.parse(JSON.stringify(view)),
        slots: { main: media.main && media.main.file || null, side: media.side && media.side.file || null },
        decos: decos.map(function (x) { return { file: x.m.file, x: x.x, y: x.y, size: x.size, rot: x.rot, op: x.op, mul: x.mul, back: x.back }; }).filter(function (x) { return x.file; }),
        logo: lm && lm.file ? { j: st.journal, file: lm.file } : null };
      dmsg.textContent = "Enregistrement...";
      dbDo("readwrite", function (s) { return s.put(d); }).then(function () { dmsg.textContent = "Brouillon « " + d.name + " » enregistré."; drafts(); })
        .catch(function (e) { dmsg.textContent = "Erreur : " + e.message; });
    };
    main.querySelector(".gz-ddel").onclick = function () {
      var id = +dlist.value; if (!id || !confirm("Supprimer ce brouillon ?")) return;
      dbDo("readwrite", function (s) { return s.delete(id); }).then(drafts);
    };
    main.querySelector(".gz-dopen").onclick = function () {
      var id = +dlist.value; if (!id) return;
      if (!confirm("Ouvrir ce brouillon ? La page en cours sera remplacée.")) return;
      dmsg.textContent = "Ouverture...";
      dbDo("readonly", function (s) { return s.get(id); }).then(function (d) {
        if (!d) throw new Error("Brouillon introuvable.");
        for (var k in d.st) st[k] = d.st[k];
        view.main = d.view.main || { zoom: 1, x: 50, y: 50 }; view.side = d.view.side || { zoom: 1, x: 50, y: 50 };
        Object.keys(media).forEach(function (n) { if (media[n] && media[n].kind === "video") media[n].el.pause(); media[n] = null; });
        decos.length = 0; decoSel = -1;
        var jobs = [];
        ["main", "side"].forEach(function (n) { if (d.slots[n]) jobs.push(loadMedia(d.slots[n]).then(function (m) { media[n] = m; })); });
        d.decos.forEach(function (x, i) { jobs.push(loadMedia(x.file).then(function (m) { decos[i] = { m: m, x: x.x, y: x.y, size: x.size, rot: x.rot || 0, op: x.op, mul: x.mul, back: x.back }; })); });
        if (d.logo) jobs.push(loadMedia(d.logo.file).then(function (m) { if (m.kind === "anim") { logoAnim[d.logo.j] = m; logoVer++; } }));
        return Promise.all(jobs).then(function () {
          for (var i = decos.length - 1; i >= 0; i--) if (!decos[i]) decos.splice(i, 1);
          save(); reserved = null; dur.dataset.touched = ""; decoUi(); syncForm(); refreshNum(); histPush();
          dmsg.textContent = "Brouillon « " + d.name + " » ouvert.";
        });
      }).catch(function (e) { dmsg.textContent = "Erreur : " + e.message; });
    };
    drafts();
    decoUi(); syncForm(); refreshNum(); histPush();

    Promise.all(FONTS.map(function (f) { return document.fonts.load(f).catch(function () {}); })).then(function () { staticCache.key = ""; });
    loop();
  }

  window.RWGazette = { page: page, tools: { loadMedia: loadMedia, medianCut: medianCut, Mapper: Mapper, Bytes: Bytes, lzw: lzw }, _test: { decos: decos, logoAnim: logoAnim, removeBackground: removeBackground, st: st, media: media, view: view, render: render, encodeGif: encodeGif, loadMedia: loadMedia, W: W, H: H } };
})();
