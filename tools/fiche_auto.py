"""Reecrit la fiche de revision des cours modifies, avec Claude.

Usage : python tools/fiche_auto.py id-du-cours [autre-id ...]
        python tools/fiche_auto.py --perimees   (toutes les fiches absentes ou plus anciennes que leur cours)

Cle : variable ANTHROPIC_API_KEY (secret GitHub). Sans cle, le script ne fait rien.
Une fiche qui echoue garde son ancienne version et reste signalee dans le portail.
"""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from build import read_md, fiche_source  # noqa: E402

MODEL = "claude-opus-5-6"
COURS = ROOT / "content" / "cours"
FICHES = ROOT / "content" / "fiches"

SCHEMA = {
    "type": "object",
    "properties": {
        "synthese": {"type": "array", "items": {"type": "string"}},
        "questions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "q": {"type": "string"},
                    "r": {"type": "string"},
                    "niveau": {"type": "integer", "enum": [1, 2, 3]},
                },
                "required": ["q", "r", "niveau"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["synthese", "questions"],
    "additionalProperties": False,
}

SYSTEM = """Tu rédiges les fiches de révision d'une école de magie fictive (jeu de rôle inspiré de Harry Potter).
À partir du cours fourni, produis :
- "synthese" : exactement 10 phrases courtes, les points essentiels à retenir, avec les termes clés en **gras** (Markdown).
- "questions" : exactement 10 questions avec leur réponse courte ; "niveau" vaut 1 pour les 3 premières (faciles), 2 pour les 4 suivantes (moyennes), 3 pour les 3 dernières (difficiles).
Règles : en français, avec les accents, sans tiret cadratin ; uniquement des informations présentes dans le cours, sans rien inventer ; si le cours se contredit, ne pose pas de question sur ce point ; chaque réponse doit se trouver dans le cours."""


def stale_ids():
    out = []
    for p in sorted(COURS.glob("*.md")):
        meta, body = read_md(p)
        if meta.get("retire") is True:
            continue
        f = FICHES / (p.stem + ".json")
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            d = {}
        if not d.get("questions") or d.get("source") != fiche_source(meta, body):
            out.append(p.stem)
    return out


def valid(d):
    s, q = d.get("synthese") or [], d.get("questions") or []
    return (len(s) == 10 and all(x.strip() and x.count("**") % 2 == 0 for x in s)
            and len(q) == 10 and all(x["q"].strip() and x["r"].strip() for x in q)
            and [x["niveau"] for x in q] == [1] * 3 + [2] * 4 + [3] * 3)


def generate(client, meta, body):
    import anthropic
    text = f"Titre : {meta.get('title')}\nDiscipline : {meta.get('subject')}\n\n{body}"
    for essai in range(2):
        try:
            r = client.beta.messages.create(
                model=MODEL,
                max_tokens=16000,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}},
                system=SYSTEM,
                messages=[{"role": "user", "content": text}],
            )
        except anthropic.APIStatusError as e:
            print(f"  erreur API {e.status_code}")
            return None
        except anthropic.APIConnectionError:
            print("  connexion impossible")
            return None
        if r.stop_reason != "end_turn":
            print(f"  reponse inutilisable ({r.stop_reason}), essai {essai + 1}")
            continue
        try:
            d = json.loads(next(b.text for b in reversed(r.content) if b.type == "text"))
        except (StopIteration, ValueError):
            print(f"  JSON illisible, essai {essai + 1}")
            continue
        if valid(d):
            return d
        print(f"  fiche hors format, essai {essai + 1}")
    return None


def main(args):
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print("Pas de cle ANTHROPIC_API_KEY : aucune fiche generee.")
        return 0
    ids = stale_ids() if args == ["--perimees"] else args
    if not ids:
        print("Aucune fiche a mettre a jour.")
        return 0
    import anthropic
    client = anthropic.Anthropic()
    ok = 0
    for i in ids:
        p = COURS / (i + ".md")
        if not p.exists():
            print(f"{i} : cours absent, ignore")
            continue
        meta, body = read_md(p)
        if meta.get("retire") is True or len(body.strip()) < 200:
            print(f"{i} : cours retire ou trop court, ignore")
            continue
        print(f"{i} : generation")
        d = generate(client, meta, body)
        if not d:
            continue
        d = {"synthese": d["synthese"], "questions": d["questions"], "source": fiche_source(meta, body)}
        (FICHES / (i + ".json")).write_bytes((json.dumps(d, ensure_ascii=False, indent=2) + "\n").encode())
        ok += 1
    print(f"{ok}/{len(ids)} fiche(s) ecrite(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
