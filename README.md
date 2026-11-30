# Ravenwood - Les Archives

Site des cours de l'école de Ravenwood : https://feanorrp.github.io/ravenwood/

## Organisation

- `content/cours/*.md` : un fichier par cours (en-tête : titre, discipline, année, résumé, auteur, date).
- `content/reglement.json` : le règlement.
- `src/` : le gabarit du site (HTML, CSS, JS, images dans `src/assets/img/`).
- `build.py` : assemble le site dans `_site/`. Lancé automatiquement par GitHub Actions à chaque modification de `main`.
- `supabase/setup.sql` : base des suggestions du staff (à exécuter une fois dans Supabase).

## Portail et suggestions

- Accès : le Portail est la page d'accueil (`#/`). Sans connexion (code professeur ou staff), rien d'autre n'est affiché.
  Écran de connexion seulement : les cours restent lisibles dans `assets/data.js` et dans ce dépôt public.
- Salle des archives : `#/archives`.
- Menu « Portail » (`#/`, alias `#/portail`) :
  - Professeurs : code professeur -> sommaire des suggestions (lecture seule).
  - Staff : nom + mot de passe staff commun -> accepter / refuser ; le nom est enregistré à chaque décision.
- Proposer : « Proposer une modification » sous chaque cours et sous le règlement (nom RP + code professeur).
- « Accepter et publier » écrit le fichier dans ce dépôt ; le site se reconstruit en 1 à 2 minutes.
- Base : `supabase/setup.sql`, `portail.sql`, `nouveaux_cours.sql`, `retrait.sql`, puis `ameliorations.sql` (dans cet ordre). Codes et jeton GitHub uniquement dans Supabase (hashés / Vault).
- Staff : les codes se changent dans le Portail (section « Codes d'accès »). Les cours retirés se restaurent dans le Portail.
- Supabase gratuit se met en pause après 7 jours sans activité : `.github/workflows/keepalive.yml` l'appelle chaque jour.

## Jeton GitHub

Le jeton (fine-grained, dépôt `FeanorRp/ravenwood`, permission Contents : Read and write) a une date d'expiration,
affichée dans le Portail (staff). Pour le renouveler :

1. GitHub > Settings > Developer settings > Fine-grained tokens : régénérer le jeton (ou en créer un identique).
2. Supabase > SQL Editor :
   `select vault.update_secret(id, 'NOUVEAU_JETON', 'rw_github_token') from vault.secrets where name = 'rw_github_token';`

## Reprendre le site sur un autre compte

Voir [docs/REPRISE.md](docs/REPRISE.md) (transfert, ou copie indépendante avec `supabase/installation.sql`). Seul `src/assets/config.js` change.

## Construire en local

```
pip install PyYAML==6.0.2
python build.py
```
