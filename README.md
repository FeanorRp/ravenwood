# Ravenwood - Les Archives

Site des cours de l'école de Ravenwood : https://feanorrp.github.io/ravenwood/

## Organisation

- `content/cours/*.md` : un fichier par cours (en-tête : titre, discipline, année, résumé, auteur, date).
- `content/reglement.json` : le règlement.
- `src/` : le gabarit du site (HTML, CSS, JS, images dans `src/assets/img/`).
- `build.py` : assemble le site dans `_site/`. Lancé automatiquement par GitHub Actions à chaque modification de `main`.
- `supabase/setup.sql` : base des suggestions du staff (à exécuter une fois dans Supabase).

## Portail et suggestions

- Menu « Portail » (`#/portail`) :
  - Professeurs : code professeur -> sommaire des suggestions (lecture seule).
  - Staff : nom + mot de passe staff commun -> accepter / refuser ; le nom est enregistré à chaque décision.
- Proposer : « Proposer une modification » sous chaque cours et sous le règlement (nom RP + code professeur).
- « Accepter et publier » écrit le fichier dans ce dépôt ; le site se reconstruit en 1 à 2 minutes.
- Base : `supabase/setup.sql` puis `supabase/portail.sql`. Codes et jeton GitHub uniquement dans Supabase (hashés / Vault).

## Construire en local

```
pip install PyYAML==6.0.2
python build.py
```
