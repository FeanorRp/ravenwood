# Reprendre le site Ravenwood

Ce guide permet à une autre personne de prendre le site en main, sans l'aide de son créateur.
Le site repose sur deux services gratuits :

- **GitHub** : il garde les fichiers du site (cours, règlement, pages) et le publie sur internet.
- **Supabase** : il garde les codes d'accès, les suggestions des professeurs et les numéros de la Gazette.

Aucun mot de passe n'est écrit dans les fichiers du site. Il n'y a rien à « récupérer » en dehors de ce dossier.

Deux façons de faire :

- **A. Transfert** (le plus simple) : l'ancien responsable donne le dépôt GitHub et le projet Supabase au nouveau. Tout l'historique est gardé.
- **B. Copie indépendante** : le nouveau responsable installe sa propre copie à partir du dossier `.zip`. L'ancien site peut rester en ligne à côté.

---

## A. Transfert (les deux personnes sont présentes)

1. **Le nouveau responsable** crée un compte gratuit sur github.com et sur supabase.com.
2. **GitHub** : l'ancien responsable ouvre le dépôt `ravenwood` > **Settings** > en bas **Transfer ownership**, puis indique le pseudo GitHub du nouveau responsable. Celui-ci accepte le transfert.
   - L'adresse du site devient `https://PSEUDO.github.io/ravenwood/`.
   - Dans le dépôt transféré : **Settings > Pages** > Source : **GitHub Actions** (à vérifier).
3. **Supabase** : l'ancien responsable invite le nouveau dans son organisation (**Organization > Team**), puis ouvre le projet > **Project Settings > General > Transfer project** vers l'organisation du nouveau responsable. Le nouveau responsable peut ensuite retirer l'ancien de l'équipe.
4. **Nouveau jeton GitHub** (l'ancien appartient à l'ancien responsable) : voir l'étape B5, puis dans Supabase > **SQL Editor** :
   ```sql
   select vault.update_secret(id, 'NOUVEAU_JETON', 'rw_github_token') from vault.secrets where name = 'rw_github_token';
   insert into private.settings values ('gh_repo', 'PSEUDO/ravenwood') on conflict (key) do update set value = excluded.value;
   ```
5. **Changer les codes** sur le site : onglet **Ministère de la Magie** > **Gestion > Codes d'accès** (code professeur, mot de passe du Ministère, mot de passe Gazette).

C'est terminé : rien d'autre ne change.

---

## B. Copie indépendante (à partir du dossier .zip)

### B1. Mettre les fichiers sur GitHub
1. Créer un compte sur github.com.
2. **New repository** : nom `ravenwood`, **Public**, sans rien cocher. Créer.
3. Sur la page du dépôt : **uploading an existing file**, glisser **tout le contenu** du dossier décompressé (y compris le dossier `.github`), puis **Commit changes**.
   - Si le dossier `.github` ne passe pas par le navigateur : installer **GitHub Desktop**, cloner le dépôt, copier les fichiers dedans, puis **Commit** et **Push**.
4. **Settings > Pages** > Source : **GitHub Actions**.
5. Onglet **Actions** : autoriser les workflows si GitHub le demande, puis lancer **Publier le site** (**Run workflow**).
   Le site apparaît à l'adresse `https://PSEUDO.github.io/ravenwood/` (1 à 2 minutes).

### B2. Créer la base Supabase
1. Créer un compte sur supabase.com, puis **New project** (région Europe, mot de passe de base au choix, à garder pour soi).
2. **SQL Editor** > **New query** : coller tout le fichier `supabase/installation.sql` > **Run**. Le résultat doit être « Success ».

### B3. Choisir les codes et relier GitHub
Toujours dans le SQL Editor, coller ces lignes (en remplaçant les valeurs), puis **Run** :
```sql
select private.rw_set_codes('CODE_PROFESSEUR', 'MOT_DE_PASSE_DU_MINISTERE');
insert into private.settings values ('gh_repo', 'PSEUDO/ravenwood') on conflict (key) do update set value = excluded.value;
```
- Code professeur : 4 caractères minimum. Mot de passe du Ministère : 12 caractères minimum.
- `PSEUDO/ravenwood` : le nom exact du dépôt GitHub (visible en haut de sa page).

### B4. Indiquer au site l'adresse de la base
1. Supabase > **Project Settings > API** (ou **Data API**) : copier **Project URL** et la clé **publishable** (elle commence par `sb_publishable_`). Elle est publique, il n'y a aucun risque à la mettre dans le site.
2. GitHub > fichier `src/assets/config.js` > icône crayon > remplacer les deux valeurs > **Commit changes**.
3. GitHub > **Settings > Secrets and variables > Actions > Variables** : créer `SUPABASE_URL` et `SUPABASE_KEY` avec les mêmes valeurs. Ça garde Supabase actif (sinon il se met en pause après 7 jours sans visite).

### B5. Le jeton GitHub (pour que « Accepter » publie les cours)
1. GitHub > photo de profil > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. Nom : `ravenwood`. Expiration : 1 an (ou plus). **Repository access** : *Only select repositories* > `ravenwood`.
3. **Permissions > Repository permissions > Contents : Read and write**. Générer, puis copier le jeton (il ne s'affiche qu'une fois).
4. Supabase > SQL Editor :
   ```sql
   select vault.create_secret('LE_JETON_COPIE', 'rw_github_token');
   ```

### B6. Vérifier
1. Ouvrir le site : l'écran de connexion s'affiche.
2. Onglet **Ministère de la Magie** : ton nom + le mot de passe du Ministère. Le portail s'ouvre et affiche « Jeton GitHub valable jusqu'au … ».
3. **Gestion > Codes d'accès** : choisir le mot de passe **Gazette**.
4. Test complet : se connecter en **Professeur**, ouvrir un cours, cliquer le cachet **Proposer une modification**, envoyer ; puis en **Ministère**, **Accepter** : le cours est mis à jour sur le site en 1 à 2 minutes.

---

## Ensuite, au quotidien

- **Codes** : onglet Ministère de la Magie > Gestion > Codes d'accès.
- **Jeton GitHub** : il expire à la date choisie ; le portail prévient 3 semaines avant. Pour le renouveler : étape B5 (régénérer), puis
  `select vault.update_secret(id, 'NOUVEAU_JETON', 'rw_github_token') from vault.secrets where name = 'rw_github_token';`
- **Modifier un cours à la main** : fichiers `content/cours/*.md` sur GitHub (crayon > modifier > Commit). Le site se met à jour seul.
- **Coût** : 0 €. GitHub et Supabase sont utilisés dans leurs offres gratuites.

## Ce que contient le dossier

| Dossier / fichier | Rôle |
|---|---|
| `content/cours/` | Les 154 cours (un fichier texte par cours) |
| `content/reglement.json` | Le règlement |
| `src/` | Les pages du site (apparence, portail, Atelier Gazette, recherche) |
| `src/assets/config.js` | Adresse de la base Supabase (seul fichier à adapter) |
| `supabase/installation.sql` | Toute la base, en un seul fichier |
| `.github/workflows/` | Publication automatique du site et maintien de Supabase |
| `build.py` | Assemble le site (lancé automatiquement par GitHub) |
