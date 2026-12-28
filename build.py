# Construit le site dans _site/ a partir de content/ (cours + reglement) et src/ (gabarit).
# Usage : python build.py        (necessite PyYAML)
# Lance automatiquement par GitHub Actions a chaque modification de la branche main.
import json, re, shutil, subprocess, sys, time
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent / "tools"))
from mise_en_page import format_body  # mise en page automatique des cours bruts (modele Accio)

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_site"

SUBJECTS = [
    "Métamorphose", "Sortilège", "Défense contre les forces du mal", "Potions", "Botanique",
    "Histoire de la magie", "Divination", "Astronomie", "Étude des créatures magiques", "Étude moldue",
]
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,99}$")
IMG_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")


def slugify(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def fiche_source(meta, body):
    """Empreinte du cours, gardee dans sa fiche : si elle change, la fiche est a mettre a jour."""
    import hashlib
    t = str(meta.get("title") or "") + "\n" + body.replace("\r\n", "\n").strip()
    return hashlib.sha256(t.encode("utf-8")).hexdigest()[:16]


def read_md(path):
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"^---\n(.*?)\n---\n?(.*)$", text, re.S)
    if not m:
        raise ValueError("en-tete YAML manquant")
    meta = yaml.safe_load(m.group(1)) or {}
    return meta, m.group(2).strip()


def clean_images(body, errors, name):
    # Seules les images du site (assets/img/...) sont gardees ; tout lien externe est retire.
    def rep(m):
        src = m.group(2).lstrip("/")
        if re.fullmatch(r"assets/img/[A-Za-z0-9._-]+", src) and (ROOT / "src" / src).exists():
            return f"![{m.group(1)}]({src})"
        errors.append(f"{name}: image ignoree ({m.group(2)})")
        return ""
    return IMG_RE.sub(rep, body)


GAZ_FILE_RE = re.compile(r"^\d{8}-\d{6}-(sorcier|gothique|poudlard)\.(gif|png)$")


def publish_gazette(errors):
    # Gazettes publiees dans le jeu (Atelier > Publier dans le jeu) : content/gazette/ -> _site/gazette/.
    # Le serveur du jeu lit gazette/editions.json ; seules les editions dont l'image existe sont gardees.
    src = ROOT / "content" / "gazette"
    dst = OUT / "gazette"
    dst.mkdir(exist_ok=True)
    editions = []
    if (src / "editions.json").exists():
        try:
            raw = json.loads((src / "editions.json").read_text(encoding="utf-8"))
        except Exception as e:
            errors.append(f"gazette/editions.json: {e}")
            raw = []
        for e in raw if isinstance(raw, list) else []:
            name = str(e.get("id") or "")
            if not GAZ_FILE_RE.match(name) or not (src / name).exists():
                errors.append(f"gazette: edition ignoree ({name or '?'})")
                continue
            shutil.copy2(src / name, dst / name)
            editions.append({
                "id": name, "image": "gazette/" + name, "journal": str(e.get("journal") or ""),
                "num": str(e.get("num") or "")[:20], "title": str(e.get("title") or "")[:200],
                "ticker": [str(t)[:160] for t in (e.get("ticker") or []) if str(t).strip()][:10],
                "date": str(e.get("date") or ""), "by": str(e.get("by") or "")[:60],
            })
    (dst / "editions.json").write_text(json.dumps(editions, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(editions)} gazette(s) publiee(s) pour le jeu")


LINK_RE = re.compile(r"(?<!!)\[([^\]]+)\]\(([^)\s]+)\)")
WIKI_RE = re.compile(r"\[\[([^\]|\n]{1,100})(?:\|[^\]\n]{1,100})?\]\]")


def git_history():
    # Historique des cours d'apres le depot (necessite un clone complet : fetch-depth 0 dans le workflow).
    # Renvoie {id: [(date ISO, message), ...]} du plus recent au plus ancien ; {} si git est absent.
    try:
        out = subprocess.run(["git", "log", "--format=%x1e%cI%x1f%s", "--name-only", "--", "content/cours"],
                             cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=60).stdout
    except Exception:
        return {}
    hist = {}
    for block in out.split("\x1e")[1:]:
        head, _, files = block.partition("\n")
        date, _, msg = head.partition("\x1f")
        for f in files.split("\n"):
            f = f.strip()
            if f.startswith("content/cours/") and f.endswith(".md"):
                hist.setdefault(f[len("content/cours/"):-3], []).append((date.strip(), msg.strip()))
    return hist


HIST_RES = [
    (re.compile(r"^Nouveau cours #\d+ de (.+?), valid[ée]e? par (.+?) :"), "Créé par {0}, validé par {1}"),
    (re.compile(r"^Suggestion #\d+ de (.+?), valid[ée]e? par (.+?) :"), "Modifié par {0}, validé par {1}"),
    (re.compile(r"^Cours restaur[ée] par (.+?) :"), "Restauré par {0}"),
]


def hist_label(msg):
    for rx, fmt in HIST_RES:
        m = rx.match(msg)
        if m:
            return fmt.format(*[g.strip()[:60] for g in m.groups()])
    return "Mise à jour des archives"
HASH_RE = re.compile(r"#/c/([a-z0-9-]+)")


def check_content(lessons, retired, errors):
    # Controles avant mise en ligne : liens, doublons, fiches orphelines ou incompletes.
    ids = {l["id"] for l in lessons}
    titles = {slugify(l["title"]) for l in lessons}
    seen = {}
    for l in lessons:
        name = l["id"] + ".md"
        for m in LINK_RE.finditer(l["content"]):
            errors.append(f"{name}: lien Markdown non affiche par le site ([{m.group(1)[:40]}]({m.group(2)[:60]}))")
        for m in WIKI_RE.finditer(l["content"]):
            t = slugify(m.group(1))
            if t not in ids and t not in titles:
                errors.append(f"{name}: lien [[{m.group(1)[:60]}]] vers un cours introuvable")
        for m in HASH_RE.finditer(l["content"]):
            if m.group(1) not in ids:
                errors.append(f"{name}: lien vers un cours inconnu (#/c/{m.group(1)})")
        key = (l["subject"], l["title"].lower())
        if key in seen:
            errors.append(f"{name}: meme titre que {seen[key]} dans {l['subject']}")
        seen[key] = name
        f = l.get("fiche")
        if f:
            vides = sum(1 for q in f["q"] if not q[1])
            if vides:
                errors.append(f"fiches/{l['id']}.json: {vides} question(s) sans reponse")
    gone = {r["id"] for r in retired}
    for f in sorted((ROOT / "content" / "fiches").glob("*.json")):
        if f.stem not in ids and f.stem not in gone:
            errors.append(f"fiches/{f.name}: aucun cours ne porte ce nom")


def main():
    errors, lessons, retired = [], [], []
    for p in sorted((ROOT / "content" / "cours").glob("*.md")):
        name = p.stem
        if not SLUG_RE.match(name):
            errors.append(f"{p.name}: nom de fichier invalide (a-z, 0-9, tirets)")
            continue
        try:
            meta, body = read_md(p)
        except Exception as e:  # fichier illisible : on le signale sans casser le site
            errors.append(f"{p.name}: {e}")
            continue
        if meta.get("retire") is True:  # cours retire par le staff : conserve dans le depot, absent du site
            retired.append({"id": name, "title": str(meta.get("title") or name).strip(),
                            "subject": str(meta.get("subject") or "").strip()})
            continue
        subject = str(meta.get("subject") or "").strip()
        if subject not in SUBJECTS:
            errors.append(f"{p.name}: discipline inconnue '{subject}'")
            continue
        try:
            year = int(meta.get("year") or 0)
        except (TypeError, ValueError):
            year = 0
        if not str(meta.get("title") or "").strip():
            errors.append(f"{p.name}: titre absent (le nom du fichier est utilise)")
        if meta.get("year") is None:
            errors.append(f"{p.name}: annee absente (range dans Generalites)")
        if len(body.strip()) < 40:
            errors.append(f"{p.name}: cours vide ou presque")
        date = meta.get("date")
        lessons.append({
            "id": name,
            "title": str(meta.get("title") or name).strip(),
            "subject": subject,
            "year": year if 1 <= year <= 7 else 0,
            "summary": str(meta.get("summary") or meta.get("title") or "").strip(),
            "author": "" if "@" in str(meta.get("author") or "") else str(meta.get("author") or "").strip(),
            "updated": str(date)[:10] if date else "",
            "order": meta.get("order") if isinstance(meta.get("order"), int) else 999,
            "content": clean_images(format_body(body, str(meta.get("title") or "")), errors, p.name),
        })

    subjects = [s for s in SUBJECTS if any(l["subject"] == s for l in lessons)]
    lessons.sort(key=lambda l: (subjects.index(l["subject"]), l["year"], l["order"], l["title"].lower()))
    for l in lessons:
        del l["order"]
        f = ROOT / "content" / "fiches" / (l["id"] + ".json")  # fiche de revision (synthese + questions)
        if f.exists():
            try:
                d = json.loads(f.read_text(encoding="utf-8"))
                s = [str(x).strip() for x in d.get("synthese") or [] if str(x).strip()]
                q = [[str(x.get("q", "")).strip(), str(x.get("r", "")).strip(), int(x.get("niveau") or 1)]
                     for x in d.get("questions") or [] if str(x.get("q", "")).strip()]
                if s or q:
                    l["fiche"] = {"s": s, "q": q}
                    meta, body = read_md(ROOT / "content" / "cours" / (l["id"] + ".md"))
                    if d.get("source") != fiche_source(meta, body):
                        l["fiche"]["old"] = 1   # cours modifie depuis la fiche
            except Exception as e:
                errors.append(f"fiches/{f.name}: {e}")
    check_content(lessons, retired, errors)
    hist = git_history()
    for l in lessons:
        h = hist.get(l["id"])
        if h:
            l["mod"] = h[0][0]            # derniere modification (nouveautes depuis la derniere visite)
            l["born"] = h[-1][0]          # premiere apparition dans le depot
            l["hist"] = [[d[:10], hist_label(m)] for d, m in h[:8]]
            if not l["updated"]:
                l["updated"] = h[0][0][:10]
    data = {
        "subjects": [{"name": s, "slug": slugify(s), "count": sum(l["subject"] == s for l in lessons)} for s in subjects],
        "lessons": lessons,
        "retired": sorted(retired, key=lambda r: r["title"].lower()),  # titres seuls, pour la restauration (portail)
        # blasons de maison deposes dans src/assets/blasons/<maison>.png|webp|gif|svg (cartes du corps enseignant)
        "blasons": {f.stem.lower(): f.name for f in sorted((ROOT / "src" / "assets" / "blasons").glob("*"))
                    if f.suffix.lower() in (".png", ".webp", ".gif", ".svg", ".jpg")} if (ROOT / "src" / "assets" / "blasons").is_dir() else {},
    }
    rules = json.loads((ROOT / "content" / "reglement.json").read_text(encoding="utf-8"))

    OUT.mkdir(exist_ok=True)
    for child in OUT.iterdir():  # vider sans supprimer le dossier (il peut etre ouvert ailleurs)
        shutil.rmtree(child) if child.is_dir() else child.unlink()
    shutil.copytree(ROOT / "src", OUT, dirs_exist_ok=True)
    (OUT / ".nojekyll").write_text("")
    (OUT / "assets" / "data.js").write_text(
        "window.ARCHIVES = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    (OUT / "assets" / "reglement.js").write_text(
        "window.REGLEMENT = " + json.dumps(rules, ensure_ascii=False) + ";\n", encoding="utf-8")

    publish_gazette(errors)

    # Numero de version sur les fichiers pour contourner le cache des navigateurs.
    v = time.strftime("%Y%m%d%H%M%S")
    idx = OUT / "index.html"
    idx.write_text(re.sub(r'(assets/[\w.-]+\.(?:css|js))(\?v=\w+)?"', rf'\1?v={v}"', idx.read_text(encoding="utf-8")),
                   encoding="utf-8")

    print(f"{len(lessons)} cours, {len(subjects)} disciplines -> {OUT}")
    for e in errors:
        print("ATTENTION:", e)


if __name__ == "__main__":
    sys.exit(main())
