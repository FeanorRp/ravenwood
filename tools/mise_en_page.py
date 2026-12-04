"""Mise en page automatique des cours (modele : accio.md), appliquee a chaque publication par build.py.

Ne touche qu'aux cours "bruts" (sans aucune partie "## ") : un cours deja mis en forme reste tel quel.
Regles (texte brut colle depuis un document) :
  * lignes "2. Titre" / "II. Titre" / "2) Titre" -> parties "## II. Titre", separees par "---" ;
  * texte avant la premiere partie -> "## I. Introduction" ;
  * ligne qui finit par ":" suivie de lignes courtes -> liste a puces ; "Taille : 20 cm" -> "- **Taille :** 20 cm" ;
  * partie "Questions..." -> toutes ses lignes en puces ;
  * titre du cours repete en tete supprime, emojis retires.
Usage manuel : python tools/mise_en_page.py fichier.md [...]   (reecrit les fichiers)
"""
import re
import sys
from pathlib import Path

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV",
         "XVI", "XVII", "XVIII", "XIX", "XX"]
EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]")
HEAD = re.compile(r"^(?:\d{1,2}|[IVX]{1,5})\s*[.)]\s+(\S.{0,80})$")
LABEL = re.compile(r"^([A-ZÀ-Ý][^:.!?]{0,28}?)\s*:\s+(\S.*)$")
STOP = ("C'est", "Il est", "Il faut", "Elle ", "Cette ", "Ce ", "Mais", "Cependant", "Attention", "Pour ", "Malgré",
        "Évitez", "En ", "Voici", "Voilà", "Retenez", "Ainsi", "Donc", "On ", "Sa particularité")


def norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", "", s.lower())).strip()


def is_raw(body):
    if re.search(r"^## ", body, re.M):
        return False
    text = [l for l in body.split("\n") if l.strip() and not l.strip().startswith(("!", "<"))]
    return len(text) >= 3


def heading_of(line):
    """Titre de partie : '2. Titre', ou ligne courte qui commencait par un emoji ('🌱 Questions aux eleves')."""
    m = HEAD.match(line)
    if m and not m.group(1).rstrip().endswith((".", ",", ";")) and len(m.group(1)) <= 70:
        return m.group(1).strip()
    return None


def format_body(body, title=""):
    if not is_raw(body):
        return body
    lines = []
    for raw in body.replace("\r\n", "\n").split("\n"):
        had_emoji = bool(EMOJI.search(raw[:3]))
        l = EMOJI.sub("", raw).strip()
        if not l:
            continue
        if had_emoji and len(l) <= 60 and not l.endswith((".", ":", "!", "?")):
            l = "1. " + l  # ligne-titre decoree d'un emoji
        lines.append(l)
    while lines and title and norm(lines[0]) == norm(title):
        lines.pop(0)

    out, sec, k, n, auto = [], 0, 0, len(lines), False

    def heading(txt):
        nonlocal sec
        if sec:
            out.extend(["---", ""])
        out.extend(["## %s. %s" % (ROMAN[min(sec, len(ROMAN) - 1)], txt[0].upper() + txt[1:]), ""])
        sec += 1

    def item(l):
        m = LABEL.match(l)
        if m and len(m.group(1).split()) <= 4:
            return "- **%s :** %s" % (m.group(1).strip(), m.group(2).strip())
        return "- " + l

    while k < n:
        l = lines[k]
        h = heading_of(l)
        if h and auto and sec == 1 and norm(h) == "introduction":  # '1. Introduction' apres une ligne d'en-tete : meme partie
            auto = False; k += 1; continue
        if h:
            questions = bool(re.search(r"question", h, re.I))
            heading("Questions aux élèves" if questions and len(h) < 40 else h)
            k += 1
            if questions:
                while k < n and not heading_of(lines[k]):
                    out.append("- " + lines[k]); k += 1
                out.append("")
            continue
        if not sec:
            heading("Introduction"); auto = True
        if l.endswith(":") and k + 1 < n and not heading_of(lines[k + 1]):
            out.extend([l, ""]); k += 1
            while k < n and not heading_of(lines[k]) and len(lines[k]) <= (110 if LABEL.match(lines[k]) else 70) and not lines[k].endswith(":") \
                    and not lines[k].startswith(STOP):
                out.extend([item(lines[k]), ""]); k += 1
            continue
        out.extend([l, ""]); k += 1
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()


def format_file(path):
    p = Path(path)
    raw = p.read_text(encoding="utf-8")
    nl = "\r\n" if "\r\n" in raw else "\n"
    t = raw.replace("\r\n", "\n")
    m = re.match(r"^(---\n.*?\n---\n?)(.*)$", t, re.S)
    if not m:
        return False
    head, body = m.group(1), m.group(2)
    tm = re.search(r'^title:\s*"?(.*?)"?\s*$', head, re.M)
    title = tm.group(1) if tm else ""
    if title:
        head = re.sub(r'^summary:\s*""\s*$', 'summary: "%s"' % title.replace('"', "'"), head, flags=re.M)
    new = head.rstrip("\n") + "\n\n" + format_body(body.strip(), title) + "\n"
    if new != t and (new.strip() != t.strip()):
        p.write_text(new.replace("\n", nl), encoding="utf-8")
        return True
    return False


if __name__ == "__main__":
    for f in sys.argv[1:]:
        print(("mis en page : " if format_file(f) else "inchange : ") + f)
