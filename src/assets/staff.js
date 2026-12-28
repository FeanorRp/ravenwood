// Ravenwood - suggestions du staff (sans compte) et page d'administration #/suggestions.
// Les envois passent par des fonctions Supabase qui verifient le code staff / le mot de passe admin
// cote serveur. Adresse et cle publique du projet Supabase : assets/config.js.
(function () {
  "use strict";
  var C = window.RW_CONFIG || {};
  var CFG = { url: C.supabaseUrl, key: C.supabaseKey };

  function rw() { return window.RW; }
  function esc(s) { return rw().esc(s); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch (e) { return ""; } }
  function sstore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k) || ""; sessionStorage.setItem(k, v); } catch (e) { return ""; } }

  function rpc(name, args) {
    return fetch(CFG.url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CFG.key },
      body: JSON.stringify(args)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error((j && (j.message || j.hint)) || "Erreur serveur (" + r.status + ")");
        if (j && j.error) { var e = new Error(ministere(j.error)); e.data = j; throw e; }
        return j;
      });
    });
  }

  // Le "staff" s'appelle "Ministère de la Magie" sur le site (les messages du serveur sont traduits ici).
  function ministere(s) {
    return String(s == null ? "" : s).replace(/mot de passe staff/gi, "mot de passe du Ministère").replace(/\(staff :/g, "(Ministère :")
      .replace(/le staff/g, "le Ministère").replace(/\bstaff\b/g, "Ministère").replace(/\bStaff\b/g, "Ministère");
  }
  function lessonById(id) {
    var L = rw().data.lessons;
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }
  function currentText(kind, target) {
    if (kind === "reglement") return JSON.stringify(window.REGLEMENT || {}, null, 2);
    var l = lessonById(target);
    return l ? l.content : "";
  }
  function targetLabel(kind, target, content) {
    if (kind === "reglement") return "Règlement";
    var l = lessonById(target);
    if (l) return l.title + " (" + l.subject + ", " + rw().yearLabel(l.year) + ")";
    if (kind === "nouveau" && content) {
      try { var c = JSON.parse(content); return c.title + " (" + c.subject + ", " + rw().yearLabel(+c.year || 0) + ")"; } catch (e) {}
    }
    return target;
  }
  function parseNew(content) { try { return JSON.parse(content); } catch (e) { return {}; } }
  function normText(s) { return String(s == null ? "" : s).replace(/\r\n/g, "\n").trim(); }
  function prettyJson(s) { try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { return s; } }
  function yearOptions(sel) {
    return [0, 1, 2, 3, 4, 5, 6, 7].map(function (y) { return '<option value="' + y + '"' + (y === sel ? " selected" : "") + ">" + rw().yearLabel(y) + "</option>"; }).join("");
  }

  /* Zone de texte + apercu : onglets Texte / Apercu / Cote a cote (apercu en direct). */
  function editorHtml(label, placeholder) {
    return '<div class="staff-tabs"><button type="button" class="on" data-tab="edit">' + label + '</button><button type="button" data-tab="prev">Aperçu</button>' +
      '<button type="button" data-tab="split" class="tab-split">Côte à côte</button></div>' +
      '<div class="sf-edit"><textarea id="sfText" class="sf-text" spellcheck="true"' + (placeholder ? ' placeholder="' + placeholder + '"' : "") + '></textarea>' +
      '<div id="sfPrev" class="md sf-prev" hidden></div></div>';
  }
  function bindEditor(el, ta) {
    var prev = el.querySelector("#sfPrev"), wrap = el.querySelector(".sf-edit"), mode = "edit", timer = 0;
    function paint() { prev.innerHTML = rw().md(ta.value) || '<p class="empty">Rien à afficher.</p>'; }
    ta.addEventListener("input", function () {
      if (mode !== "split") return;
      clearTimeout(timer); timer = setTimeout(paint, 150);
    });
    el.querySelectorAll("[data-tab]").forEach(function (b) {
      b.onclick = function () {
        mode = b.dataset.tab;
        el.querySelectorAll("[data-tab]").forEach(function (x) { x.classList.toggle("on", x === b); });
        if (mode !== "edit") paint();
        ta.hidden = mode === "prev"; prev.hidden = mode === "edit";
        wrap.classList.toggle("split", mode === "split");
        el.querySelector(".staff-box").classList.toggle("wide", mode === "split");
      };
    });
  }

  /* ---------- Modale ---------- */
  function modal(html) {
    var m = document.createElement("div");
    m.className = "modal staff-modal";
    m.innerHTML = '<div class="modal-box staff-box" role="dialog" aria-modal="true">' + html + "</div>";
    document.body.appendChild(m);
    function close() { m.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    m.addEventListener("mousedown", function (e) { if (e.target === m) close(); });
    m.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = close; });
    return { el: m, close: close };
  }

  /* ---------- Editeur generique du reglement (JSON -> champs) ---------- */
  var LABELS = {
    bareme: "Barème officiel des points", professeurs: "Règlement des professeurs", title: "Titre",
    subtitle: "Sous-titre", gains: "Attribution de points", pertes: "Retrait de points", regles: "Règles",
    principe: "Principe fondamental", rappel: "Rappel", pts: "Points", motif: "Motif", freq: "Fréquence",
    icon: "Icône", name: "Intitulé", strong: "Phrase en rouge (facultatif)", text: "Texte"
  };
  function buildFields(val, path) {
    if (Array.isArray(val)) {
      var h = '<div class="sf-list" data-path="' + esc(path) + '">';
      val.forEach(function (item, i) {
        h += '<fieldset class="sf-item"><legend>' + (i + 1) + '</legend>' + buildFields(item, path + "." + i) +
          '<button type="button" class="sf-del" data-del="' + esc(path + "." + i) + '">Retirer</button></fieldset>';
      });
      return h + '<button type="button" class="sf-add" data-add="' + esc(path) + '">Ajouter une ligne</button></div>';
    }
    if (val && typeof val === "object") {
      return Object.keys(val).map(function (k) {
        var p = path ? path + "." + k : k, v = val[k];
        if (v && typeof v === "object") return '<fieldset class="sf-group"><legend>' + esc(LABELS[k] || k) + "</legend>" + buildFields(v, p) + "</fieldset>";
        var long = String(v).length > 70;
        return '<label class="sf-field"><span>' + esc(LABELS[k] || k) + "</span>" +
          (long ? '<textarea data-path="' + esc(p) + '" rows="3">' + esc(v) + "</textarea>"
                : '<input data-path="' + esc(p) + '" value="' + esc(v) + '">') + "</label>";
      }).join("");
    }
    return "";
  }
  function getAt(obj, path) { return path.split(".").reduce(function (o, k) { return o[k]; }, obj); }
  function setAt(obj, path, v) { var ks = path.split("."), last = ks.pop(); getAt(obj, ks.join("."))[last] = v; }

  function rulesEditor(box, data) {
    function render() {
      box.innerHTML = buildFields(data, "");
      box.querySelectorAll("[data-path]").forEach(function (f) {
        if (f.tagName === "DIV") return;
        f.oninput = function () { setAt(data, f.dataset.path, f.value); };
      });
      box.querySelectorAll("[data-del]").forEach(function (b) {
        b.onclick = function () { var ks = b.dataset.del.split("."), i = +ks.pop(); getAt(data, ks.join(".")).splice(i, 1); render(); };
      });
      box.querySelectorAll("[data-add]").forEach(function (b) {
        b.onclick = function () {
          var list = getAt(data, b.dataset.add), model = list[list.length - 1] || {}, item = {};
          Object.keys(model).forEach(function (k) { item[k] = k === "icon" ? model[k] : ""; });
          list.push(item); render();
        };
      });
    }
    render();
  }

  /* ---------- Staff : proposer ---------- */
  function propose(kind, target) {
    var original = currentText(kind, target);
    var isRules = kind === "reglement";
    var L = isRules ? null : lessonById(target);
    var m = modal(
      '<div class="staff-head"><h2>Proposer une modification</h2><button type="button" class="x" data-close aria-label="Fermer">&times;</button></div>' +
      '<p class="staff-sub">' + esc(targetLabel(kind, target)) + "</p>" +
      (isRules ? '<div class="sf-form" id="sfRules"></div>'
               : (L ? '<details class="sf-meta"><summary>Titre, résumé et année</summary>' +
                      '<label class="staff-full">Titre<input id="mtTitle" maxlength="120" value="' + esc(L.title) + '"></label>' +
                      '<div class="staff-row"><label>Année<select id="mtYear">' + yearOptions(L.year) + "</select></label>" +
                      '<label>Résumé<input id="mtSummary" maxlength="300" value="' + esc(L.summary) + '"></label></div></details>' : "") +
                 editorHtml("Texte") + toolsHtml(false)) +
      '<div class="staff-row"><label>Nom RP<input id="sfName" maxlength="60" autocomplete="nickname"></label>' +
      '<label>Code professeur<input id="sfCode" type="password" autocomplete="off"></label></div>' +
      '<label class="staff-full">Commentaire (facultatif)<input id="sfComment" maxlength="1000" placeholder="Ex. : correction de l\'année du sort"></label>' +
      '<div class="staff-actions"><span id="sfMsg" class="staff-msg" role="status"></span><button type="button" data-close>Annuler</button><button type="button" class="primary" id="sfSend">Envoyer</button></div>');
    var el = m.el, rulesData = null;
    el.querySelector("#sfName").value = store("rw-staff-name");
    el.querySelector("#sfCode").value = sstore("rw-staff-code");
    if (isRules) {
      rulesData = JSON.parse(original);
      rulesEditor(el.querySelector("#sfRules"), rulesData);
    } else {
      var ta = el.querySelector("#sfText");
      ta.value = original;
      bindEditor(el, ta);
      bindTools(el, ta);
      setTimeout(function () { ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); ta.scrollTop = 0; }, 30);
    }
    var msg = el.querySelector("#sfMsg"), send = el.querySelector("#sfSend");
    send.onclick = function () {
      var content = isRules ? JSON.stringify(rulesData, null, 2) : el.querySelector("#sfText").value.trim();
      var name = el.querySelector("#sfName").value.trim(), code = el.querySelector("#sfCode").value;
      var meta = null;
      if (L) {
        var mt = { title: el.querySelector("#mtTitle").value.trim(), summary: el.querySelector("#mtSummary").value.trim(), year: +el.querySelector("#mtYear").value };
        if (mt.title !== L.title || mt.summary !== L.summary || mt.year !== L.year) meta = mt;
      }
      msg.className = "staff-msg err";
      if (!name) { msg.textContent = "Indique ton nom RP."; return; }
      if (!code) { msg.textContent = "Indique le code professeur."; return; }
      if (meta && meta.title.length < 2) { msg.textContent = "Le titre est vide."; return; }
      if (content === original.trim() && !meta) { msg.textContent = "Aucune modification."; return; }
      if (!content) { msg.textContent = "Le texte est vide."; return; }
      send.disabled = true; msg.className = "staff-msg"; msg.textContent = "Envoi...";
      rpc("rw_submit", { p_code: code, p_kind: kind, p_target: target, p_author: name,
                         p_comment: el.querySelector("#sfComment").value, p_content: content,
                         p_base: original, p_meta: meta })
        .then(function () {
          store("rw-staff-name", name); sstore("rw-staff-code", code);
          el.querySelector(".staff-box").innerHTML = '<div class="staff-done"><h2>Suggestion envoyée</h2><p>Merci ! Elle sera relue avant publication.</p><button type="button" class="primary" data-close>Fermer</button></div>';
          el.querySelector("[data-close]").onclick = m.close;
        })
        .catch(function (e) { send.disabled = false; msg.className = "staff-msg err"; msg.textContent = e.message; });
    };
  }

  /* ---------- Outils d'edition : modeles + insertion de mise en forme ---------- */
  var TEMPLATES = {
    theorique: ["Cours théorique",
      "*(cours théorique)*\n\n## I. Introduction\n\nPrésentation du sujet et de son importance.\n\n---\n\n## II. Notions clés\n\n- **Notion 1 :** définition.\n- **Notion 2 :** définition.\n\n---\n\n## III. Approfondissement\n\nDéveloppement du sujet.\n\n> Point important à retenir.\n\n---\n\n## IV. À retenir\n\n1. Premier point.\n2. Deuxième point.\n3. Troisième point."],
    pratique: ["Cours pratique",
      "*(cours pratique)*\n\n## I. Introduction\n\n- **Définition :** ce que l'on va apprendre.\n- **Objectif :** ce que l'élève saura faire.\n\n---\n\n## II. Mise en pratique\n\n1. Première étape.\n2. Deuxième étape.\n3. Troisième étape.\n\n---\n\n## III. Erreurs fréquentes\n\n- Erreur 1 et comment l'éviter.\n- Erreur 2 et comment l'éviter.\n\n---\n\n## IV. Sécurité\n\n> Consignes à respecter pendant l'exercice."],
    sort: ["Fiche de sort",
      "## I. Description\n\nEffet du sortilège et contexte d'utilisation.\n\n---\n\n## II. Histoire & Origine\n\nOrigine du sort et de son nom.\n\n---\n\n## III. Étude approfondie\n\n- **Incantation :** *Formule*\n- **Mouvement de baguette :** description du geste.\n- **Effet :** ce qui se produit.\n- **Niveau :** facile / moyen / difficile.\n\n---\n\n## IV. Limites\n\n1. Première limite.\n2. Deuxième limite.\n\n---\n\n## V. Contre-sort\n\nComment l'annuler ou s'en protéger."],
    potion: ["Fiche de potion",
      "## I. Fiche\n\n- **Inventeur :** nom.\n- **Date de création :** année.\n\n## II. Utilité\n\nEffet de la potion.\n\n## III. Limites\n\n1. Première limite.\n2. Deuxième limite.\n3. Troisième limite.\n\n## IV. Dangers\n\n> Risques en cas d'erreur de préparation.\n\n## V. Contre-potion\n\nRemède ou antidote.\n\n## VI. Variantes\n\nVersions connues.\n\n---\n\n## VII. Recette\n\n1. Ajouter 20 cl d'eau de source.\n2. Chauffer entre 50 et 65 °C pendant 30s.\n3. Ajouter ... (entre .. et .. °C).\n4. Remuer 3 tours dans le sens des aiguilles, lent.\n5. Laisser reposer 20s, sans dépasser 40 °C."],
    creature: ["Fiche de créature",
      "## I. Présentation\n\n- **Classification du Ministère :** X à XXXXX.\n- **Habitat :** lieux où on la trouve.\n- **Taille :** dimensions.\n\n---\n\n## II. Description\n\nApparence et signes distinctifs.\n\n---\n\n## III. Comportement\n\nMode de vie, alimentation, réaction face aux sorciers.\n\n---\n\n## IV. Dangers & Précautions\n\n> Ce qu'il ne faut jamais faire.\n\n---\n\n## V. Utilisations magiques\n\nIngrédients ou usages connus."]
  };
  var SNIPPETS = {
    h2: ["Titre de partie", "\n## I. Titre\n\n"],
    h3: ["Sous-titre", "\n### Sous-titre\n\n"],
    bold: ["Gras", "**", "**", "texte en gras"],
    italic: ["Italique", "*", "*", "texte en italique"],
    field: ["Ligne de fiche (Champ : valeur)", "\n- **Champ :** valeur\n"],
    ul: ["Liste à puces", "\n- Élément\n- Élément\n- Élément\n"],
    ol: ["Liste numérotée", "\n1. Étape\n2. Étape\n3. Étape\n"],
    quote: ["Encadré / citation", "\n> Texte important.\n"],
    hr: ["Séparateur", "\n\n---\n\n"],
    table: ["Tableau", "\n| Colonne 1 | Colonne 2 |\n|---|---|\n| ... | ... |\n| ... | ... |\n"]
  };
  function toolsHtml(withTemplates) {
    var h = '<div class="sf-tools">';
    if (withTemplates) {
      h += '<label class="sf-tool">Modèle<select data-tool="tpl"><option value="">Choisir un modèle...</option>' +
        Object.keys(TEMPLATES).map(function (k) { return '<option value="' + k + '">' + esc(TEMPLATES[k][0]) + "</option>"; }).join("") + "</select></label>";
    }
    h += '<label class="sf-tool">Insérer<select data-tool="ins"><option value="">Mise en forme...</option>' +
      Object.keys(SNIPPETS).map(function (k) { return '<option value="' + k + '">' + esc(SNIPPETS[k][0]) + "</option>"; }).join("") + "</select></label>";
    return h + '<span class="sf-tip">ou tape directement : <code>## Titre</code> <code>**gras**</code> <code>*italique*</code> <code>- liste</code> <code>&gt; encadré</code></span></div>';
  }
  function bindTools(el, ta) {
    var tpl = el.querySelector('[data-tool="tpl"]'), ins = el.querySelector('[data-tool="ins"]');
    if (tpl) tpl.onchange = function () {
      var t = TEMPLATES[tpl.value]; tpl.value = "";
      if (!t) return;
      if (ta.value.trim() && !confirm("Remplacer le contenu actuel par le modèle « " + t[0] + " » ?")) return;
      if (ta.hidden) { var ed = el.querySelector('[data-tab="edit"]'); if (ed) ed.click(); }
      ta.value = t[1]; ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); ta.scrollTop = 0;
    };
    if (ins) ins.onchange = function () {
      var s = SNIPPETS[ins.value]; ins.value = "";
      if (!s) return;
      if (ta.hidden) { var ed = el.querySelector('[data-tab="edit"]'); if (ed) ed.click(); }
      var a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b), text, cA, cB;
      if (s.length === 4) { text = s[1] + (sel || s[3]) + s[2]; cA = a + s[1].length; cB = cA + (sel || s[3]).length; }
      else { text = s[1]; cA = cB = a + text.length; }
      ta.focus({ preventScroll: true });
      ta.setRangeText(text, a, b, "end");
      ta.setSelectionRange(cA, cB);
    };
  }

  /* ---------- Professeurs : proposer un NOUVEAU cours ---------- */
  function slugify(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "") || "cours";
  }
  function freeSlug(title) {
    var base = slugify(title), s = base, n = 2;
    while (lessonById(s)) s = base + "-" + n++;
    return s;
  }
  function proposeNew(ses, onDone) {
    var subjects = rw().data.subjects.map(function (s) { return s.name; });
    var years = yearOptions(0);
    var m = modal(
      '<div class="staff-head"><h2>Proposer un nouveau cours</h2><button type="button" class="x" data-close aria-label="Fermer">&times;</button></div>' +
      '<p class="staff-sub">Le cours sera publié après validation par le Ministère de la Magie.</p>' +
      '<label class="staff-full">Titre<input id="nwTitle" maxlength="120" placeholder="Ex. : Le Sortilège de Désillusion"></label>' +
      '<div class="staff-row"><label>Discipline<select id="nwSubject">' + subjects.map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("") + "</select></label>" +
      '<label>Année<select id="nwYear">' + years + "</select></label></div>" +
      '<label class="staff-full">Résumé (une phrase, affichée sous le titre)<input id="nwSummary" maxlength="300"></label>' +
      editorHtml("Contenu", "## I. Introduction&#10;&#10;Texte du cours...") +
      toolsHtml(true) +
      '<div class="staff-row"><label>Nom RP (auteur du cours)<input id="sfName" maxlength="60" autocomplete="nickname"></label>' +
      '<label>Code professeur<input id="sfCode" type="password" autocomplete="off"></label></div>' +
      '<label class="staff-full">Commentaire pour le Ministère (facultatif)<input id="sfComment" maxlength="1000"></label>' +
      '<div class="staff-actions"><span id="sfMsg" class="staff-msg" role="status"></span><button type="button" data-close>Annuler</button><button type="button" class="primary" id="sfSend">Envoyer</button></div>');
    var el = m.el, ta = el.querySelector("#sfText");
    bindEditor(el, ta);
    bindTools(el, ta);
    el.querySelector("#sfName").value = store("rw-staff-name");
    el.querySelector("#sfCode").value = sstore("rw-staff-code") || (ses && ses.role === "prof" ? ses.secret : "");
    setTimeout(function () { el.querySelector("#nwTitle").focus({ preventScroll: true }); }, 30);
    var msg = el.querySelector("#sfMsg"), send = el.querySelector("#sfSend");
    send.onclick = function () {
      var title = el.querySelector("#nwTitle").value.trim(), body = ta.value.trim();
      var name = el.querySelector("#sfName").value.trim(), code = el.querySelector("#sfCode").value;
      msg.className = "staff-msg err";
      if (title.length < 2) { msg.textContent = "Indique le titre du cours."; return; }
      if (!body) { msg.textContent = "Le contenu du cours est vide."; return; }
      if (!name) { msg.textContent = "Indique ton nom RP."; return; }
      if (!code) { msg.textContent = "Indique le code professeur."; return; }
      var content = JSON.stringify({ title: title, subject: el.querySelector("#nwSubject").value,
        year: +el.querySelector("#nwYear").value, summary: el.querySelector("#nwSummary").value.trim(), body: body });
      send.disabled = true; msg.className = "staff-msg"; msg.textContent = "Envoi...";
      rpc("rw_submit", { p_code: code, p_kind: "nouveau", p_target: freeSlug(title), p_author: name,
                         p_comment: el.querySelector("#sfComment").value, p_content: content })
        .then(function () {
          store("rw-staff-name", name); sstore("rw-staff-code", code);
          el.querySelector(".staff-box").innerHTML = '<div class="staff-done"><h2>Cours proposé</h2><p>Merci ! Il sera publié après validation par le Ministère de la Magie.</p><button type="button" class="primary" data-close>Fermer</button></div>';
          el.querySelector("[data-close]").onclick = m.close;
          if (onDone) onDone();
        })
        .catch(function (e) { send.disabled = false; msg.className = "staff-msg err"; msg.textContent = e.message; });
    };
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".edit-link[data-kind]");
    if (b) propose(b.dataset.kind, b.dataset.target);
  });

  /* ---------- Diff ligne a ligne ---------- */
  function diff(a, b) {
    var A = a.split("\n"), B = b.split("\n"), n = A.length, m = B.length;
    if (n * m > 4e6) return [{ t: "-", s: "(texte trop long pour la comparaison)" }];
    var L = [];
    for (var i = 0; i <= n; i++) { L.push(new Uint32Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--)
      L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push({ t: " ", s: A[i] }); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: "-", s: A[i++] });
      else out.push({ t: "+", s: B[j++] });
    }
    while (i < n) out.push({ t: "-", s: A[i++] });
    while (j < m) out.push({ t: "+", s: B[j++] });
    return out;
  }
  function diffHtml(a, b) {
    var d = diff(a, b), h = "", skip = 0;
    d.forEach(function (x, k) {
      var near = d.slice(Math.max(0, k - 2), k + 3).some(function (y) { return y.t !== " "; });
      if (x.t === " " && !near) { skip++; return; }
      if (skip) { h += '<div class="d-skip">... ' + skip + " ligne(s) inchangée(s)</div>"; skip = 0; }
      h += '<div class="d-' + (x.t === "+" ? "add" : x.t === "-" ? "del" : "eq") + '"><span>' + x.t + "</span>" + (esc(x.s) || "&nbsp;") + "</div>";
    });
    if (skip) h += '<div class="d-skip">... ' + skip + " ligne(s) inchangée(s)</div>";
    return h || '<div class="d-skip">Aucune différence avec la version actuelle.</div>';
  }

  /* ---------- Portail : #/portail ---------- */
  // Tableau de bord du Portail (8)
  function dash(r, staff) {
    var L = rw().data.lessons.filter(function (l) { return l.updated; }).sort(function (a, b) { return a.updated < b.updated ? 1 : a.updated > b.updated ? -1 : 0; }).slice(0, 4);
    function tile(t, body) { return '<div class="pt-tile"><h3>' + t + "</h3>" + body + "</div>"; }
    function day(d) { var x = new Date(d + "T12:00:00"); return isNaN(x) ? d : x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); }
    return '<div class="pt-dash">' +
      tile("Propositions en attente", '<strong class="pt-big">' + r.pending.length + "</strong>" +
        (r.pending.length ? '<button type="button" class="pt-link" data-jump="ptPending">Voir la liste</button>' : "<span>Rien à valider</span>")) +
      tile("Derniers cours modifiés", '<ul class="pt-last">' + L.map(function (l) {
        return '<li><a href="#/c/' + encodeURIComponent(l.id) + '">' + esc(l.title) + "</a> <small>" + esc(l.subject) + " · " + esc(day(l.updated)) + "</small></li>";
      }).join("") + "</ul>") +
      todoTile() +
      tile("Corps enseignant", '<strong class="pt-big" id="dashProfs">…</strong><span id="dashProfsT"></span><a class="pt-link" href="#/professeurs">Ouvrir</a>') +
      (staff ? tile("Gazettes", '<span id="dashGaz">…</span><a class="pt-link" href="#/atelier">Atelier Gazette</a>') : "") +
      '<div class="pt-tile pt-reads"><h3>Cours les plus lus <small>(30 jours)</small></h3><div id="dashReads"><span>Chargement…</span></div></div>' + "</div>";
  }
  // Ce qui reste a faire : cours sans fiche de revision, sans resume ou sans annee.
  function todoTile() {
    var D = rw().data.lessons;
    var parts = [
      ["sans fiche de révision", D.filter(function (l) { return !l.fiche; })],
      ["avec une fiche à mettre à jour", D.filter(function (l) { return l.fiche && l.fiche.old; })],
      ["sans résumé", D.filter(function (l) { return !l.summary || l.summary === l.title; })],
      ["sans année", D.filter(function (l) { return !l.year; })]
    ];
    return '<div class="pt-tile pt-todo"><h3>À compléter</h3><ul>' + parts.map(function (x) {
      var n = x[1].length;
      return "<li>" + (n ? "<details><summary><strong>" + n + "</strong> cours " + x[0] + '</summary><ul class="pt-todo-l">' + x[1].map(function (l) {
        return '<li><a href="#/c/' + encodeURIComponent(l.id) + '">' + esc(l.title) + "</a> <small>" + esc(l.subject) + "</small></li>";
      }).join("") + "</ul></details>" : "<span><strong>0</strong> cours " + x[0] + "</span>") + "</li>";
    }).join("") + "</ul></div>";
  }
  function fillDash(main, ses, staff) {
    var j = main.querySelector("[data-jump]");
    if (j) j.onclick = function () { var t = main.querySelector("#" + j.dataset.jump); if (t) t.scrollIntoView({ behavior: "smooth" }); };
    var P = window.RWProfs && window.RWProfs.fetch ? window.RWProfs.fetch() : Promise.resolve(null);
    P.then(function (list) {
      var a = main.querySelector("#dashProfs"), b = main.querySelector("#dashProfsT"); if (!a || !list) return;
      var todo = list.filter(function (x) { return !String(x.name || "").trim() || x.name === "À définir"; }).length;
      a.textContent = list.length - todo;
      b.textContent = " professeur" + (list.length - todo > 1 ? "s" : "") + (staff && todo ? " · " + todo + " carte" + (todo > 1 ? "s" : "") + " à compléter" : "");
    }).catch(function () { var a = main.querySelector("#dashProfs"); if (a) a.textContent = "-"; });
    loadReads(main, ses);
    if (!staff) return;
    Promise.all(["sorcier", "poudlard"].map(function (jn) {
      return rpc("rw_gazette_number", { p_role: "staff", p_name: ses.name || "", p_secret: ses.secret, p_journal: jn, p_take: false });
    })).then(function (res) {
      var g = main.querySelector("#dashGaz"); if (!g) return;
      g.innerHTML = "Gazette du Sorcier : <strong>n°" + res[0].last + "</strong><br>Gazette de Poudlard : <strong>n°" + res[1].last + "</strong>";
    }).catch(function () { var g = main.querySelector("#dashGaz"); if (g) g.textContent = "Numéros indisponibles"; });
  }
  // Cours les plus lus (compteur anonyme rw_read : une lecture par cours, par navigateur et par jour)
  function loadReads(main, ses) {
    rpc("rw_top_reads", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret }).then(function (r) {
      var box = main.querySelector("#dashReads"); if (!box) return;
      var top = (r.top || []).filter(function (x) { return x.n30 > 0; }).slice(0, 8);
      if (!top.length) { box.innerHTML = "<span>Pas encore de lectures comptées.</span>"; return; }
      box.innerHTML = '<ol class="pt-last pt-top">' + top.map(function (x) {
        var L = lessonById(x.lesson);
        return '<li><a href="#/c/' + encodeURIComponent(x.lesson) + '">' + esc(L ? L.title : x.lesson) + "</a> <small>" + x.n30 + " lecture" + (x.n30 > 1 ? "s" : "") + "</small></li>";
      }).join("") + "</ol><span>" + (r.total30 || 0) + " lectures en tout sur 30 jours</span>";
    }).catch(function (e) {
      var box = main.querySelector("#dashReads"); if (!box) return;
      box.innerHTML = '<span class="staff-msg err">' + esc(/schema cache|Could not find/i.test(e.message) ? "Fonction absente : colle supabase/lectures_signalements.sql dans Supabase." : e.message) + "</span>";
    });
  }
  function fmtDate(s) { var d = new Date(s); return isNaN(d) ? "" : d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }); }
  function session(v) {
    if (v === undefined) { try { return JSON.parse(sstore("rw-portal") || "null"); } catch (e) { return null; } }
    sstore("rw-portal", v ? JSON.stringify(v) : "");
  }

  function portal(main) {
    var ses = session();
    var head = '<div class="wrap"><div class="hero">' + (ses ? "<h1>Portail</h1>" : '<img class="hero-logo" src="assets/logo.png" alt="Ravenwood">') +
      "<p>" + (ses ? "Espace des professeurs et du Ministère de la Magie" : "Les archives sont réservées aux professeurs et au Ministère de la Magie : connecte-toi pour y accéder.") +
      '</p><div class="ornament"></div></div>';
    if (!ses) return login(main, head);
    main.innerHTML = head + '<div id="ptBar" class="pt-bar"></div><div id="ptList"><p class="empty">Chargement...</p></div></div>';
    rpc("rw_portal", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret })
      .then(function (r) { render(main, ses, r); })
      .catch(function (e) {
        session(null);
        if (rw() && rw().route) rw().route(); else login(main, head);
        var m = main.querySelector("#ptMsg"); if (m) m.textContent = e.message;
      });
  }

  function login(main, head, error) {
    var form =
      '<div class="pt-login"><div class="staff-tabs pt-tabs"><button type="button" class="on" data-role="prof">Professeur</button><button type="button" data-role="staff">Ministère de la Magie</button><button type="button" data-role="gazette">Gazette</button></div>' +
      '<form id="ptForm" class="pt-form">' +
      '<label class="staff-full" id="ptNameRow" hidden>Nom<input id="ptName" maxlength="40" autocomplete="nickname"></label>' +
      '<label class="staff-full"><span id="ptSecretLabel">Code professeur</span><input id="ptSecret" type="password" autocomplete="current-password"></label>' +
      '<div class="staff-actions"><span id="ptMsg" class="staff-msg err" role="status"></span><button class="primary">Entrer</button></div></form></div>';
    var carte = window.RWCarte;
    main.innerHTML = carte ? '<div class="wrap">' + carte.html('<div class="mm-crest"><svg viewBox="0 0 120 20" aria-hidden="true"><path d="M2 10 q14 -9 28 0 t28 0 M62 10 q14 9 28 0 t28 0" fill="none" stroke="#4a2c17"/><path d="M60 3 l4 7 -4 7 -4 -7 z" fill="#4a2c17"/></svg></div>' +
      '<h2 class="mm-title">Portail des Archives</h2><p class="mm-sub">Réservé aux professeurs et au Ministère de la Magie.</p>' + form) + "</div>"
                           : head + form + "</div>";
    var role = "prof", f = main.querySelector("#ptForm"), msg = main.querySelector("#ptMsg");
    msg.textContent = error || "";
    main.querySelector("#ptName").value = store("rw-staff-name");
    main.querySelectorAll("[data-role]").forEach(function (b) {
      b.onclick = function () {
        role = b.dataset.role;
        main.querySelectorAll("[data-role]").forEach(function (x) { x.classList.toggle("on", x === b); });
        main.querySelector("#ptNameRow").hidden = role !== "staff";
        main.querySelector("#ptSecretLabel").textContent = role === "staff" ? "Mot de passe du Ministère" : role === "gazette" ? "Mot de passe Gazette" : "Code professeur";
        msg.textContent = "";
      };
    });
    f.onsubmit = function (e) {
      e.preventDefault();
      var name = main.querySelector("#ptName").value.trim(), secret = main.querySelector("#ptSecret").value;
      if (role === "staff" && name.length < 2) { msg.textContent = "Indique ton nom."; return; }
      if (!secret) { msg.textContent = role === "staff" ? "Indique le mot de passe du Ministère." : role === "gazette" ? "Indique le mot de passe Gazette." : "Indique le code professeur."; return; }
      msg.className = "staff-msg"; msg.textContent = "Connexion...";
      rpc("rw_portal", { p_role: role, p_name: name, p_secret: secret }).then(function () {
        if (role === "staff") store("rw-staff-name", name); else if (role === "prof") sstore("rw-staff-code", secret);
        session({ role: role, name: role === "staff" ? name : "", secret: secret });
        if (role === "gazette") { location.hash = "#/atelier"; if (rw() && rw().route) rw().route(); return; }
        if (rw() && rw().route) rw().route(); else portal(main);
      }).catch(function (err) { msg.className = "staff-msg err"; msg.textContent = err.message; });
    };
    function focus() { var i = main.querySelector("#ptSecret"); if (i) i.focus({ preventScroll: true }); }
    if (carte) carte.bind(main, focus); else setTimeout(focus, 30);
  }

  function render(main, ses, r) {
    if (r.role === "gazette") {
      main.querySelector("#ptBar").innerHTML = '<span>Connecté : <strong>Gazette</strong></span><span class="pt-actions"><button type="button" id="ptOut">Se déconnecter</button></span>';
      main.querySelector("#ptOut").onclick = function () { session(null); location.hash = "#/"; if (rw() && rw().route) rw().route(); };
      main.querySelector("#ptList").innerHTML = '<div class="pt-enter"><a class="pt-enter-btn" href="#/atelier">Entrer dans l\'Atelier Gazette &rsaquo;</a></div>' +
        '<p class="pt-help">Ce mot de passe donne accès uniquement à l\'Atelier Gazette.</p>';
      return;
    }
    var staff = r.role === "staff";
    main.querySelector("#ptBar").innerHTML =
      '<span>Connecté : <strong>' + (staff ? "Ministère de la Magie - " + esc(r.name) : "Professeur") + '</strong></span>' +
      '<span class="pt-actions"><button type="button" id="ptReload">Actualiser</button><button type="button" id="ptOut">Se déconnecter</button></span>';
    main.querySelector("#ptReload").onclick = function () { portal(main); };
    main.querySelector("#ptOut").onclick = function () { session(null); location.hash = "#/"; if (rw() && rw().route) rw().route(); };

    var h = dash(r, staff) + '<div class="pt-enter"><a class="pt-enter-btn" href="#/archives">Entrer dans la salle des archives &rsaquo;</a>' +
      '<a class="pt-enter-btn pt-enter-alt" href="#/professeurs">Corps enseignant &rsaquo;</a></div>' +
      '<div class="pt-new"><button type="button" class="seal-btn" id="ptNew"><span class="wax"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span><span class="lbl">Proposer un nouveau cours</span></button></div>' +
      '<p class="pt-help">Pour modifier un cours existant : ouvre-le, puis clique sur le cachet <em>Proposer une modification</em> en bas de la page.' +
      (staff ? "" : " Le Ministère de la Magie valide ensuite les propositions.") + "</p>";
    h += '<h2 class="rules-h" id="ptPending">En attente (' + r.pending.length + ")</h2>";
    if (!r.pending.length) h += '<p class="empty adm-empty">Aucune suggestion en attente.</p>';
    if (staff) { h = tokenNotice(r) + h; try { sessionStorage.setItem("rw-token", JSON.stringify({ token_expiry: r.token_expiry, token_status: r.token_status })); } catch (e) {} }
    r.pending.forEach(function (s) {
      var isNew = s.kind === "nouveau", isRules = s.kind === "reglement", nc = isNew ? parseNew(s.content) : null;
      var cur = currentText(s.kind, s.target), prop = isRules ? prettyJson(s.content) : s.content;
      // Base = version sur laquelle le professeur a travaille (anciennes suggestions : version actuelle).
      var base = s.base != null ? (isRules ? prettyJson(s.base) : s.base) : cur;
      var changed = !isNew && s.base != null && (isRules ? prettyJson(s.base) !== prettyJson(cur) : normText(s.base) !== normText(cur));
      var gone = s.kind === "cours" && !lessonById(s.target);
      var kindLabel = isNew ? "Nouveau cours" : s.kind === "cours" ? "Cours" : "Règlement";
      h += '<article class="lesson adm-card' + (isNew ? " adm-new" : "") + (changed ? " adm-conflict" : "") + '" data-id="' + s.id + '"><header><div class="meta">' + esc(kindLabel) + " · #" + s.id + " · " + esc(fmtDate(s.created_at)) + "</div>" +
        "<h2>" + esc(targetLabel(s.kind, s.target, s.content)) + '</h2><div class="meta">proposé' + (isNew ? "" : "e") + ' par <strong>' + esc(s.author) + "</strong></div>" +
        (isNew && nc.summary ? '<p class="summary">Résumé : ' + esc(nc.summary) + "</p>" : "") +
        (s.comment ? '<p class="summary">' + esc(s.comment) + "</p>" : "") + "</header>" +
        metaChanges(s) +
        (gone ? '<p class="adm-warn">Ce cours n\'est plus sur le site (retiré ou renommé).</p>' : "") +
        (changed ? '<p class="adm-warn"><strong>Le cours a été modifié depuis cette proposition.</strong> Regarde l\'onglet « Modifié depuis » : ' +
                   'publier remplacerait ces modifications par la version du professeur.</p>' : "") +
        (staff && s.error ? '<p class="staff-msg err">Dernière tentative : ' + esc(s.error) + "</p>" : "") +
        (isNew
          ? '<div class="adm-tabs"><button type="button" class="on" data-v="prev">Aperçu du cours</button><button type="button" data-v="src">Texte brut</button></div>' +
            '<div class="md sf-prev" data-view="prev">' + rw().md(nc.body || "") + "</div>" +
            '<div class="diff" data-view="src" hidden>' + diffHtml("", nc.body || "") + "</div>"
          : '<div class="adm-tabs"><button type="button" class="on" data-v="diff">Changements proposés</button>' +
            (changed ? '<button type="button" data-v="since">Modifié depuis</button>' : "") +
            (s.kind === "cours" ? '<button type="button" data-v="prev">Rendu final</button>' : "") + "</div>" +
            '<div class="diff" data-view="diff">' + diffHtml(base, prop) + "</div>" +
            (changed ? '<div class="diff" data-view="since" hidden>' + diffHtml(base, cur) + "</div>" : "") +
            (s.kind === "cours" ? '<div class="md sf-prev" data-view="prev" hidden>' + rw().md(s.content) + "</div>" : "")) +
        (staff ? '<div class="staff-actions"><span class="staff-msg" role="status"></span><button type="button" data-act="reject">Refuser</button><button type="button" class="primary" data-act="accept">Accepter et publier</button></div>'
               : '<div class="staff-actions"><span class="staff-msg">En attente de validation par le Ministère de la Magie.</span></div>') +
        "</article>";
    });
    if (staff) h += staffTools();
    if (r.done.length) h += '<h2 class="rules-h">Historique</h2><ul class="adm-done">' + r.done.map(historyItem).join("") + "</ul>";
    var list = main.querySelector("#ptList");
    list.innerHTML = h;
    fillDash(main, ses, staff);
    list.querySelector("#ptNew").onclick = function () { proposeNew(ses, function () { refreshList(main); }); };
    if (staff) bindStaffTools(main, list, ses);
    list.querySelectorAll(".adm-card").forEach(function (card) {
      card.querySelectorAll("[data-v]").forEach(function (b) {
        b.onclick = function () {
          card.querySelectorAll("[data-v]").forEach(function (x) { x.classList.toggle("on", x === b); });
          card.querySelectorAll("[data-view]").forEach(function (v) { v.hidden = v.dataset.view !== b.dataset.v; });
        };
      });
      if (!staff) return;
      var out = card.querySelector(".staff-actions .staff-msg"), acts = card.querySelector(".staff-actions");
      function go(acc, extra) {
        card.querySelectorAll(".staff-actions button").forEach(function (x) { x.disabled = true; });
        out.className = "staff-msg"; out.textContent = acc ? "Publication..." : "...";
        var args = { p_name: ses.name, p_password: ses.secret, p_id: +card.dataset.id };
        for (var k in extra) args[k] = extra[k];
        rpc(acc ? "rw_staff_accept" : "rw_staff_reject", args)
          .then(function () {
            card.classList.add("adm-ok");
            out.textContent = acc ? "Publié." : "Refusée.";
            if (acc) watchDeploy(main);
            setTimeout(function () { refreshList(main); }, 900);
          })
          .catch(function (e) {
            card.querySelectorAll(".staff-actions button").forEach(function (x) { x.disabled = false; });
            out.className = "staff-msg err"; out.textContent = e.message;
            if (acc && e.data && e.data.conflict && !acts.querySelector("[data-force]")) {
              out.textContent = e.message + " Vérifie l'onglet « Modifié depuis » (après Actualiser).";
              var f = document.createElement("button");
              f.type = "button"; f.className = "danger"; f.dataset.force = "1"; f.textContent = "Publier quand même";
              f.onclick = function () {
                if (confirm("Publier la version du professeur ? Les modifications faites sur le cours depuis sa proposition seront remplacées.")) go(true, { p_force: true });
              };
              acts.appendChild(f);
            }
          });
      }
      card.querySelector('[data-act="accept"]').onclick = function () {
        if (confirm(card.classList.contains("adm-conflict")
          ? "Le cours a changé depuis cette proposition. Publier quand même la version du professeur (les autres modifications seront remplacées) ?"
          : "Publier cette modification sur le site ?")) go(true, card.classList.contains("adm-conflict") ? { p_force: true } : {});
      };
      card.querySelector('[data-act="reject"]').onclick = function () {
        var note = prompt("Refuser cette suggestion ?\nNote pour le professeur (facultatif) :", "");
        if (note === null) return;
        go(false, { p_note: note.trim() });
      };
    });
  }

  /* ---------- Portail : elements du staff ---------- */
  function tokenNotice(r) {
    var bad = r.token_status === "401", exp = r.token_expiry ? new Date(String(r.token_expiry).replace(" UTC", "Z").replace(" ", "T")) : null;
    var days = exp && !isNaN(exp) ? Math.floor((exp - Date.now()) / 864e5) : null;
    var when = days !== null ? exp.toLocaleDateString("fr-FR", { dateStyle: "long" }) : "";
    if (bad || (days !== null && days < 0))
      return '<p class="adm-warn pt-token"><strong>Le jeton GitHub a expiré.</strong> Plus rien ne peut être publié tant qu\'il n\'est pas renouvelé (voir le README du dépôt, section « Jeton GitHub »).</p>';
    if (days !== null && days <= 21)
      return '<p class="adm-warn pt-token"><strong>Le jeton GitHub expire dans ' + days + " jour" + (days > 1 ? "s" : "") + "</strong> (" + esc(when) + "). Pense à le renouveler (README, section « Jeton GitHub »).</p>";
    return days !== null ? '<p class="pt-token-ok">Jeton GitHub valable jusqu\'au ' + esc(when) + ".</p>" : "";
  }
  function metaChanges(s) {
    if (s.kind !== "cours" || !s.meta) return "";
    var l = lessonById(s.target) || {}, rows = [], M = s.meta;
    if (M.title !== l.title) rows.push(["Titre", l.title, M.title]);
    if ((M.summary || "") !== (l.summary || "")) rows.push(["Résumé", l.summary, M.summary]);
    if (+M.year !== +l.year) rows.push(["Année", rw().yearLabel(+l.year || 0), rw().yearLabel(+M.year || 0)]);
    if (!rows.length) return "";
    return '<ul class="adm-meta">' + rows.map(function (x) {
      return "<li><strong>" + x[0] + ' :</strong> <del>' + (esc(x[1]) || "(vide)") + "</del> &rarr; <ins>" + (esc(x[2]) || "(vide)") + "</ins></li>";
    }).join("") + "</ul>";
  }
  function historyItem(s) {
    var by = " · par <strong>" + esc(s.decided_by || s.author) + "</strong> · " + esc(fmtDate(s.decided_at));
    if (s.kind === "retrait") return '<li><span class="st-removed">Cours retiré</span> #' + s.id + " · " + esc(s.target) + (s.comment ? " · raison : " + esc(s.comment) : "") + by + "</li>";
    if (s.kind === "restauration") return '<li><span class="st-accepted">Cours restauré</span> #' + s.id + " · " + esc(targetLabel("cours", s.target)) + by + "</li>";
    if (s.kind === "codes") return '<li><span class="st-codes">Codes</span> #' + s.id + " · " + esc(ministere(s.comment)) + by + "</li>";
    var kl = s.kind === "nouveau" ? "Nouveau cours " : "", ok = s.status === "accepted";
    return '<li><span class="st-' + s.status + '">' + kl + (ok ? (kl ? "accepté" : "Acceptée") : (kl ? "refusé" : "Refusée")) + "</span> #" + s.id + " · " +
      esc(targetLabel(s.kind, s.target)) + (s.meta ? " (titre / résumé / année)" : "") + " · proposée par " + esc(s.author) +
      (s.decided_by ? " · " + (ok ? "validée" : "refusée") + " par <strong>" + esc(s.decided_by) + "</strong>" : "") +
      " · " + esc(fmtDate(s.decided_at)) + (s.note ? '<div class="adm-note">Note du Ministère : ' + esc(s.note) + "</div>" : "") + "</li>";
  }
  function staffTools() {
    var R = rw().data.retired || [];
    var h = '<h2 class="rules-h">Gestion</h2><div class="pt-tools">';
    h += '<details class="pt-box" id="rpBox"><summary>Signalements d\'erreurs <span id="rpCount"></span></summary><div id="rpList"><p class="empty">Chargement...</p></div>' +
      '<form id="rhForm" class="pt-form" autocomplete="off"><p class="pt-help">Envoyer chaque nouveau signalement dans un salon Discord du staff (sans mention). <span id="rhState"></span></p>' +
      '<label class="staff-full">Webhook Discord des signalements (vide = plus d’envoi)<input id="rhUrl" type="url" placeholder="https://discord.com/api/webhooks/..."></label>' +
      '<div class="staff-actions"><span class="staff-msg" id="rhMsg" role="status"></span><button class="primary">Enregistrer</button></div></form></details>';
    h += '<details class="pt-box" id="anBox"><summary>Annonce de l\'accueil</summary><form id="anForm" class="pt-form" autocomplete="off">' +
      '<p class="pt-help">Affichée en haut de la salle des archives pour tous les professeurs. Laisse le texte vide pour retirer l\'annonce.</p>' +
      '<label class="staff-full">Texte (500 caractères max.)<textarea id="anText" rows="3" maxlength="500"></textarea></label>' +
      '<div class="staff-row"><label>Afficher jusqu\'au (facultatif)<input id="anUntil" type="date"></label></div>' +
      '<label class="pt-check"><input id="anDiscord" type="checkbox"> Publier aussi sur Discord (salon du webhook de la Gazette)</label>' +
      '<div class="staff-actions"><span class="staff-msg" id="anMsg" role="status"></span><button class="primary">Enregistrer</button></div></form></details>';
    h += '<details class="pt-box"><summary>Cours retirés (' + R.length + ")</summary>" +
      (R.length ? '<ul class="pt-retired">' + R.map(function (c) {
        return '<li><span><strong>' + esc(c.title) + "</strong> <small>" + esc(c.subject) + '</small></span><button type="button" data-restore="' + esc(c.id) + '">Restaurer</button></li>';
      }).join("") + "</ul>" : '<p class="empty">Aucun cours retiré.</p>') + '<span class="staff-msg" id="rsMsg" role="status"></span></details>';
    h += '<details class="pt-box"><summary>Codes d\'accès</summary><form id="cdForm" class="pt-form" autocomplete="off">' +
      '<p class="pt-help">Laisse un champ vide pour ne pas le changer. Pense à prévenir les professeurs / le Ministère du nouveau code.</p>' +
      '<label class="staff-full">Nouveau code professeur (4 caractères min.)<input id="cdProf" type="password" autocomplete="new-password"></label>' +
      '<div class="staff-row"><label>Nouveau mot de passe du Ministère (10 caractères min.)<input id="cdStaff" type="password" autocomplete="new-password"></label>' +
      '<label>Confirmer le mot de passe du Ministère<input id="cdStaff2" type="password" autocomplete="new-password"></label></div>' +
      '<label class="staff-full">Nouveau mot de passe Gazette (4 caractères min., accès à l\'Atelier Gazette uniquement)<input id="cdGaz" type="password" autocomplete="new-password"></label>' +
      '<div class="staff-actions"><span class="staff-msg" id="cdMsg" role="status"></span><button class="primary">Enregistrer</button></div></form></details>';
    return h + "</div>";
  }
  function bindStaffTools(main, list, ses) {
    var rmsg = list.querySelector("#rsMsg");
    list.querySelectorAll("[data-restore]").forEach(function (b) {
      b.onclick = function () {
        var li = b.closest("li"), title = li.querySelector("strong").textContent;
        if (!confirm("Restaurer « " + title + " » sur le site ?")) return;
        b.disabled = true; rmsg.className = "staff-msg"; rmsg.textContent = "Restauration...";
        rpc("rw_staff_restore", { p_name: ses.name, p_password: ses.secret, p_target: b.dataset.restore })
          .then(function () { li.classList.add("adm-ok"); rmsg.textContent = "« " + title + " » restauré : il revient sur le site dans 1 à 2 minutes."; watchDeploy(main); })
          .catch(function (e) { b.disabled = false; rmsg.className = "staff-msg err"; rmsg.textContent = e.message; });
      };
    });
    // Signalements d'erreurs envoyes depuis les cours
    var rpList = list.querySelector("#rpList"), rpCount = list.querySelector("#rpCount");
    function loadReports() {
      rpc("rw_staff_reports", { p_name: ses.name, p_password: ses.secret }).then(function (r) {
        var open = r.open || [], done = r.done || [];
        rpCount.textContent = "(" + open.length + ")";
        var hs = list.querySelector("#rhState"); if (hs) hs.textContent = r.hook ? "Webhook enregistré : les signalements sont envoyés sur Discord." : "Aucun webhook enregistré.";
        rpCount.classList.toggle("pt-hot", open.length > 0);
        function item(x, isOpen) {
          var L = lessonById(x.target);
          return '<li data-rid="' + x.id + '"><div><a href="#/c/' + encodeURIComponent(x.target) + '">' + esc(L ? L.title : x.target) + "</a>" +
            (x.passage ? " <small>· " + esc(x.passage) + "</small>" : "") + '<p>' + esc(x.message) + "</p><small>" + esc(x.author) + " · " + esc(fmtDate(x.created_at)) +
            (isOpen ? "" : " · traité par " + esc(x.done_by || "?")) + "</small></div>" +
            (isOpen ? '<button type="button" data-rclose="' + x.id + '">Traité</button>' : "") + "</li>";
        }
        rpList.innerHTML = (open.length ? '<ul class="pt-reports">' + open.map(function (x) { return item(x, true); }).join("") + "</ul>" : '<p class="empty">Aucun signalement en attente.</p>') +
          (done.length ? '<details class="pt-rdone"><summary>Déjà traités (' + done.length + ')</summary><ul class="pt-reports">' + done.map(function (x) { return item(x, false); }).join("") + "</ul></details>" : "") +
          '<span class="staff-msg" id="rpMsg2" role="status"></span>';
        rpList.querySelectorAll("[data-rclose]").forEach(function (b) {
          b.onclick = function () {
            b.disabled = true;
            rpc("rw_staff_report_close", { p_name: ses.name, p_password: ses.secret, p_id: +b.dataset.rclose })
              .then(loadReports)
              .catch(function (e) { b.disabled = false; var o = rpList.querySelector("#rpMsg2"); o.className = "staff-msg err"; o.textContent = e.message; });
          };
        });
      }).catch(function (e) {
        rpList.innerHTML = '<p class="staff-msg err">' + esc(/schema cache|Could not find/i.test(e.message) ? "Fonction absente : colle supabase/infos_signalements.sql dans Supabase." : e.message) + "</p>";
      });
    }
    loadReports();
    var rh = list.querySelector("#rhForm");
    if (rh) rh.onsubmit = function (e) {
      e.preventDefault();
      var url = rh.querySelector("#rhUrl").value.trim(), m = rh.querySelector("#rhMsg");
      if (!url && !confirm("Arrêter l'envoi des signalements sur Discord ?")) return;
      m.className = "staff-msg"; m.textContent = "Enregistrement...";
      rpc("rw_staff_set_reports_webhook", { p_name: ses.name, p_password: ses.secret, p_url: url }).then(function () {
        rh.querySelector("#rhUrl").value = ""; m.textContent = url ? "Webhook enregistré." : "Envoi sur Discord arrêté."; loadReports();
      }).catch(function (err) {
        m.className = "staff-msg err"; m.textContent = /schema cache|Could not find/i.test(err.message) ? "Fonction absente : colle supabase/lectures_signalements.sql dans Supabase." : err.message;
      });
    };
    // Annonce de l'accueil
    var af = list.querySelector("#anForm"), amsg = list.querySelector("#anMsg");
    rpc("rw_infos", {}).then(function (r) {
      var a = r.announce; if (!a) return;
      af.querySelector("#anText").value = a.text || ""; af.querySelector("#anUntil").value = a.until || "";
    }).catch(function () {});
    af.onsubmit = function (e) {
      e.preventDefault();
      var t = af.querySelector("#anText").value.trim(), u = af.querySelector("#anUntil").value;
      amsg.className = "staff-msg"; amsg.textContent = "Enregistrement...";
      rpc("rw_staff_set_announce", { p_name: ses.name, p_password: ses.secret, p_text: t, p_until: u || null })
        .then(function () {
          try { sessionStorage.removeItem("rw-infos"); } catch (x) {}
          var dc = af.querySelector("#anDiscord");
          if (!t || !dc.checked) { amsg.textContent = t ? "Annonce publiée." : "Annonce retirée."; return; }
          amsg.textContent = "Annonce publiée, envoi sur Discord...";
          return rpc("rw_staff_announce_discord", { p_name: ses.name, p_password: ses.secret })
            .then(function () { dc.checked = false; amsg.textContent = "Annonce publiée et envoyée sur Discord."; })
            .catch(function (err) {
              amsg.className = "staff-msg err";
              amsg.textContent = "Annonce publiée, mais pas envoyée sur Discord : " + (/schema cache|Could not find/i.test(err.message) ? "colle supabase/annonce_discord.sql dans Supabase." : err.message);
            });
        })
        .catch(function (err) { amsg.className = "staff-msg err"; amsg.textContent = err.message; });
    };
    var f = list.querySelector("#cdForm"), cmsg = list.querySelector("#cdMsg");
    f.onsubmit = function (e) {
      e.preventDefault();
      var prof = f.querySelector("#cdProf").value, pw = f.querySelector("#cdStaff").value, pw2 = f.querySelector("#cdStaff2").value, gz = f.querySelector("#cdGaz").value;
      cmsg.className = "staff-msg err";
      if (!prof && !pw && !gz) { cmsg.textContent = "Rien à changer."; return; }
      if (gz && gz.length < 4) { cmsg.textContent = "Mot de passe Gazette : 4 caractères minimum."; return; }
      if (prof && prof.length < 4) { cmsg.textContent = "Code professeur : 4 caractères minimum."; return; }
      if (pw && pw.length < 10) { cmsg.textContent = "Mot de passe du Ministère : 10 caractères minimum."; return; }
      if (pw !== pw2) { cmsg.textContent = "Les deux mots de passe du Ministère ne correspondent pas."; return; }
      var what = [prof && "le code professeur", pw && "le mot de passe du Ministère", gz && "le mot de passe Gazette"].filter(Boolean).join(" et ");
      if (!confirm("Changer " + what + " ? Les anciens ne marcheront plus.")) return;
      cmsg.className = "staff-msg"; cmsg.textContent = "Enregistrement...";
      rpc("rw_staff_set_codes", gz ? { p_name: ses.name, p_password: ses.secret, p_prof_code: prof, p_staff_password: pw, p_gazette_password: gz }
                                    : { p_name: ses.name, p_password: ses.secret, p_prof_code: prof, p_staff_password: pw })
        .then(function () {
          if (pw) { ses.secret = pw; session(ses); }
          if (prof) sstore("rw-staff-code", "");
          f.reset(); cmsg.textContent = "Codes enregistrés.";
          setTimeout(function () { refreshList(main); }, 1200);
        })
        .catch(function (err) { cmsg.className = "staff-msg err"; cmsg.textContent = err.message; });
    };
  }

  // Recharge la liste sans perdre le bandeau de mise a jour.
  function refreshList(main) {
    var ses = session();
    if (!ses || !main.querySelector("#ptList")) return;
    rpc("rw_portal", { p_role: ses.role, p_name: ses.name || "", p_secret: ses.secret })
      .then(function (r) { render(main, ses, r); showDeployBanner(main); })
      .catch(function () {});
  }

  // Apres une acceptation : surveille la nouvelle version du site (numero ?v= de index.html)
  // et recharge la page des qu'elle est en ligne (au plus 5 minutes).
  var deploy = null;
  function currentVersion(html) {
    var m = /app\.js\?v=(\w+)/.exec(html);
    return m ? m[1] : "";
  }
  function showDeployBanner(main) {
    if (!deploy) return;
    var bar = main.querySelector("#ptBar");
    if (!bar || bar.querySelector(".pt-deploy")) return;
    var d = document.createElement("div");
    d.className = "pt-deploy";
    d.textContent = "Mise à jour du site en cours... la page se rechargera automatiquement.";
    bar.appendChild(d);
  }
  function watchDeploy(main) {
    var mine = currentVersion(document.documentElement.innerHTML);
    var start = Date.now();
    if (deploy) clearInterval(deploy);
    deploy = setInterval(function () {
      if (Date.now() - start > 5 * 60 * 1000) {
        clearInterval(deploy); deploy = null;
        var b = document.querySelector(".pt-deploy");
        if (b) b.textContent = "Le site met plus de temps que prévu : recharge la page (Ctrl+F5) dans quelques minutes.";
        return;
      }
      fetch("index.html?n=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var v = currentVersion(html);
          if (v && mine && v !== mine) { clearInterval(deploy); deploy = null; location.reload(); }
        })
        .catch(function () {});
    }, 10000);
    showDeployBanner(main);
  }

  /* ---------- Staff : retirer un cours (depuis la page du cours) ---------- */
  function decorateLesson(main, l) {
    var ses = session();
    var row = main.querySelector(".seal-row");
    if (!ses || !row || (ses.role !== "staff" && ses.role !== "prof")) return;
    var rb = document.createElement("button");
    rb.type = "button"; rb.className = "seal-btn seal-report";
    rb.innerHTML = '<span class="wax"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg></span><span class="lbl">Signaler une erreur</span>';
    row.appendChild(rb);
    rb.onclick = function () { reportLesson(ses, l, main); };
    if (ses.role !== "staff") return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "seal-btn seal-black";
    b.innerHTML = '<span class="wax"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg></span><span class="lbl">Retirer ce cours <small>(Ministère)</small></span>';
    row.appendChild(b);
    b.onclick = function () { removeLesson(ses, l); };
  }
  // Signalement rapide d'une erreur (coquille, date fausse...) : relu par le Ministere dans le portail.
  function reportLesson(ses, l, main) {
    var secs = Array.prototype.map.call(main.querySelectorAll(".md h2[id^=sec-], .md h3[id^=sec-]"), function (h) {
      return h.textContent.replace(/¶$/, "").trim();
    });
    var m = modal(
      '<div class="staff-head"><h2>Signaler une erreur</h2><button type="button" class="x" data-close aria-label="Fermer">&times;</button></div>' +
      '<p class="staff-sub">' + esc(l.title) + " (" + esc(l.subject) + ")</p>" +
      (secs.length ? '<label class="staff-full">Passage concerné<select id="rpSec"><option value="">Tout le cours / je ne sais pas</option>' +
        secs.map(function (s) { return "<option>" + esc(s.slice(0, 200)) + "</option>"; }).join("") + "</select></label>" : "") +
      '<label class="staff-full">Quelle erreur ?<textarea id="rpMsg" rows="5" maxlength="1000" placeholder="Ex. : la date d\'invention est 1612, pas 1621."></textarea></label>' +
      '<p class="pt-help">Le Ministère de la Magie verra ton signalement dans le portail. Pour réécrire un passage, utilise plutôt « Proposer une modification ».</p>' +
      '<div class="staff-actions"><span id="rpOut" class="staff-msg" role="status"></span><button type="button" data-close>Annuler</button><button type="button" class="primary" id="rpGo">Envoyer</button></div>');
    var el = m.el, out = el.querySelector("#rpOut"), go = el.querySelector("#rpGo"), ta = el.querySelector("#rpMsg");
    setTimeout(function () { ta.focus({ preventScroll: true }); }, 30);
    go.onclick = function () {
      var msg = ta.value.trim(), sec = el.querySelector("#rpSec");
      out.className = "staff-msg err";
      if (msg.length < 3) { out.textContent = "Décris l'erreur en quelques mots."; return; }
      go.disabled = true; out.className = "staff-msg"; out.textContent = "Envoi...";
      rpc("rw_report", { p_role: ses.role, p_name: ses.name || store("rw-staff-name") || "", p_secret: ses.secret, p_target: l.id, p_passage: sec ? sec.value : "", p_message: msg })
        .then(function () {
          el.querySelector(".staff-box").innerHTML = '<div class="staff-done"><h2>Merci</h2><p>Le signalement a été transmis au Ministère.</p><button type="button" class="primary" data-close>Fermer</button></div>';
          el.querySelector("[data-close]").onclick = m.close;
        })
        .catch(function (e) { go.disabled = false; out.className = "staff-msg err"; out.textContent = e.message; });
    };
  }
  function removeLesson(ses, l) {
    var m = modal(
      '<div class="staff-head"><h2>Retirer ce cours</h2><button type="button" class="x" data-close aria-label="Fermer">&times;</button></div>' +
      '<p class="staff-sub">' + esc(l.title) + " (" + esc(l.subject) + ", " + esc(rw().yearLabel(l.year)) + ")</p>" +
      '<p class="rm-warn">Le cours disparaîtra du site. Il reste archivé et peut être restauré si besoin. Les suggestions en attente sur ce cours seront refusées.</p>' +
      '<label class="staff-full">Raison du retrait<input id="rmReason" maxlength="1000" placeholder="Ex. : doublon du cours ..."></label>' +
      '<label class="staff-full">Pour confirmer, tape le titre du cours : <strong>' + esc(l.title) + '</strong><input id="rmTitle" autocomplete="off"></label>' +
      '<div class="staff-actions"><span id="rmMsg" class="staff-msg" role="status"></span><button type="button" data-close>Annuler</button><button type="button" class="danger" id="rmGo">Retirer le cours</button></div>');
    var el = m.el, msg = el.querySelector("#rmMsg"), go = el.querySelector("#rmGo");
    setTimeout(function () { el.querySelector("#rmReason").focus({ preventScroll: true }); }, 30);
    go.onclick = function () {
      var reason = el.querySelector("#rmReason").value.trim();
      msg.className = "staff-msg err";
      if (reason.length < 3) { msg.textContent = "Indique la raison du retrait."; return; }
      if (el.querySelector("#rmTitle").value.trim().toLowerCase() !== l.title.trim().toLowerCase()) { msg.textContent = "Le titre ne correspond pas."; return; }
      go.disabled = true; msg.className = "staff-msg"; msg.textContent = "Retrait...";
      rpc("rw_staff_remove", { p_name: ses.name, p_password: ses.secret, p_target: l.id, p_reason: reason })
        .then(function () {
          el.querySelector(".staff-box").innerHTML = '<div class="staff-done"><h2>Cours retiré</h2><p>Il disparaîtra du site dans 1 à 2 minutes (la page se mettra à jour toute seule).</p><button type="button" class="primary" data-close>Fermer</button></div>';
          el.querySelector("[data-close]").onclick = function () { m.close(); location.hash = "#/portail"; };
        })
        .catch(function (e) { go.disabled = false; msg.className = "staff-msg err"; msg.textContent = e.message; });
    };
  }

  // avertissement du jeton (memorise a la connexion staff) : repris dans l'Atelier, la ou on publie
  function tokenWarn() { try { var t = JSON.parse(sessionStorage.getItem("rw-token") || "null"); return t ? tokenNotice(t).replace(/<p class="pt-token-ok">.*<\/p>/, "") : ""; } catch (e) { return ""; } }
  window.RWStaff = { tokenWarn: tokenWarn, portal: portal, decorateLesson: decorateLesson, rpc: rpc, modal: modal, session: function () { return session(); } };
})();
