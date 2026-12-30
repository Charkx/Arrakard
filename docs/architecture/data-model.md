# Modèle de données (Merise)

Ce document suit la démarche Merise, en deux niveaux :

1. **MCD** (modèle conceptuel de données) : les entités du métier, leurs
   associations et leurs cardinalités, indépendamment de toute base de données.
2. **MLD** (modèle logique de données) : sa traduction en tables relationnelles,
   telle que la construisent [les migrations](../../supabase/migrations/),
   appliquées dans l'ordre.

Les termes suivent le [glossaire](../domain/glossary.md).

## MCD

### Conventions

- **Rectangle** : entité. L'identifiant est souligné.
- **Ovale** : association, avec ses éventuelles propriétés.
- **Cardinalités `min,max`** sur chaque patte : combien de fois une occurrence
  de l'entité participe à l'association. Exemple : un match est contenu dans
  `1,1` édition ; une édition contient `0,n` matchs.
- **`(R)`** : identification relative. L'entité n'est identifiable qu'à travers
  l'entité à laquelle elle est rattachée.

Les **données calculées** (notes, historiques, classements) ne figurent pas
dans un MCD : ce sont des projections, recalculées à partir des faits
([ADR 0003](../adr/0003-faits-et-projections.md)). Elles sont décrites plus
bas, dans le MLD.

Le MCD est présenté en deux vues pour rester lisible. Les entités `JOUEUR` et
`ÉDITION` apparaissent dans les deux.

### Vue 1 : la compétition

```mermaid
flowchart LR
  classDef entity fill:#fff,stroke:#333,stroke-width:2px,color:#000
  classDef assoc fill:#f5f5f5,stroke:#666,color:#000

  ORG["<b>ORGANISATION</b><hr/><u>id</u><br/>slug<br/>nom<br/>règles de note<br/>serveur Discord<br/>rôle admin Discord"]:::entity
  SAISON["<b>SAISON</b><hr/><u>id</u><br/>nom<br/>année<br/>début, fin<br/>état"]:::entity
  EDITION["<b>ÉDITION</b><hr/><u>id</u><br/>nom, type, date<br/>prestige<br/>multiplicateur exceptionnel<br/>justification<br/>barème<br/>numéro d'affichage<br/>lieu, lien, description<br/>version"]:::entity
  MATCH["<b>MATCH</b><hr/><u>id</u><br/>numéro<br/>équipe gagnante<br/>durée<br/>journée<br/>finale"]:::entity
  JOUEUR["<b>JOUEUR</b><hr/><u>id</u><br/>pseudo<br/>archivé"]:::entity

  organiser(["ORGANISER"]):::assoc
  accueillir(["PROGRAMMER"]):::assoc
  rattacher(["RATTACHER"]):::assoc
  contenir(["CONTENIR"]):::assoc
  jouer(["JOUER<hr/>ligne, côté<br/>équipe, rôle, champion<br/>résultat<br/>kills, morts, assists<br/>or"]):::assoc
  mvpMatch(["ÊTRE MVP<br/>DU MATCH"]):::assoc
  mvpEdition(["ÊTRE MVP<br/>DE SOIRÉE"]):::assoc
  participer(["PARTICIPER<br/>(événement externe)"]):::assoc

  ORG ---|"0,n"| organiser ---|"1,1"| SAISON
  ORG ---|"0,n"| accueillir ---|"1,1"| EDITION
  SAISON ---|"0,n"| rattacher ---|"0,1"| EDITION
  EDITION ---|"0,n"| contenir ---|"1,1"| MATCH
  MATCH ---|"1,10"| jouer ---|"0,n"| JOUEUR
  MATCH ---|"0,1"| mvpMatch ---|"0,n"| JOUEUR
  EDITION ---|"0,1"| mvpEdition ---|"0,n"| JOUEUR
  EDITION ---|"0,n"| participer ---|"0,n"| JOUEUR
```

À lire, par exemple :

- Un match fait jouer **de 1 à 10** joueurs (5 rôles × 2 équipes) ; un joueur
  joue **0 à n** matchs. Les statistiques du joueur sont des **propriétés de
  l'association** JOUER : elles n'appartiennent ni au joueur ni au match seuls.
- Une édition est rattachée à **0 ou 1** saison. Sans saison, c'est une
  édition hors saison : elle ne compte dans aucune note de saison.
- Une saison est ouverte ou clôturée (son état). Une organisation a **au plus
  une** saison ouverte : la saison active.

### Vue 2 : les personnes et les équipes

```mermaid
flowchart LR
  classDef entity fill:#fff,stroke:#333,stroke-width:2px,color:#000
  classDef assoc fill:#f5f5f5,stroke:#666,color:#000

  ORG["<b>ORGANISATION</b><hr/><u>id</u><br/>slug<br/>nom"]:::entity
  USER["<b>UTILISATEUR</b><hr/><u>id</u><br/>identifiant Discord"]:::entity
  JOUEUR["<b>JOUEUR</b><hr/><u>id</u><br/>pseudo<br/>archivé"]:::entity
  ALIAS["<b>ALIAS</b><hr/><u>graphie</u>"]:::entity
  EQUIPE["<b>ÉQUIPE</b><hr/><u>id</u><br/>tag<br/>nom<br/>divisions<br/>logo<br/>archivée le"]:::entity
  PERSO["<b>PERSONNALISATION</b><hr/>titre<br/>badges affichés<br/>fond<br/>comptes Riot"]:::entity
  INSCRIPTION["<b>INSCRIPTION</b><hr/><u>id</u><br/>identifiant Discord<br/>pseudo<br/>rôle, rôle secondaire<br/>rang, OP.GG<br/>compte secondaire<br/>parle anglais"]:::entity
  EDITION["<b>ÉDITION</b><hr/><u>id</u><br/>…"]:::entity

  adherer(["ADHÉRER<hr/>rôle (admin, membre)"]):::assoc
  recruter(["RECRUTER"]):::assoc
  engager(["ENGAGER"]):::assoc
  designer(["DÉSIGNER"]):::assoc
  faitPartie(["FAIRE PARTIE<hr/>statut<br/>arrivé le, parti le"]):::assoc
  absorber(["ABSORBER<br/>(fusion)"]):::assoc
  personnaliser(["PERSONNALISER"]):::assoc
  lier(["LIER<br/>(compte ↔ carte)"]):::assoc
  sinscrire(["S'INSCRIRE À"]):::assoc

  USER ---|"0,n"| adherer ---|"0,n"| ORG
  ORG ---|"0,n"| recruter ---|"1,1"| JOUEUR
  ORG ---|"0,n"| engager ---|"1,1"| EQUIPE
  ALIAS ---|"1,1 (R)"| designer ---|"0,n"| JOUEUR
  JOUEUR ---|"0,n"| faitPartie ---|"0,n"| EQUIPE
  JOUEUR ---|"0,1 absorbé"| absorber ---|"0,n conservé"| JOUEUR
  PERSO ---|"1,1 (R)"| personnaliser ---|"0,1"| JOUEUR
  USER ---|"0,n"| lier ---|"0,1"| JOUEUR
  INSCRIPTION ---|"1,1"| sinscrire ---|"0,n"| EDITION
```

À lire, par exemple :

- Un alias désigne **exactement un** joueur, et n'est identifiable qu'à travers
  lui `(R)` : deux joueurs homonymes peuvent porter la même graphie
  ([ADR 0004](../adr/0004-identite-joueur-par-id.md)).
- FAIRE PARTIE est une association **historisée** : un joueur a plusieurs
  passages dans des équipes, au plus un en cours (sans date de départ).
- ABSORBER est **réflexive** : un joueur absorbé par une fusion pointe vers le
  joueur conservé.
- Un utilisateur peut être lié à une carte dans **plusieurs** organisations,
  mais à une seule par organisation.

## MLD

Traduction du MCD en tables, selon les règles Merise usuelles :

| Cas du MCD                           | Traduction                                                          |
| ------------------------------------ | ------------------------------------------------------------------- |
| Entité                               | Une table, l'identifiant devient la clé primaire                    |
| Association `0,n` / `1,1` (ou `0,1`) | La table du côté `1,1` (ou `0,1`) reçoit une clé étrangère          |
| Association `0,n` / `0,n`            | Une table d'association, dont la clé primaire combine les deux clés |
| Propriétés d'une association         | Colonnes de la table qui la porte                                   |
| Identification relative `(R)`        | La clé de l'entité « parente » entre dans la clé primaire           |

Deux règles propres à Arrakis, non représentées pour alléger le schéma :

- **Chaque table porte un `organization_id` obligatoire** et ses clés
  étrangères sont **composites** `(organization_id, id)` : la base refuse
  qu'une ligne référence une ligne d'une autre organisation
  ([ADR 0008](../adr/0008-multi-tenant-et-portabilite.md)).
- Les utilisateurs sont gérés par Supabase Auth (`auth.users`) ; le lien
  compte ↔ carte passe par l'identifiant Discord.

### Faits

```mermaid
erDiagram
  organizations ||--o{ organization_members : "a pour membres"
  organizations ||--o{ seasons : organise
  seasons |o--o{ editions : "rattache"
  editions ||--o{ matches : contient
  editions ||--o{ series : contient
  series |o--|{ matches : "a pour manches"
  matches ||--|{ performances : "fait jouer"
  players ||--o{ performances : joue
  players |o--o{ matches : "MVP du match"
  players |o--o{ editions : "MVP de soirée"
  editions ||--o{ edition_participants : "a pour participants"
  players ||--o{ edition_participants : participe
  players ||--o{ player_aliases : "est désigné par"
  players ||--o{ team_memberships : "fait partie"
  teams ||--o{ team_memberships : "compte"
  players |o--o{ players : "absorbé par"
  players ||--o| card_customizations : personnalise
  organizations ||--o{ discord_photos : "garde"
  organizations ||--o{ photo_deletions : "doit supprimer"
  editions ||--o{ registrations : "reçoit"
  organizations ||--o{ patch_notes : "change de formule"
  seasons |o--o{ patch_notes : "active alors"
  editions ||--o{ scheduled_matches : "a pour matchs à venir"
  teams ||--o{ scheduled_matches : "oppose (A et B)"
  organizations ||--o{ followed_channels : "suit"

  organizations {
    uuid id PK
    text slug UK
    text name
    text rating_rules
    text discord_guild_id
  }
  organization_members {
    uuid organization_id PK,FK
    uuid user_id PK,FK
    text role
  }
  seasons {
    uuid id PK
    text name
    int year
    date start_date
    date end_date
    timestamptz closed_at
    text reward_rules
    text status
  }
  editions {
    uuid id PK
    uuid season_id FK
    uuid event_mvp_player_id FK
    text type
    date date
    text prestige
    numeric weight_override
    jsonb scoring
    int version
  }
  series {
    uuid id PK
    uuid edition_id FK
    text round
    int matchday
    smallint best_of
  }
  matches {
    uuid id PK
    uuid edition_id FK
    uuid series_id FK
    uuid mvp_player_id FK
    int match_number
    text winner_team
    int duration_seconds
  }
  performances {
    uuid match_id PK,FK
    smallint line PK
    char side PK
    uuid player_id FK
    text role
    text champion
    text result
    int kills
    int deaths
    int assists
    int gold
  }
  players {
    uuid id PK
    text nickname
    boolean archived
    uuid merged_into FK
    text discord_user_id UK
  }
  player_aliases {
    uuid player_id PK,FK
    text alias PK
  }
  teams {
    uuid id PK
    text tag UK
    text name
    text[] divisions
    text[] former_tags
    text[] former_names
    text color
    text logo_file
  }
  team_memberships {
    uuid id PK
    uuid player_id FK
    uuid team_id FK
    text status
    date joined_on
    date left_on
  }
  edition_participants {
    uuid edition_id PK,FK
    uuid player_id PK,FK
  }
  card_customizations {
    uuid player_id PK,FK
    text title
    text[] selected_badges
    text background
    jsonb riot_accounts
    text main_riot_id
  }
  discord_photos {
    uuid organization_id PK,FK
    text discord_user_id PK
    text file UK
    text avatar_hash
    boolean withdrawn
  }
  photo_deletions {
    uuid organization_id PK,FK
    text file PK
    timestamptz delete_from
  }
  registrations {
    uuid id PK
    uuid edition_id FK
    text discord_user_id
    text pseudo
    text role
  }
  patch_notes {
    uuid id PK
    uuid season_id FK
    text rules
    text title
    text reason
    text change_before
    text change_after
    uuid published_by FK
    timestamptz published_at
  }
  scheduled_matches {
    uuid id PK
    uuid edition_id FK
    int matchday
    uuid team_a_id FK
    uuid team_b_id FK
    timestamptz starts_at
    timestamptz created_at
    boolean cancelled
    uuid forfeit_team_id
  }
  followed_channels {
    uuid organization_id PK,FK
    text login PK
    int position
  }
```

`organizations.rating_rules` est la formule d'origine. La formule en vigueur est celle de la
dernière ligne de `patch_notes`, et une saison clôturée garde celle qui valait à `closed_at`
([ADR 0060](../adr/0060-une-formule-par-note-de-patch.md)).

`series` dit le tour, la journée et le format d'une série
([ADR 0074](../adr/0074-les-series-en-bo1-bo3-et-bo5.md)). Son score et son vainqueur se lisent dans
ses manches. `matches.series_id` est vide pour un ancien match : le domaine le regroupe à la lecture.

`followed_channels` est la liste des chaînes Twitch suivies, dans l'ordre
([ADR 0059](../adr/0059-le-direct-twitch-par-une-fonction.md)). C'est une configuration, pas
un fait de jeu : le recalcul ne la lit pas, et recharger la v1 (`load --replace`) la garde.

### Projections

Recalculées entièrement par `project()` après chaque commande. Supprimer ces
tables puis relancer le recalcul redonne le même état.

```mermaid
erDiagram
  seasons ||--o{ player_season_ratings : "note par saison"
  players ||--o{ player_season_ratings : ""
  editions ||--o{ player_edition_history : "historique"
  players ||--o{ player_edition_history : ""
  editions ||--o{ edition_standings : "classement de soirée"
  players ||--o{ edition_standings : ""
  publications ||--o| publication_recaps : "récap"
  publication_recaps ||--o{ recap_risers : "qui monte"
  players ||--o{ recap_risers : ""
  publication_recaps ||--o{ recap_newcomers : "nouveaux"
  players ||--o{ recap_newcomers : ""
  publications ||--o{ player_timeline : "frise"
  players ||--o{ player_timeline : ""
  seasons ||--o{ season_rewards : "récompenses"
  players ||--o{ season_rewards : ""
  seasons ||--o{ season_reviews : "bilans"
  players ||--o{ season_reviews : ""
  editions ||--o{ season_reviews : "meilleure édition"
  editions ||--o{ player_badges : "badges"
  players ||--o{ player_badges : ""
  patch_notes ||--o{ patch_note_shifts : "avant/après"
  players ||--o{ patch_note_shifts : ""
  matches ||--o| scheduled_match_results : "a joué"
  scheduled_matches ||--o{ scheduled_match_results : ""

  player_season_ratings {
    uuid season_id PK,FK
    uuid player_id PK,FK
    text dominant_role
    int rating
    jsonb breakdown
    int impact
    int consistency
    int clutch
    text tier
    int previous_rating
    text[] top_champions
  }
  player_edition_history {
    uuid edition_id PK,FK
    uuid player_id PK,FK
    int career_rating
    text result
  }
  edition_standings {
    uuid edition_id PK,FK
    uuid player_id PK,FK
    int rank
    int points
  }
  publication_recaps {
    uuid publication_id PK,FK
    uuid edition_id FK
    text winner_team
    uuid event_mvp_player_id FK
    int tier_change_count
    int newcomer_count
  }
  recap_risers {
    uuid publication_id PK,FK
    uuid player_id PK,FK
    int rating_before
    int rating_after
    text tier
    bool tier_up
  }
  recap_newcomers {
    uuid publication_id PK,FK
    uuid player_id PK,FK
    int rating
    text tier
  }
  player_timeline {
    uuid publication_id PK,FK
    uuid player_id PK,FK
    uuid season_id FK
    int rating_before
    int rating
    text tier
  }
  season_rewards {
    uuid season_id PK,FK
    text kind PK
    uuid player_id FK
    uuid partner_id FK
    int games
    int wins
    int rating_before
    int rating_after
    int titles
  }
  season_reviews {
    uuid season_id PK,FK
    uuid player_id PK,FK
    int start_rating
    uuid best_edition_id FK
    int best_edition_gain
    int rank
    int ranked_players
    int event_mvp_titles
  }
  player_badges {
    uuid player_id PK,FK
    text kind PK
    uuid edition_id PK,FK
    int count
  }
  patch_note_shifts {
    uuid patch_note_id PK,FK
    uuid player_id PK,FK
    text dominant_role
    int rating_before
    int rating_after
    text tier_before
    text tier_after
  }
  scheduled_match_results {
    uuid match_id PK,FK
    uuid scheduled_match_id FK
  }
```

La table `season_rewards` (ADR 0058) a une ligne par récompense gagnée, saison en cours
comprise. Comme `player_timeline`, sa migration part **avant** les fonctions, sinon tout
recalcul échouerait. Elle reste vide jusqu'à la première commande qui recalcule : une saison
jouée sans ligne n'est donc pas forcément une saison sans récompense.

`seasons.reward_rules` ([ADR 0083](../adr/0083-une-seule-recompense-par-personne.md)) dit la règle que
la saison garde de sa clôture. Vide dans une saison close, c'est l'ancienne règle : **ne pas la
remplir**, cela changerait ses gagnants au prochain recalcul.

La table `season_reviews` ([ADR 0063](../adr/0063-le-bilan-de-saison.md)) a une ligne par
joueur et par saison où il a une note. Mêmes règles : sa migration part **avant** les
fonctions, et elle reste vide jusqu'à la première commande qui recalcule. La page Saisons la lit
directement, sans vue, avec le nom de la meilleure édition.

La table `player_badges` (ADR 0061) a une ligne par joueur, par badge et par édition où il
l'a gagné. Mêmes règles : sa migration part **avant** les fonctions, et elle reste vide
jusqu'à la première commande qui recalcule.

La table `scheduled_match_results` (ADR 0062) dit quel match publié a joué quel match à venir.
Les vues qui montrent une journée prennent celle du match, sinon celle du match à venir qu'il
a joué. Elle non plus ne se remplit qu'à la première commande qui recalcule.

### Vues de lecture

Une vue par besoin de page ([vue d'architecture](overview.md#chemin-de-lecture)).
Chaque vue lit avec les droits de celui qui l'interroge (`security_invoker`) :
elle ne montre rien de plus que les tables qu'elle rassemble, et ne s'écrit pas.
« Cartes » : celles de l'accueil, du podium, d'une équipe, de l'équipe championne et des
participants d'un événement externe. Celles de la page Saisons comptent leurs champions sur les matchs de
sa saison (`player_matches_view`).

| Vue                          | Page                                                   | Ce qu'elle rassemble                                                                                                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `leaderboard_view`           | Saisons, Accueil, Fiche de match, Profil               | Une ligne par joueur et par saison : sa note de saison, son rôle dominant, son équipe actuelle et ses éditions jouées.                                                                                                                                      |
| `gallery_view`               | Joueurs, Recherche rapide                              | Le classement, avec les alias de chaque joueur pour la recherche ; sans les profils fusionnés.                                                                                                                                                              |
| `player_profile_view`        | Profil, cartes, Notes de patch, Espace admin           | Une ligne par joueur non fusionné : son équipe actuelle et, s'il a joué la saison en cours, sa note, son explication, ses statistiques et ses trois champions les plus joués.                                                                               |
| `player_matches_view`        | Profil, Saisons, Fiche de match                        | Une ligne par match joué : l'édition, le champion, le rôle, le K/D/A et le résultat.                                                                                                                                                                        |
| `team_matches_view`          | Équipe, Fiche de match                                 | Une ligne par équipe permanente et par match publié d'une ligue ou d'un tournoi : l'édition, les deux équipes, et si celle-ci l'a gagné.                                                                                                                    |
| `scheduled_matches_view`     | Édition, Équipe, Accueil, Fiche de match, Espace admin | Une ligne par match à venir d'une ligue : sa journée, son coup d'envoi, ses deux équipes, s'il a été joué ([ADR 0062](../adr/0062-les-matchs-a-venir.md)), annulé ou perdu par forfait ([ADR 0064](../adr/0064-match-annule-et-forfait.md)).                |
| `editions_view`              | Événements                                             | Une ligne par édition : ce que la liste affiche (sous-titre, lieu, motif, diffusion), les faits de son statut (sauf sa saison clôturée, lue dans `edition_page_view`), les manches publiées de sa finale, son MVP de soirée et sa dernière journée publiée. |
| `edition_page_view`          | Édition, Accueil, Fiche de match                       | L'en-tête d'une édition : son nom, son type, sa date, sa saison, son lieu, son MVP de soirée et son nombre de matchs.                                                                                                                                       |
| `edition_standings_view`     | Édition, Accueil                                       | Le classement de soirée, avec le pseudo de chaque joueur.                                                                                                                                                                                                   |
| `edition_matches_view`       | Édition, Accueil, Profil                               | Une ligne par joueur et par match : l'équipe gagnante, la ligne de rôle, le côté, le champion, le K/D/A, l'or. Elle donne aussi la série du match, comme `player_matches_view` et `team_matches_view`.                                                      |
| `edition_participants_view`  | Édition                                                | Les participants d'un événement externe, qui n'a pas de match.                                                                                                                                                                                              |
| `edition_registrations_view` | Édition                                                | Les inscrits : leur nom, leur rôle souhaité et, pour une carte, sa note et son équipe ; jamais leur compte Discord ([ADR 0054](../adr/0054-s-inscrire-par-une-commande.md)).                                                                                |
| `player_card_view`           | Profil, cartes                                         | Ses choix affichables (titre, fond, badges, compte Riot principal) et son parcours, qui débloque les titres (ADR 0055 et 0078)                                                                                                                              |
| `recap_view`                 | Édition, Accueil, aperçu de lien                       | Une ligne par publication : sa date, son édition, le vainqueur, le MVP, les comptes de paliers et de nouveaux, et si tous ses matchs ont été supprimés ([ADR 0044](../adr/0044-le-recap-est-une-projection-publique.md)).                                   |
| `recap_risers_view`          | Édition, Accueil                                       | Une ligne par joueur qui monte : son pseudo, sa note avant et après, son palier.                                                                                                                                                                            |
| `recap_newcomers_view`       | Édition, Accueil                                       | Une ligne par nouveau : son pseudo, sa première note de la saison, son palier ([ADR 0070](../adr/0070-le-recap-nomme-les-nouveaux.md)).                                                                                                                     |
| `player_timeline_view`       | Profil                                                 | Une ligne par joueur et par publication où il a joué : l'édition, sa note avant et après, ce que sa carte montrait ([ADR 0056](../adr/0056-la-frise-est-une-projection-par-publication.md)).                                                                |
| `player_badges_view`         | Profil                                                 | Une ligne par joueur, par badge et par édition : combien de fois, l'édition, sa saison et les faits de son statut ([ADR 0061](../adr/0061-les-badges-sont-une-projection-par-edition.md)).                                                                  |
| `patch_notes_view`           | Notes de patch, Profil, Espace admin                   | Une ligne par note de patch, avec son numéro de formule ; jamais son auteur (ADR 0060). La page des notes de patch lit l'avant/après dans la table `patch_note_shifts`, et le pseudo dans `player_profile_view`.                                            |

La pastille « ma carte » de la barre ne passe pas par une vue : le lien entre un
compte Discord et une carte est privé. Le joueur connecté lit la sienne par la
fonction `my_card(org)`, qui ne répond que pour celui qui l'appelle
([ADR 0053](../adr/0053-un-joueur-lit-sa-carte-par-une-fonction.md)). De même, il
lit sa propre inscription par `my_registration(edition)`
([ADR 0054](../adr/0054-s-inscrire-par-une-commande.md)), et ses choix de carte, tous
comptes Riot compris, par `my_customization(org)`
([ADR 0055](../adr/0055-personnaliser-sa-carte-par-une-commande.md)). Un admin lit les inscrits
d'une édition, avec de quoi les retirer, par `admin_registrations(org, edition)`. Tout le monde lit
les photos par `player_photos(org)`, qui rend un joueur et un nom d'image, jamais le compte Discord
([ADR 0075](../adr/0075-les-photos-discord-sont-copiees.md)).

`player_season_ratings.breakdown` garde l'explication de note en JSON, telle
que le domaine la calcule (`RatingBreakdown`, voir la
[spécification de la note](../domain/rating-spec.md#explication-de-note)).
Après une migration qui la vide, on relance le chargement (`load --replace`).
