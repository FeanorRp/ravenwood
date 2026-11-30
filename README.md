# Ravenwood - Les Archives

Site des cours de l'école de Ravenwood : https://feanorrp.github.io/ravenwood/

## Organisation

- `content/cours/*.md` : un fichier par cours (en-tête : titre, discipline, année, résumé, auteur, date).
- `content/reglement.json` : le règlement (barème des points, règlement des professeurs).
- `src/` : le gabarit du site (HTML, CSS, JS, images dans `src/assets/img/`).
- `admin/` : l'espace staff (Decap CMS).
- `build.py` : assemble le site dans `_site/`. Lancé automatiquement par GitHub Actions à chaque modification de `main`.

## Proposer une modification (staff)

1. Ouvrir https://feanorrp.github.io/ravenwood/admin/ et se connecter avec GitHub.
2. Modifier un cours ou le règlement, enregistrer, puis passer la fiche en « Prêt pour relecture ».
3. La proposition arrive comme pull request sur ce dépôt ; l'administrateur la valide (merge) et le site se met à jour.

## Construire en local

```
pip install PyYAML==6.0.2
python build.py
```
