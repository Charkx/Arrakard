# Mise en ligne

Les étapes 1 à 7 ont créé le site en ligne, le 2026-11-21
([ADR 0020](../adr/0020-heberger-le-site-en-lecture.md)). Elles ne se refont que pour
repartir de zéro. Sur le site en service, l'étape 4 est refusée, et
[avec `--replace` elle effacerait tout](#ne-plus-recharger-la-v1). Pour envoyer une nouvelle version, aller à
[Brancher la connexion Discord](#brancher-la-connexion-discord), point 3.

Toutes les commandes se lancent dans **un seul terminal** (zsh), sans le
fermer entre deux étapes : les variables posées au début servent jusqu'à la
fin. On commence depuis le dépôt à jour :

```sh
cd "$HOME/Cartes Arrakis/arrakis"
git switch main
git pull
corepack pnpm install
BACKUP="$HOME/Cartes Arrakis/backups/v1-rest-$(date +%F-%H%M)"
```

`BACKUP` est le dossier de la sauvegarde du jour, daté à la minute près : il
est neuf à chaque fois.

Les secrets (mot de passe, adresse de connexion) ne se tapent jamais dans une
commande : `read -rs` les demande sans les afficher ni les garder dans
l'historique. Ils ne vont dans aucun fichier du dépôt.

## 1. Créer la base

1. Sur [supabase.com/dashboard](https://supabase.com/dashboard), **New
   project**, dans la même organisation que la v1. Nom : `arrakard`. Région :
   la même que la v1. Garde le mot de passe de la base dans ton gestionnaire de
   mots de passe.
2. Relie le dépôt à ce projet. La commande liste tes projets : choisis
   `arrakard`, **pas celui de la v1**. Elle peut demander le mot de passe de la
   base.

   ```sh
   supabase login
   supabase link
   ```

3. Envoie le schéma (les migrations du dépôt). Sans `--remote`, la CLI 3
   vise la base locale et répond « Local database is up to date ». La commande
   demande le mot de passe de la base.

   ```sh
   supabase db push --remote
   ```

## 2. Faire une sauvegarde de la v1

La v1 n'est que lue, par son API publique. Il te faut son adresse et sa clé
publique : tableau de bord Supabase, projet **de la v1**, **Project Settings →
API Keys** (clé `anon` ou `publishable`) et **Data API** (l'adresse en
`https://<identifiant>.supabase.co`, pas celle du tableau de bord en
`supabase.com/dashboard/…`).

Chaque `read` affiche sa question et attend : copie la ligne telle quelle,
Entrée, puis colle la valeur demandée et Entrée. Ce qui suit le `?` n'est que
la question.

```sh
read -r "V1_SUPABASE_URL?Adresse de la v1 : " && export V1_SUPABASE_URL
read -rs "V1_SUPABASE_ANON_KEY?Clé publique de la v1 (elle ne s'affiche pas) : " && export V1_SUPABASE_ANON_KEY && echo
corepack pnpm --filter @arrakis/migrate-v1 backup "$BACKUP"
```

La commande affiche le nombre de lignes de chaque table. Elle refuse un dossier
qui existe déjà ou qui est dans le dépôt, et une table lue en double ou
incomplète : dans ce cas, relance-la. Le dossier contient des données réelles :
il reste sur ta machine.

Les nombres ne peuvent que grandir depuis la sauvegarde du 2026-10-05 :
au moins 417 matchs, 2 085 lignes de match et 301 joueurs. S'il y en a moins,
la clé publique ne voit pas tout : arrête-toi là et dis-le.

## 3. Vérifier les notes sur cette sauvegarde

La référence v1 (les notes calculées par le code de la v1) doit être faite sur
**la même sauvegarde**, sinon les matchs joués depuis apparaissent comme des
écarts. Elle va dans le dossier de la sauvegarde, hors du dépôt :

```sh
V1_REPO="$HOME/Cartes Arrakis/arrakis-cards" V1_BACKUP="$BACKUP" V1_REFERENCE="$BACKUP/v1-reference.local.json" corepack pnpm golden-master:extract
corepack pnpm --filter @arrakis/migrate-v1 report "$BACKUP" "$BACKUP/v1-reference.local.json"
```

Le rapport doit finir par **« Écarts de notes »** avec seulement des écarts
expliqués par l'anomalie A6 ([spécification de la migration](../domain/migration-spec.md)) :
le 2026-10-05, il y en avait 2, pour un seul joueur. Le rapport cite des
pseudos réels : ne le colle pas dans une issue ni dans une PR, donne seulement
les nombres.

## 4. Charger la sauvegarde dans la base en ligne

Il te faut l'adresse de connexion de la nouvelle base : projet `arrakard`,
bouton **Connect**, onglet **Session pooler**, adresse en `postgresql://…`,
avec ton mot de passe à la place de `[YOUR-PASSWORD]`. Si le mot de passe
contient `@`, `:`, `/` ou `#`, il faut l'encoder (`@` devient `%40`, `:`
devient `%3A`, `/` devient `%2F`, `#` devient `%23`) ; le plus simple est d'en
choisir un sans ces caractères.

```sh
read -rs "DATABASE_URL?Adresse de connexion de la base arrakard (elle ne s'affiche pas) : " && export DATABASE_URL && echo
corepack pnpm --filter @arrakis/migrate-v1 load "$BACKUP" --confirm-hosted
```

Le rapport s'affiche d'abord, puis « Chargement terminé dans … ».

## 5. Mettre le site en ligne

1. Sur [vercel.com/new](https://vercel.com/new), importe le dépôt
   `Charkx/Arrakard`. Nom du projet : `arrakard`.
2. **Root Directory** : `frontend`. Le préréglage **Vite** est reconnu ; le
   reste vient de `frontend/vercel.json`.
3. **Environment Variables**, avant le premier déploiement :

   | Nom                            | Valeur                                                                 |
   | ------------------------------ | ---------------------------------------------------------------------- |
   | `VITE_SUPABASE_URL`            | l'adresse du projet `arrakard` (Project Settings → Data API)           |
   | `VITE_SUPABASE_ANON_KEY`       | la clé **publishable** du projet `arrakard` (jamais la clé `secret`)   |
   | `VITE_ORGANIZATION_SLUG`       | `arrakis`                                                              |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` (Vercel prend alors la version de pnpm écrite dans `package.json`) |

4. **Settings → Build and Deployment → Node.js Version** : `24.x`.
5. **Deploy**. Le site est à `https://arrakard.vercel.app`, ou à l'adresse que
   Vercel affiche si ce nom est pris.

Si l'installation échoue sur la version de pnpm, mets **Install Command** à
`corepack pnpm install` dans les réglages du projet, puis **Redeploy**.

Ensuite, chaque fusion dans `main` redéploie le site tout seul.

## 6. Vérifier

- Ouvre le classement, un profil (avec « D'où vient la note »), une édition.
- Ouvre directement une adresse `https://arrakard.vercel.app/player/…` copiée
  depuis un profil, dans un nouvel onglet : la page doit s'afficher, pas une
  erreur 404.
- **Vitesse sur mobile** : dans Chrome, outils de développement
  (`Cmd + Option + I`), onglet **Lighthouse**, appareil **Mobile**, catégorie
  **Performance**, **Analyze page load**. Note dans la PR du ticket 16 le
  « Largest Contentful Paint » du classement et d'un profil : il doit être sous
  2 secondes.

## 7. Protéger `main`

Une PR et une CI verte deviennent obligatoires pour fusionner, pour toi aussi
(la PR n'a pas besoin d'être approuvée par quelqu'un d'autre) :

```sh
gh api -X PUT repos/Charkx/Arrakard/branches/main/protection --input - <<'EOF'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["lint · format · types · tests", "schéma · RLS (pgTAP)"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
EOF
```

Vérification, qui doit afficher `"protected":true` :

```sh
curl -s https://api.github.com/repos/Charkx/Arrakard/branches/main | grep -o '"protected":[a-z]*'
```

## Ne plus recharger la v1

La v1 est arrêtée ([ADR 0065](../adr/0065-la-v1-est-arretee-sans-bascule.md)). Après une
soirée ou un tournoi, les résultats se saisissent dans l'**espace admin** du site.

**Ne jamais lancer `load --replace` sans `--organization=arrakis-essai` sur la base en
ligne** : la commande vide toute l'organisation `arrakis`, matchs saisis, inscriptions et
cartes compris.

## Remplir l'organisation d'essai

Les admins répètent l'import et la publication dans l'organisation
`arrakis-essai`, que le site public ne lit pas
([ADR 0021](../adr/0021-staging-jusqu-a-la-bascule.md)). Elle se remplit avec
la dernière sauvegarde de la v1 présente sur la machine :

```sh
cd "$HOME/Cartes Arrakis/arrakis"
BACKUP="$(ls -d "$HOME/Cartes Arrakis/backups/"v1-rest-* | tail -1)"
read -rs "DATABASE_URL?Adresse de connexion de la base arrakard (elle ne s'affiche pas) : " && export DATABASE_URL && echo
corepack pnpm --filter @arrakis/migrate-v1 load "$BACKUP" --organization=arrakis-essai --replace --confirm-hosted
```

Les identifiants y sont réécrits : charger l'une ne touche jamais l'autre. Pour
effacer les essais des admins et repartir de la dernière sauvegarde, relance la
même commande : `--replace` vide l'organisation d'essai, et elle seule. **Vérifie que
`--organization=arrakis-essai` est bien là** : sans cette option, la commande vise la
production et l'efface. S'il ne manque que le `=`, elle s'arrête sans rien charger.

Charger la sauvegarde ne crée aucun admin : chacun le devient en se connectant
avec Discord (section suivante).

## Brancher la connexion Discord

Un joueur devient admin en se connectant avec Discord, s'il a le rôle admin sur
le serveur d'Arrakis ([ADR 0030](../adr/0030-le-role-admin-vient-de-discord.md)).
Le serveur et le rôle sont déjà dans la base. **Le secret Discord ne se colle
nulle part ailleurs que dans Supabase et dans `supabase/.env`** : ni dans le
dépôt, ni dans une conversation.

1. **L'application Discord.** Sur
   [discord.com/developers/applications](https://discord.com/developers/applications),
   **New Application**, nommée `Arrakard`. Dans **OAuth2**, copie le **Client
   ID**, puis **Reset Secret** et copie le **Client Secret** (il ne s'affiche
   qu'une fois). Sous **Redirects**, ajoute
   `https://rziflsgnzcbjpyilsmcd.supabase.co/auth/v1/callback` et
   `http://127.0.0.1:54321/auth/v1/callback`, puis **Save Changes**. Aucun bot
   n'est nécessaire.
2. **Supabase en ligne.** Projet `arrakard`, **Authentication** → **Sign In /
   Providers** → **Discord** : active-le, colle le Client ID et le Client
   Secret, **Save**. Puis **Authentication** → **URL Configuration** : **Site
   URL** = l'adresse du site sur Vercel ; dans **Redirect URLs**, ajoute cette
   adresse suivie de `/**`.
3. **Les fonctions en ligne.** Depuis la racine du dépôt :

   ```sh
   supabase db push --remote
   supabase functions deploy sync-discord-role open-season close-season plan-season-end close-edition publish-edition preview-publication create-team transfer-player change-team-color change-team-divisions archive-team restore-team merge-players link-discord-account rename-player create-edition update-edition archive-edition record-match correct-match delete-match change-event-mvp import-edition register unregister remove-registration customize-card publish-patch-note simulate-rules schedule-match correct-scheduled-match rule-scheduled-match delete-scheduled-match follow-channel unfollow-channel reorder-followed-channels live-status
   ```

   La base d'abord, les fonctions ensuite : une fonction peut avoir besoin d'une
   table ou d'une colonne que la migration ajoute.

   **Avant la première note de patch**
   ([ADR 0060](../adr/0060-une-formule-par-note-de-patch.md)), renvoie toute
   cette liste : une ancienne fonction recalculerait avec la formule d'origine.
   L'onglet « Simuler la formule » de l'espace admin a besoin de `simulate-rules`
   et de `publish-patch-note` ; sans elles, il le dit et le reste marche.

   **Avant les trois mises en ligne qui suivent** : tant que la liste n'est pas finie, n'enregistre
   aucune édition. Leur `db push` peut envoyer aussi l'heure de début, que les anciennes
   fonctions refusent.

   **Les matchs à venir** ([ADR 0062](../adr/0062-les-matchs-a-venir.md)), en trois
   temps : les trois nouvelles fonctions, la migration
   `20261226100000_scheduled_matches.sql`, puis **toute** la liste ci-dessus. C'est la
   migration qui fait apparaître le formulaire dans l'espace admin. Ne renvoie pas les
   autres fonctions avant elle : elles lisent la nouvelle table et échoueraient toutes.
   Ne les oublie pas après : une ancienne `publish-edition` publierait un match sans
   retirer le match à venir qu'il a joué.

   ```sh
   supabase functions deploy schedule-match correct-scheduled-match delete-scheduled-match
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Match annulé et forfait** ([ADR 0064](../adr/0064-match-annule-et-forfait.md)), en trois
   temps aussi : la nouvelle fonction, la migration
   `20261227100000_cancelled_and_forfeited_matches.sql`, puis **toute** la liste ci-dessus.

   - La fonction d'abord : c'est la migration qui fait apparaître les boutons. Avant elle, le
     site se passe des nouvelles colonnes.
   - Pas les autres avant la migration : leur nouvelle version lit ces colonnes, et toute
     commande échouerait. Les versions déjà en ligne, elles, marchent avant et après.
   - Ne les oublie pas après : une ancienne `publish-edition` ferait jouer un match annulé, et une
     ancienne `correct-scheduled-match` le corrigerait.

   Si les matchs à venir ne sont pas encore en ligne, fais les deux d'un coup : leurs trois
   fonctions et celle-ci, les migrations, puis toute la liste.

   ```sh
   supabase functions deploy rule-scheduled-match
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **L'heure de début** ([ADR 0067](../adr/0067-l-heure-de-debut-est-une-heure-de-paris.md)) :
   `create-edition` et `update-edition` d'abord, puis la migration
   `20261227110000_edition_start_time.sql`, qui fait apparaître le champ dans l'espace admin.
   Dans l'ordre inverse, enregistrer une édition échouerait jusqu'au déploiement des deux
   fonctions.

   Si les matchs à venir ou les forfaits ne sont pas encore en ligne, ne commence pas par ces
   deux fonctions : suis d'abord les étapes ci-dessus. Leur `db push` envoie aussi cette
   migration, et « toute la liste » contient les deux fonctions.

   ```sh
   supabase functions deploy create-edition update-edition
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Pour le bilan de saison** ([ADR 0063](../adr/0063-le-bilan-de-saison.md)), la base
   d'abord, puis toute cette liste. Les bilans apparaissent après la première
   commande qui recalcule ; d'ici là, l'album dit qu'ils ne sont pas disponibles.

   **Exception : l'inscription**
   ([ADR 0054](../adr/0054-s-inscrire-par-une-commande.md)). Pour la migration
   `20261224100000_registration.sql`, c'est l'inverse : `register` et `unregister`
   d'abord, la migration ensuite. Ces fonctions n'ont besoin de rien de nouveau
   dans la base, et c'est la migration qui fait apparaître le bouton : dans l'ordre
   habituel, il échouerait jusqu'au déploiement des fonctions.

   ```sh
   supabase functions deploy register unregister
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Même exception pour retirer un inscrit** (#120) : `remove-registration`
   d'abord, puis la migration `20261224140000_admin_registrations.sql`, qui fait
   apparaître la liste et ses boutons dans l'espace admin.

   ```sh
   supabase functions deploy remove-registration
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Même exception pour personnaliser sa carte**
   ([ADR 0055](../adr/0055-personnaliser-sa-carte-par-une-commande.md)) :
   `customize-card` d'abord, puis la migration
   `20261224150000_card_customization.sql`, qui fait apparaître le bouton
   « Personnaliser » et cache les comptes Riot secondaires.

   ```sh
   supabase functions deploy customize-card
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Même exception pour les chaînes Twitch** (#89) : les trois fonctions d'abord, puis
   la migration `20261226110000_followed_channels.sql`, qui fait apparaître la liste
   dans l'espace admin. La clé Twitch s'installe à part :
   [Suivre des chaînes Twitch](#suivre-des-chaînes-twitch).

   ```sh
   supabase functions deploy follow-channel unfollow-channel reorder-followed-channels
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

   **Le direct sur l'accueil** (#124) n'ajoute pas de migration, seulement la fonction
   `live-status`. Sans elle, sans les chaînes suivies ou sans clé Twitch, l'accueil reste
   comme hors direct : l'ordre ne compte pas.

   **Les cartes complètes** (#223) n'ajoutent ni migration ni fonction : elles lisent
   deux vues que le profil lit déjà. Fusionner suffit.

   **Les champions des cartes de l'album** (#225) non plus : ils se comptent sur les matchs
   que le profil lit déjà. Fusionner suffit.

   **Changer de division et restaurer une équipe** (#235) n'ajoutent pas de migration,
   seulement deux fonctions. Envoie-les juste après la fusion : d'ici là, leurs boutons
   échouent avec un message, et le reste de la page marche. La base doit déjà avoir la
   migration `20261227100000_cancelled_and_forfeited_matches.sql` : comme toutes les
   commandes, elles lisent ses colonnes.

   ```sh
   supabase functions deploy change-team-divisions restore-team
   ```

   **Renommer un joueur** (#234) n'ajoute pas de migration, seulement une fonction. Envoie-la
   juste après la fusion : d'ici là, le bouton « Renommer » échoue avec un message, et le reste
   de la page marche. Comme ci-dessus, la base doit déjà avoir la migration
   `20261227100000_cancelled_and_forfeited_matches.sql`.

   ```sh
   supabase functions deploy rename-player
   ```

   **Renommer une équipe** (#236) : la migration
   `20261227130000_team_former_names.sql` **d'abord, puis toutes les fonctions**. Chaque
   commande relit les équipes avec leurs anciens noms : une fonction envoyée avant la migration
   échouerait, et une fonction oubliée rangerait mal les matchs d'une équipe renommée. Ne
   renomme donc personne avant d'avoir tout envoyé. Le site peut passer en premier : d'ici là,
   seul le bouton « Renommer » de la page Équipes échoue, avec un message.

   ```sh
   supabase db push --remote --dry-run
   supabase db push --remote
   supabase functions deploy
   ```

   Chaque commande ajoutée plus tard a sa fonction : la liste est celle des
   dossiers de `supabase/functions/`, 39 au 2026-12-26.

4. **En local**, crée `supabase/.env`, que git ignore :

   ```sh
   read -r "CID?Client ID Discord : " && read -rs "SECRET?Client Secret Discord : " && echo
   printf 'SUPABASE_AUTH_EXTERNAL_DISCORD_CLIENT_ID=%s\nSUPABASE_AUTH_EXTERNAL_DISCORD_SECRET=%s\n' "$CID" "$SECRET" > supabase/.env
   unset CID SECRET
   ```

   puis relance `supabase stop && corepack pnpm db:start`. Sans ce fichier, tout
   démarre, mais la connexion Discord ne marche pas en local.

5. **Vérifier.** Sur le site, **Connexion** → **Se connecter avec Discord** :
   la page dit « Tu es admin d'Arrakis. » pour un admin, « Tu es membre… » pour
   un joueur du serveur sans le rôle.

**Base en pause.** Un projet gratuit sans activité pendant 7 jours se met en
pause, et le site n'affiche plus rien. Tableau de bord Supabase, projet
`arrakard`, **Restore project**.

## Annoncer les publications sur Discord

Après chaque publication, le serveur poste le lien du récap dans un salon
([ADR 0046](../adr/0046-annoncer-apres-la-publication.md)). Sans ces réglages, on
publie sans annoncer. **L'adresse du webhook est un secret** : qui l'a peut
écrire dans le salon.

1. **Le webhook.** Sur Discord, dans les réglages du salon : **Intégrations** →
   **Webhooks** → **Nouveau webhook**, puis **Copier l'URL du webhook**.
2. **Les secrets.** Dans Supabase, projet `arrakard`, **Edge Functions** →
   **Secrets** : ajoute `DISCORD_WEBHOOK_URL_ARRAKIS` avec cette adresse, et
   `SITE_URL` avec l'adresse du site (`https://arrakard.vercel.app`). N'en crée
   pas pour l'organisation d'essai : elle ne doit rien annoncer.
3. **La fonction.** `supabase functions deploy publish-edition`.
4. **Vérifier.** À la publication suivante, le message arrive dans le salon, et
   son lien ouvre le récap.

## Suivre des chaînes Twitch

Les admins choisissent les chaînes suivies dans **Espace admin** → **Chaînes Twitch**
([ADR 0059](../adr/0059-le-direct-twitch-par-une-fonction.md)). Le serveur demande à Twitch
si une chaîne existe avant de l'ajouter : il lui faut une clé. Sans elle, l'ajout est
refusé avec un message, et tout le reste marche. **Le secret Twitch ne se colle nulle part
ailleurs que dans Supabase** : ni dans le dépôt, ni dans une conversation.

1. **L'application Twitch.** Sur [dev.twitch.tv/console](https://dev.twitch.tv/console),
   connecte-toi ; Twitch demande d'activer la double authentification du compte.
   **Applications** → **Register Your Application** : un nom (`Arrakard`), l'adresse
   `https://arrakard.vercel.app` dans **OAuth Redirect URLs** (obligatoire, mais elle ne
   sert pas ici), la catégorie **Website Integration** et le type **Confidential**.
2. **La clé.** Ouvre l'application (**Manage**) : copie le **Client ID**, puis
   **New Secret** et copie le secret, qui ne s'affiche qu'une fois.
3. **Les secrets.** Dans Supabase, projet `arrakard`, **Edge Functions** → **Secrets** :
   ajoute `TWITCH_CLIENT_ID` avec le Client ID, et `TWITCH_CLIENT_SECRET` avec le secret.
4. **Vérifier.** Dans **Chaînes Twitch**, ajoute la chaîne d'Arrakis : elle apparaît dans
   la liste. Un nom inventé est refusé : « Twitch ne connaît pas la chaîne… ». Si la page
   dit « Twitch refuse la clé installée sur le serveur », recopie les deux valeurs.

### Essayer le direct avec la vraie clé

À faire une fois la clé installée et la chaîne d'Arrakis suivie (étapes 1 à 4).

1. **La fonction.** Depuis la racine du dépôt : `supabase functions deploy live-status`.
2. **Hors direct.** Remplace `<projet>` par l'identifiant du projet `arrakard`, celui de son
   adresse `https://<projet>.supabase.co` :

   ```sh
   curl "https://<projet>.supabase.co/functions/v1/live-status?organization=arrakis"
   ```

   La réponse est `{"live":[]}`. Si c'est `{"error":"twitch_unavailable"}`, la raison est dans
   Supabase, **Edge Functions** → `live-status` → **Logs** : souvent une clé mal recopiée.

3. **En direct.** Lance une diffusion sur la chaîne d'Arrakis. Sinon, suis pour l'essai une chaîne
   déjà en direct, que tu retireras après : le site public la montrera pendant ce temps. Attends
   une minute, puis relance la commande : elle donne le nom de la chaîne et le titre.
4. **Sur ordinateur.** Ouvre l'accueil : le direct remplace le top 3. Dans les outils de
   développement, onglet **Network**, filtre `twitch` : rien avant le clic. Clique sur
   **Lancer la vidéo** : elle démarre sans le son.
5. **Sur téléphone.** L'accueil ne montre que **Regarder sur Twitch**, qui ouvre la chaîne.
6. **La fin.** Arrête la diffusion, ou retire la chaîne d'essai, en laissant l'accueil ouvert : le
   top 3 revient en quelques minutes, le temps que Twitch le sache lui aussi.

### Remplacer le secret

Un secret perdu ou montré par erreur se remplace : **New Secret** annule l'ancien, puis
reprends l'étape 3 de [Suivre des chaînes Twitch](#suivre-des-chaînes-twitch).
