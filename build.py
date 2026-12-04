# Construit le site dans _site/ a partir de content/ (cours + reglement) et src/ (gabarit).
# Usage : python build.py        (necessite PyYAML)
# Lance automatiquement par GitHub Actions a chaque modification de la branche main.
import json, re, shutil, sys, time
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent / "tools"))
from mise_en_page import format_body  # mise en page automatique des cours bruts (modele Accio)

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_site"

SUBJECTS = [
    "Métamorphose", "Sortilège", "Défense contre les forces du mal", "Potions", "Botanique",
    "Histoire de la magie", "Divination", "Étude des créatures magiques", "Étude moldue",
]
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,99}$")
IMG_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")


def slugify(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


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
            except Exception as e:
                errors.append(f"fiches/{f.name}: {e}")
    data = {
        "subjects": [{"name": s, "slug": slugify(s), "count": sum(l["subject"] == s for l in lessons)} for s in subjects],
        "lessons": lessons,
        "retired": sorted(retired, key=lambda r: r["title"].lower()),  # titres seuls, pour la restauration (portail)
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
