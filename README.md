# Ravenwood - Les Archives

Site des cours de l'école de Ravenwood : https://feanorrp.github.io/ravenwood/

## Organisation

- `content/cours/*.md` : un fichier par cours (en-tête : titre, discipline, année, résumé, auteur, date).
- `content/reglement.json` : le règlement.
- `src/` : le gabarit du site (HTML, CSS, JS, images dans `src/assets/img/`).
- `build.py` : assemble le site dans `_site/`. Lancé automatiquement par GitHub Actions à chaque modification de `main`.
- `supabase/setup.sql` : base des suggestions du staff (à exécuter une fois dans Supabase).

## Suggestions du staff

- Sous chaque cours et sous le règlement : « Proposer une modification » (nom RP + code staff, sans compte).
- Validation : page `#/suggestions` du site, protégée par le mot de passe admin.
  « Accepter et publier » écrit le fichier dans ce dépôt ; le site se reconstruit en 1 à 2 minutes.
- Codes et jeton GitHub : uniquement dans Supabase (hashés / Vault), jamais dans ce dépôt.

## Construire en local

```
pip install PyYAML==6.0.2
python build.py
```
