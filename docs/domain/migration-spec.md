# Spécification de la migration v1 → v2

La migration transforme une sauvegarde de la base v1 en faits v2. Elle a rempli la
v2 ; elle ne se rejoue plus sur le site en service
([ADR 0065](../adr/0065-la-v1-est-arretee-sans-bascule.md)), seulement en local et
dans l'organisation d'essai. Elle est faite par le paquet
[`tools/migrate-v1`](../../tools/migrate-v1), en deux temps :

1. **Planification** (`planMigration`, fonction pure) : lit la sauvegarde v1
   (un objet JSON par table), produit les lignes v2 et un **rapport
   d'anomalies**. Rien n'est écrit.
2. **Écriture** (`loadPlan`) : insère les lignes dans l'organisation, puis
   recalcule les projections à partir des faits relus dans la base. Le tout en
   une seule transaction : si une étape échoue, la base reste dans l'état
   d'avant.

Chiffres de la sauvegarde du 2026-10-05 : 3 saisons, 3 splits, 11 éditions,
417 matchs, 2 085 lignes de match (4 170 performances), 301 joueurs,
32 équipes.

## Principes

1. **Migrer fidèlement, corriger ensuite.** Une donnée v1 fausse est migrée
   telle quelle et signalée dans le rapport. Elle est corrigée après la
   migration par une commande v2 (correction de match, fusion…), donc
   journalisée ([ADR 0009](../adr/0009-serialiser-et-journaliser-les-commandes.md)).
   Sans cela, on ne pourrait plus vérifier que les notes v2 égalent les notes
   v1 : chaque correction ferait bouger une note.
2. **Les identifiants v1 sont conservés.** Joueurs, équipes, éditions et
   matchs gardent leur UUID : les liens existants vers les cartes et les
   éditions restent valides, et chaque ligne v2 se compare à sa ligne v1.
3. **Les données calculées ne sont pas migrées.** Les notes, statistiques,
   formes et historiques v1 sont recalculés par `project()`. Les caches v1
   ne servent même pas à vérifier le résultat : ils sont périmés (M9).
4. **La migration est rejouable.** Même sauvegarde, même résultat. On la
   répète sur le staging autant que nécessaire.

## Identité des joueurs

En v1, une performance n'est reliée à un joueur que **par son nom** : les
colonnes `a_player_id` et `b_player_id` de `match_rows` sont vides sur toutes
les lignes.

La v1 regroupe les performances par **clé de joueur** :

1. retirer un tag d'équipe en tête (`^[A-Z]{2,4}\s+`) ;
2. passer en minuscules, retirer les accents, réduire les espaces.

La migration applique **exactement** cette clé, pour que les notes recalculées
portent sur les mêmes performances qu'en v1.

| Situation                                 | Règle                                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Une clé, un joueur v1                     | Les performances vont à ce joueur                                                                                            |
| Une clé, aucun joueur v1                  | Nouveau joueur, nommé d'après la graphie la plus fréquente ; signalé                                                         |
| Une clé, plusieurs joueurs v1 (homonymes) | Les performances vont au joueur dont l'équipe actuelle apparaît dans les lignes ; les autres n'en reçoivent aucune ; signalé |
| Joueur v1 sans performance                | Migré tel quel (roster, inscrit…)                                                                                            |
| Joueur fusionné (`merged_into`)           | Migré avec `merged_into`, sans performance ; ses graphies deviennent des alias du joueur conservé                            |

Chaque graphie rencontrée dans les lignes devient un **alias** normalisé
(`player_aliases`) du joueur auquel elle a été attribuée
([ADR 0004](../adr/0004-identite-joueur-par-id.md)).

## Correspondance des tables

| v1                                           | v2                                  | Règles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| —                                            | `organizations`                     | Une organisation Arrakis, règles de note `v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `seasons`, `splits`                          | `seasons`                           | Un seul niveau de période (ADR 0014) : la saison reprend les dates et l'état de son unique split (`is_active` → `open`, sinon `closed`). La migration s'arrête si une saison a plusieurs splits. Une saison sans split est reprise clôturée, sans dates, et signalée                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `teams`                                      | `teams`                             | Telle quelle, sauf le logo : extrait vers le stockage de fichiers, `logo_url` n'en garde que l'adresse (ADR 0015)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `players`                                    | `players`                           | `name` → `nickname`. Les colonnes calculées (note, palier, forme…) sont ignorées                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `players.team_id`, `status`                  | `team_memberships`                  | Un passage en cours. `joined_on` : date de la première édition jouée avec ce tag, sinon début de la saison active                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `players.customization`                      | `card_customizations`               | `title`, `selectedBadges`, `background`, `accounts` → `riot_accounts`. `bio` non reprise, signalée dans le rapport (ADR 0016)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `players.riot_id`                            | `card_customizations.riot_accounts` | Ajouté comme compte principal s'il n'y figure pas déjà                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `editions`                                   | `editions`                          | `ligue_div1` → `league_div1`, `ligue_div2` → `league_div2`. Prestige conservé. `status` non repris : il se déduit, et une édition `completed` reçoit une clôture (ADR 0013). `division` non reprise : le type la porte. `split_id` → `season_id` : la saison du split ; sans split, l'édition reste hors saison et est signalée. Si l'édition citait une autre saison que celle de son split, celle du split est retenue et l'écart signalé. `ih_teams` non migré (ADR 0016)                                                                                                                                                                                                                                      |
| `editions.mvp_player_name`                   | `editions.event_mvp_player_id`      | Résolu par la clé de joueur                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `matches`                                    | `matches`                           | Durée lue dans `duration_display` (`mm:ss`), exacte à la seconde. `journee` → `matchday`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `match_rows`                                 | `performances`                      | Une ligne v1 → deux performances (côtés A et B). `line` : 0 à 4 dans l'ordre TOP, JGL, MID, ADC, SUP. `WIN`/`LOSE` → `win`/`loss`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `edition_participants`                       | `edition_participants`              | Telle quelle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `registrations`                              | `registrations`                     | Telle quelle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `player_split_stats`, `player_event_entries` | —                                   | Caches calculés, non migrés (M9). Les résultats de tournoi sans match (M4) sont abandonnés aussi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `app_settings`                               | —                                   | Chaînes Twitch et lives manuels : cas d'usage de la tranche 3, non migrés. Conservés dans la sauvegarde                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| —                                            | `publications`                      | Une publication par édition de la v1, ou par journée quand `journee` est renseignée ([ADR 0045](../adr/0045-les-publications-des-editions-de-la-v1.md)) ; les matchs d'une ligue sans journée viennent en dernier. Aucune pour une édition sans match. `published_at` : la date de l'édition à midi UTC, plus une seconde par publication du même jour pour garder leur ordre. `published_by` vide : la v1 ne disait pas qui avait saisi. `designates_event_mvp` : vrai pour la dernière publication d'une édition qui a un MVP de soirée ([ADR 0048](../adr/0048-la-publication-designe-le-mvp.md)). L'identifiant est tiré de l'édition et de la journée : l'adresse d'un récap tient d'un chargement à l'autre |

### Quand la migration s'arrête

Elle refuse de produire un plan, avec un message qui nomme la ligne en cause,
quand la sauvegarde se contredit :

- une saison contient plusieurs splits (la v2 n'a qu'un niveau de période) ;
- un split cite une saison absente, ou une édition un split absent ;
- une ligne de match cite un match absent, ou un match une édition absente.

La vérification s'arrête de même si la référence v1 cite un split absent de
la sauvegarde.

### Règles décidées, pas encore appliquées

Le code de `tools/migrate-v1` ne les applique pas encore. Chacune fera
l'objet d'un ticket :

- les logos sont encore recopiés tels quels (ADR 0015) ;
- les éditions `completed` ne reçoivent pas encore de clôture (ADR 0013).

## Anomalies de la sauvegarde

Constatées par profilage de la sauvegarde du 2026-10-05. Le rapport de
migration les liste à chaque exécution, ligne par ligne.

| #   | Constat                                                                                                                                                                                                                                                    | Règle de migration                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1  | 2 graphies des lignes de match (24 performances) ne correspondent à aucun joueur, à la casse près                                                                                                                                                          | Résolues par la clé de joueur, qui ignore la casse. Rien à signaler                                                                              |
| M2  | 2 joueurs v1 portent le même nom, dans deux équipes. Les lignes ne citent qu'une équipe ; en v1, **les deux cartes affichaient les mêmes parties**                                                                                                         | Performances au joueur de l'équipe citée ; l'autre est migré sans performance. Signalé : fusion ou suppression à décider après la bascule        |
| M3  | 3 matchs de Div 2 où **les deux équipes ont perdu**, et où le vainqueur enregistré n'est aucune des deux. Deux d'entre eux sont identiques (même affiche, même vainqueur)                                                                                  | Migrés tels quels (parité des notes). Signalés : à corriger ou supprimer après la bascule, par commande                                          |
| M4  | 14 résultats d'un tournoi **sans match** (`player_event_entries` de type `tournament`), rattachés par erreur à une édition Div 1. Ils n'existent nulle part ailleurs                                                                                       | Abandonnés ([ADR 0022](../adr/0022-perimetre-de-la-tranche-2.md)) : listés dans le rapport, conservés dans la sauvegarde                         |
| M5  | 10 lignes de match sans nom d'équipe (Div 1)                                                                                                                                                                                                               | Complétées par `matches.team_a` ou `team_b` selon le côté                                                                                        |
| M6  | Dans les lignes de match, des équipes absentes de `teams` : équipes d'In House, et noms « tag + joueur » (anomalie A7 de la note)                                                                                                                          | `performances.team` est un texte libre : migré tel quel                                                                                          |
| M7  | Statuts d'édition périmés : une LAN externe passée est encore « en cours »                                                                                                                                                                                 | Le statut v1 n'est pas repris : il se déduit de la date (ADR 0013)                                                                               |
| M8  | Aucun historique d'équipe (`player_team_history` vide) : seule l'équipe actuelle est connue                                                                                                                                                                | Un seul passage par joueur, avec une date d'arrivée estimée (voir la correspondance)                                                             |
| M9  | **Les caches de notes v1 sont périmés.** `player_split_stats` a été rempli en une fois le 2026-06-08 (carrière rangée dans le split 2024, split 2025 vide) ; les colonnes de `players` datent du 2026-06-29 (124 joueurs à 0 partie alors qu'ils ont joué) | Non migrés, et pas utilisés comme référence. **La vue « toutes saisons » de la v1 les affiche** : des cartes changeront à la bascule, à annoncer |

## Vérification

On ne compare pas un calcul à un cache, qui peut être faux (M9) : on le
compare à **une autre exécution du calcul de référence**.

- **Référence** : le code v1, rejoué sur la sauvegarde par l'extracteur du
  golden master (option `V1_REFERENCE`). Fichier non anonymisé, local, ignoré
  par git (`*.local.json`).
- **Résultat v2** : `project()` avec les règles `v1`, sur les lignes migrées.

La migration est acceptée quand :

1. pour chaque joueur et chaque saison, **note, impact, constance, clutch,
   parties, victoires et défaites** sont égaux, sauf les écarts **expliqués**
   par une anomalie connue ;
2. chaque compte Discord lié en v1 est lié au même joueur ;
3. les nombres de lignes concordent : 417 matchs, 4 170 performances,
   301 joueurs.

Un écart non expliqué bloque la mise en ligne. Les critères complets sont dans
les [cas d'usage](../product/use-cases.md#critères-de-mise-en-ligne-de-la-tranche-1).

### Procédure

```sh
# 1. Référence v1 (code v1 rejoué sur la sauvegarde)
V1_REPO=../arrakis-cards V1_BACKUP=<sauvegarde> \
  V1_REFERENCE=tools/migrate-v1/v1-reference.local.json pnpm golden-master:extract

# 2. Plan, anomalies et écarts (rien n'est écrit)
pnpm --filter @arrakis/migrate-v1 report <sauvegarde> v1-reference.local.json

# 3. Chargement dans la base locale (supabase db start), rejouable à volonté
pnpm --filter @arrakis/migrate-v1 load <sauvegarde>
```

Le chargement affiche d'abord le rapport, puis écrit. Deux garde-fous :

- il vise la base locale, ou celle de la variable `DATABASE_URL` ; une base
  hébergée exige `--confirm-hosted` ;
- il refuse une organisation qui contient déjà des données. Pour rejouer la
  migration, il faut `--replace` : l'organisation est alors vidée puis
  remplie. **Tout ce qui y a été saisi depuis le chargement précédent est
  perdu**, inscriptions et personnalisations de carte comprises. On ne rejoue donc
  jamais la migration dans l'organisation `arrakis` en ligne (ADR 0065).

Pour développer sans donnée réelle, le dépôt contient une **sauvegarde de
démonstration** entièrement inventée (`tools/migrate-v1/demo-backup`) :

```sh
pnpm --filter @arrakis/migrate-v1 load demo-backup --replace
```

### Résultat sur la sauvegarde du 2026-10-05

Notes (joueur × saison) comparées : **aucun écart inexpliqué**. La
comparaison a été relancée le 2026-11-12, après le passage à la saison seule
(ADR 0014) : le résultat est le même qu'avant, et aucune édition n'est hors
saison.

Il reste 2 écarts, tous deux pour un seul joueur de la saison 2026 (impact 48 → 51
et clutch 52 → 53 ; note inchangée). Ils sont **expliqués par l'anomalie A6**
de la [spécification de la note](rating-spec.md) : ce joueur a autant de parties
en TOP qu'en MID. La v1 lit les éditions dans l'ordre de stockage et
rencontre MID d'abord ; la v2 les lit dans l'ordre chronologique et rencontre
TOP d'abord. Le rôle dominant change, et avec lui la médiane de l'impact. Le
résultat v2 ne dépend plus de l'ordre de stockage : c'est lui qui est retenu.
