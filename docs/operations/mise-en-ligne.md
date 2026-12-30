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
3. **La base, puis les fonctions.** C'est la seule suite d'étapes, quel que soit ce qui
   n'est pas encore en ligne. Le site, lui, est déjà à jour : chaque fusion le redéploie.

   Préviens les admins : **personne n'utilise l'espace admin avant la fin**. Puis, depuis la
   racine du dépôt à jour :

   1. **Regarde ce qui manque à la base.** La commande liste les migrations à envoyer, sans
      rien changer.

      ```sh
      supabase db push --remote --dry-run
      ```

   2. **Envoie la base**, toutes les migrations d'un coup.

      ```sh
      supabase db push --remote
      ```

   3. **Envoie toutes les fonctions**, d'un coup aussi. Si l'envoi s'arrête en route, relance
      la même ligne.

      ```sh
      supabase functions deploy sync-discord-role open-season close-season plan-season-end close-edition publish-edition preview-publication create-team transfer-player change-team-color change-team-logo change-team-divisions archive-team restore-team rename-team merge-players link-discord-account rename-player create-edition update-edition archive-edition record-match correct-match delete-match correct-series change-event-mvp import-edition register unregister remove-registration customize-card change-photo publish-patch-note simulate-rules schedule-match correct-scheduled-match rule-scheduled-match delete-scheduled-match follow-channel unfollow-channel reorder-followed-channels live-status
      ```

   **Jamais une fonction avant la base.** Après chaque écriture, une commande relit les équipes
   avec leurs anciens noms : sans la migration `20261227130000_team_former_names.sql`, elle
   échoue. Le recalcul a aussi besoin de `20261228100000_season_top_champions.sql`, et toute commande de
   `20261229000000_series.sql` et de `20261230220000_season_reward_rules.sql`. Les anciennes fonctions, elles, marchent avec la nouvelle base, sauf pour
   enregistrer une édition (ci-dessous).

   **Jamais une partie des fonctions seulement.** Une ancienne fonction recalculerait avec
   d'anciennes règles : elle garderait affiché un match à venir déjà joué, ferait jouer un
   match annulé, ou rangerait mal les matchs d'une équipe renommée.

   **Ce qui ne marche pas entre 2 et 3**, le temps de l'envoi : la base fait apparaître des
   boutons dont la fonction n'est pas encore là. Ils échouent avec un message, sans rien abîmer.

   | Ce qui apparaît ou change                                                                                                                                                                      | Tant que les fonctions ne sont pas envoyées                                                                                                                                                                                                                                  |
   | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | L'heure de début ([ADR 0067](../adr/0067-l-heure-de-debut-est-une-heure-de-paris.md))                                                                                                          | Créer ou modifier une édition échoue : l'ancienne fonction refuse l'heure.                                                                                                                                                                                                   |
   | Les matchs à venir ([ADR 0062](../adr/0062-les-matchs-a-venir.md))                                                                                                                             | Leur formulaire échoue.                                                                                                                                                                                                                                                      |
   | Match annulé et forfait ([ADR 0064](../adr/0064-match-annule-et-forfait.md))                                                                                                                   | Leurs boutons échouent.                                                                                                                                                                                                                                                      |
   | Les chaînes Twitch (#89)                                                                                                                                                                       | Leur liste s'affiche, mais ne se change pas. La clé s'installe [à part](#suivre-des-chaînes-twitch).                                                                                                                                                                         |
   | L'inscription ([ADR 0054](../adr/0054-s-inscrire-par-une-commande.md)), retirer un inscrit (#120), personnaliser sa carte ([ADR 0055](../adr/0055-personnaliser-sa-carte-par-une-commande.md)) | Leurs boutons échouent, si leur fonction n'a jamais été envoyée.                                                                                                                                                                                                             |
   | Le bilan de saison ([ADR 0063](../adr/0063-le-bilan-de-saison.md))                                                                                                                             | L'album dit qu'il n'est pas disponible, jusqu'à la première commande qui recalcule.                                                                                                                                                                                          |
   | Les nouveaux nommés dans les récaps ([ADR 0070](../adr/0070-le-recap-nomme-les-nouveaux.md))                                                                                                   | Les récaps disent combien ils sont, sans leurs noms, jusqu'à la première commande qui recalcule.                                                                                                                                                                             |
   | Un champion compté sous son nom officiel ([ADR 0071](../adr/0071-la-liste-des-champions-dans-le-domaine.md))                                                                                   | Les cartes, les classements d'édition et le badge du spécialiste gardent l'ancien compte, jusqu'à la première commande qui recalcule.                                                                                                                                        |
   | « Champion » pour un tournoi ou une LAN d'Arrakis gagnés ([ADR 0073](../adr/0073-champion-pour-un-tournoi-gagne.md))                                                                           | Les badges gardent l'ancienne règle, tournois passés compris, jusqu'à la première commande qui recalcule. Un tournoi dont la finale n'est pas marquée ne donne rien.                                                                                                         |
   | Les séries ([ADR 0074](../adr/0074-les-series-en-bo1-bo3-et-bo5.md))                                                                                                                           | Rien ne casse. Le classement de ligue compte en séries dès la fusion, sans attendre la base. Saisir ou corriger un match de ligue, de tournoi ou de LAN échoue, avec un message : l'ancienne fonction refuse la série. L'or des matchs s'affiche dès que la base est à jour. |
   | Les photos Discord ([ADR 0075](../adr/0075-les-photos-discord-sont-copiees.md))                                                                                                                | Personne n'a de photo, et le bouton « Afficher ma photo Discord » échoue.                                                                                                                                                                                                    |
   | Les badges d'une carte ([ADR 0078](../adr/0078-les-badges-affiches-sur-une-carte.md))                                                                                                          | Les cartes montrent les plus rares. Choisir ses badges échoue, avec un message : l'ancienne fonction ne connaît pas ce choix. Avant la migration, les cartes n'ont pas de badge et le choix ne s'affiche pas.                                                                |
   | L'annonce mène à l'événement ([ADR 0080](../adr/0080-le-recap-vit-dans-la-page-de-l-evenement.md))                                                                                             | Rien ne casse : l'annonce envoie l'ancienne adresse du récap, qui mène à la page de l'événement.                                                                                                                                                                             |
   | Les logos d'équipe ([ADR 0079](../adr/0079-le-logo-d-une-equipe-dans-le-stockage.md))                                                                                                          | Les écus gardent leur tag. Envoyer un logo échoue, avec un message. Avant la migration, le formulaire ne s'affiche pas.                                                                                                                                                      |
   | Une seule récompense par personne ([ADR 0083](../adr/0083-une-seule-recompense-par-personne.md))                                                                                               | Rien ne casse. La saison en cours garde ses cumuls jusqu'à la première commande qui recalcule. **Ne clôture pas la saison avant l'envoi des fonctions** : elle garderait l'ancienne règle pour toujours.                                                                     |

   L'heure de début demandait avant l'ordre inverse : `create-edition` et `update-edition`,
   puis sa migration. **Ce n'est plus possible** : ces deux fonctions lisent maintenant les
   anciens noms d'équipe, et échoueraient elles aussi sans la base. Dans les deux ordres,
   enregistrer une édition attend donc la fin de l'envoi.

   **Sans migration**, seulement une fonction de la liste : changer de division et restaurer une
   équipe (#235), renommer un joueur (#234), le direct sur l'accueil (#124). Leurs boutons sont
   sur le site dès la fusion, et échouent avec un message jusqu'à l'envoi ; sans `live-status`,
   l'accueil reste comme hors direct. **Renommer une équipe** (#236) attend la base et les
   fonctions : ne renomme personne avant la fin.

   **Refuser un champion inconnu** (#257), sans migration non plus : `record-match`,
   `correct-match` et `import-edition`. D'ici là, le site le refuse déjà, mais le serveur
   enregistre le champion tel qu'il est écrit.

   **Sans migration ni fonction** : les cartes complètes (#223) et les champions des cartes de
   l'album (#225). Fusionner suffit.

   **Avant la première note de patch**
   ([ADR 0060](../adr/0060-une-formule-par-note-de-patch.md)), toute la liste doit être en
   ligne : une ancienne fonction recalculerait avec la formule d'origine.

   **Après la clôture d'une saison** ([ADR 0083](../adr/0083-une-seule-recompense-par-personne.md)),
   ne redéploie pas d'anciennes fonctions : leur premier recalcul rétablirait les cumuls de récompenses.
   Renvoyer les fonctions à jour, puis recalculer, répare.

   Chaque commande ajoutée plus tard a sa fonction : la liste est celle des
   dossiers de `supabase/functions/`, 42 au 2026-12-30.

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

### Vérifier les photos Discord

À faire une fois, après l'envoi de la base et des fonctions : la CI n'a pas de vrai stockage
([ADR 0075](../adr/0075-les-photos-discord-sont-copiees.md)). Il n'y a aucune clé à créer.

1. Tableau de bord Supabase, projet `arrakard`, **Storage** : l'espace `player-photos` est là,
   marqué **Public**. S'il manque, crée-le avec ce nom, public, limité à 512 Ko et au type
   `image/webp`.
2. Sur le site, déconnecte-toi puis reconnecte-toi, avec un compte lié à une carte : ta photo
   remplace tes initiales, et une image apparaît dans `player-photos`.
3. Ta fiche, **Personnaliser**, **Retirer ma photo** : tes initiales reviennent, et l'image a
   disparu de `player-photos`.
4. **Afficher ma photo Discord** la remet.

Si la photo ne vient pas, la raison est dans **Edge Functions** → `sync-discord-role` → **Logs**, à
la ligne `refreshPhoto` ou `purgePhotos`. Les autres joueurs ont leur photo à leur prochaine
connexion.

### Vérifier les logos d'équipe

À faire une fois, après l'envoi de la base et des fonctions, pour la même raison
([ADR 0079](../adr/0079-le-logo-d-une-equipe-dans-le-stockage.md)).

1. **Storage** : l'espace `team-logos` est là, marqué **Public**. S'il manque, crée-le avec ce nom,
   public, limité à 512 Ko et aux types `image/png`, `image/jpeg` et `image/webp`.
2. Espace admin, **Équipes et rosters** : donne un logo à une équipe. Son écu le montre, et une image
   apparaît dans `team-logos`.
3. Donne-lui un autre logo : il n'y a toujours qu'une image pour cette équipe.
4. Retire-le : le tag revient, et l'image a disparu.

Puis [reprends les logos de la v1](reprendre-les-logos.md).

**Base en pause.** Un projet gratuit sans activité pendant 7 jours se met en
pause, et le site n'affiche plus rien. Tableau de bord Supabase, projet
`arrakard`, **Restore project**.

## Contrôler les champions en base

Depuis l'[ADR 0071](../adr/0071-la-liste-des-champions-dans-le-domaine.md), un champion inconnu est
refusé. Cette commande liste ceux qui étaient déjà en base, avec leur nombre et leur place : édition,
numéro de match, rôle, côté. **Elle ne modifie rien** : Postgres refuse toute écriture dans sa
transaction. Il lui faut l'adresse de connexion de la base
([étape 4](#4-charger-la-sauvegarde-dans-la-base-en-ligne)) :

```sh
cd "$HOME/Cartes Arrakis/arrakis"
git switch main
git pull
corepack pnpm install
read -rs "DATABASE_URL?Adresse de connexion de la base arrakard (elle ne s'affiche pas) : " && export DATABASE_URL && echo
corepack pnpm --filter @arrakis/migrate-v1 champions
unset DATABASE_URL
```

La première ligne nomme la base lue : `127.0.0.1` veut dire la base locale, donc que l'adresse
n'a pas été donnée. Pour l'organisation d'essai, ajoute `--organization=arrakis-essai`.

- **« refusé(s) par la règle »** : corrige chaque match dans l'**espace admin**. Les notes ne
  bougent pas, seuls les champions les plus joués et le badge du spécialiste peuvent changer.
- **« écrits autrement »** : rien à refaire à la main. Le calcul les compte avec le nom officiel, une
  fois la base et les fonctions envoyées, dès la première commande qui recalcule.

La sortie ne cite aucun joueur. Relis-la quand même avant de la coller ailleurs : un pseudo tapé
par erreur dans la case du champion y apparaîtrait.

## Ajouter les publications de la v1

À faire **une seule fois** (#299). La base en ligne a été remplie avant que l'outil de migration
sache créer les publications ([ADR 0045](../adr/0045-les-publications-des-editions-de-la-v1.md)) :
les soirées de la v1 n'ont donc ni récap, ni place dans la frise des joueurs. Cette commande ajoute
les publications qui manquent, à partir des matchs déjà en base, puis recalcule. Elle ne relit pas
la v1.

Elle **ajoute** des lignes dans `publications`, et c'est tout : aucun match, brouillon, joueur ou
édition n'est modifié, et rien n'est annoncé sur Discord. Tout se fait d'un bloc : si une note ou
un palier devait changer, tout est annulé.

**La sortie peut citer des éditions et des identifiants réels** : ne la colle ni dans une issue ni
dans une PR. Donne seulement les nombres.

1. **Mets ton dossier à jour**, et garde ce terminal jusqu'à la fin :

   ```sh
   cd "$HOME/Cartes Arrakis/arrakis"
   git switch main
   git pull
   corepack pnpm install
   ```

2. **La base, puis les fonctions.** La commande recalcule avec le code de ton dossier : il doit être
   celui qui est en ligne. Suis [Brancher la connexion Discord](#brancher-la-connexion-discord),
   point 3, jusqu'au bout. Sans la base à jour, la commande échoue sans rien écrire. Avec
   d'anciennes fonctions, la prochaine action d'un admin recalculerait avec d'anciennes règles.

3. **Fais une sauvegarde de la base en ligne.** Docker doit tourner. Le fichier contient des
   données réelles : il reste hors du dépôt.

   ```sh
   V2_BACKUP="$HOME/Cartes Arrakis/backups/v2-$(date +%F-%H%M).sql"
   supabase db dump --remote --data-only -f "$V2_BACKUP"
   ls -lh "$V2_BACKUP"
   ```

   La dernière ligne affiche la taille du fichier. S'il est absent ou vide, arrête-toi là. Il contient
   les données du site, pas les comptes de connexion. Remettre cette sauvegarde en place n'a jamais
   été essayé : en cas de besoin, demande de l'aide avant de lancer quoi que ce soit.

4. **Fais un essai à blanc.** Sans option, la commande n'écrit rien : Postgres refuse toute écriture
   dans sa transaction. L'adresse de connexion est celle de
   l'[étape 4](#4-charger-la-sauvegarde-dans-la-base-en-ligne).

   ```sh
   read -rs "DATABASE_URL?Adresse de connexion de la base arrakard (elle ne s'affiche pas) : " && export DATABASE_URL && echo
   corepack pnpm --filter @arrakis/migrate-v1 publications
   ```

   Vérifie trois choses :

   - la première ligne nomme le serveur de Supabase (`….pooler.supabase.com`). `127.0.0.1` veut dire
     la base locale, donc que l'adresse n'a pas été donnée ;
   - la liste montre les soirées de la v1, et elles seules ;
   - elle dit « Aucune note ni aucun palier ne change. »

   La dernière ligne compte les récompenses et les bilans de saison qui changent dans l'album,
   saisons closes comprises. C'est attendu : « Meilleure progression », la note de départ et la
   meilleure édition se lisent sur la frise, qui remonte maintenant plus loin.

   Si des notes changeraient, l'écriture sera refusée. Vérifie les points 1 et 2. Si tout est à
   jour, les notes en base datent d'un ancien calcul, et la prochaine action d'un admin les changerait
   de toute façon. Arrête-toi et cherche pourquoi. Si l'écart s'explique, une correction de match dans
   l'espace admin remet les notes à jour : l'essai à blanc suivant n'en trouve plus.

5. **Écris.** Les deux options sont obligatoires pour la base en ligne :

   ```sh
   corepack pnpm --filter @arrakis/migrate-v1 publications --write --confirm-hosted
   ```

   Elle finit par « C'est écrit, et tout est recalculé. » Sinon, tout est annulé : relance
   l'essai à blanc pour le vérifier.

6. **Vérifie.** Relance la ligne de l'essai à blanc : elle répond « Rien à ajouter ». Puis ferme
   l'accès avec `unset DATABASE_URL`. Sur le site, une ancienne soirée a son récap, et la frise d'un
   joueur remonte à ses premières soirées. L'accueil montre le récap de la dernière publication.

Pour l'organisation d'essai, ajoute `--organization=arrakis-essai`.

## Annoncer les publications sur Discord

Après chaque publication, le serveur poste le lien de l'événement, ouvert sur son récap, dans un salon
([ADR 0046](../adr/0046-annoncer-apres-la-publication.md)). Sans ces réglages, on
publie sans annoncer. **L'adresse du webhook est un secret** : qui l'a peut
écrire dans le salon.

1. **Le webhook.** Sur Discord, dans les réglages du salon : **Intégrations** →
   **Webhooks** → **Nouveau webhook**, puis **Copier l'URL du webhook**.
2. **Les secrets.** Dans Supabase, projet `arrakard`, **Edge Functions** →
   **Secrets** : ajoute `DISCORD_WEBHOOK_URL_ARRAKIS` avec cette adresse, et
   `SITE_URL` avec l'adresse du site (`https://arrakard.vercel.app`). N'en crée
   pas pour l'organisation d'essai : elle ne doit rien annoncer.
3. **La fonction.** `publish-edition` doit être en ligne :
   [la base, puis les fonctions](#brancher-la-connexion-discord), point 3. Si elle l'est déjà, rien
   à renvoyer : les secrets s'appliquent sans nouvel envoi.
4. **Vérifier.** À la publication suivante, le message arrive dans le salon, et
   son lien ouvre la page de l'événement, avec son récap.

## Vérifier l'aperçu de lien d'un événement ou d'une fiche

Le site a une fonction, `frontend/api/link-preview.ts`, que Vercel met en ligne avec lui.
Elle lit la base avec les variables `VITE_*` du site, sans autre réglage, et donne au robot
de Discord le titre, le texte et l'image d'un événement ou d'une fiche de joueur
([ADR 0057](../adr/0057-l-apercu-discord-vient-d-une-fonction-vercel.md)). Pour la vérifier,
colle ces liens dans un salon, avec l'image à chaque fois :

- un événement, `/event/…`, montre son nom et son vainqueur, ou sa date ;
- l'ancienne adresse d'un récap, `/recap/…`, montre la même chose ;
- une fiche montre le pseudo, la note et le palier.

Discord garde un aperçu environ 30 minutes : après une correction, ajoute `?v=2` au lien
(`&v=2` s'il a déjà un `?`) pour voir le nouveau tout de suite.

Sans aperçu, regarde les journaux de la fonction dans Vercel (projet `arrakard`, **Logs**) :

- un message d'erreur : la base n'a pas répondu, ou une variable `VITE_*` manque ;
- un appel avec la réponse 404 : l'événement ou le récap n'existe pas, le récap n'a plus de match, le joueur
  n'existe pas ou est archivé ;
- aucun appel : la règle de `frontend/vercel.json` n'a pas reconnu le robot de Discord.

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
