# 0068 — Une équipe renommée garde ses anciens noms, et ses matchs avec

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Complète** : [0004](0004-identite-joueur-par-id.md) (les alias, pour les joueurs) ; **précise** [0033](0033-transferts-dates-du-jour.md), [0047](0047-la-finale-se-marque-a-la-saisie.md) et [0062](0062-les-matchs-a-venir.md)

## Contexte

Un admin veut changer le nom ou le tag d'une équipe (#236). Or un match n'a pas d'identifiant
d'équipe : `matches.winner_team` et `performances.team` portent un **texte**, le tag (fichier
Excel) ou le nom (saisie à la main). `permanentTeam` retrouve l'équipe en comparant ce texte aux
tags, puis aux noms ; la vue `team_matches_view` refait la même règle en SQL. Seules une ligue et
un tournoi opposent des équipes permanentes (`teamsAreRosters`).

Changer le tag sans précaution retirerait donc à l'équipe ses anciens matchs, son bilan et ses
titres. Une ligue en cours aurait deux lignes pour elle, et le fichier suivant, encore à l'ancien
tag, la dirait inconnue. Pire, une autre équipe qui prendrait l'ancien tag prendrait aussi les matchs.

Rien de cela ne touche les notes : leur calcul ne lit jamais le nom d'une équipe.

## Décision

1. **Les matchs ne sont pas réécrits. L'équipe retient ses anciens noms et ses anciens tags**, dans
   deux colonnes de `teams` : `former_names` et `former_tags`. La commande `renameTeam` y range ce
   que l'équipe quitte.
2. **Un ancien texte se lit comme l'actuel** (`currentTeamText`, domaine) : un ancien tag donne le
   tag d'aujourd'hui, un ancien nom le nom d'aujourd'hui. Le reste ne change pas. Cette traduction
   se fait **à l'entrée** : dans `project()` et l'aperçu, dans le contrôle de la finale, et dans les
   vues publiques. Tout ce qui suit compare des textes actuels, comme si l'équipe s'était toujours
   appelée ainsi. Les anciens matchs, classements et récaps **affichent donc le nouveau nom**.
3. **Un texte ne désigne qu'une équipe.** Un nouveau nom ou un nouveau tag est refusé s'il est le
   tag, le nom, l'ancien tag ou l'ancien nom d'une **autre** équipe, même archivée ; le message dit
   laquelle. `createTeam` suit la même règle. Reprendre l'un de **ses** anciens noms est permis.
4. **Une équipe ne retient un texte que s'il la désignait.** Deux équipes déjà homonymes avant cet
   ADR se partagent un nom, mais ses matchs vont à une seule. Si celle-ci change de nom, elle les
   garde ; si c'est l'autre, elle n'en prend aucun.
5. **L'import reconnaît** le tag, le nom, l'ancien tag et l'ancien nom d'une équipe, et enregistre
   le tag actuel.
6. **Une équipe ne joue pas contre elle-même** : en ligue et en tournoi, une feuille de match saisie,
   corrigée ou importée qui l'oppose à l'un de ses anciens textes est refusée.
7. **Les équipes d'un soir (In House, LAN) ne sont jamais traduites**, même si l'une porte l'ancien
   nom d'une équipe permanente.
8. Une équipe archivée ne se renomme pas : il faut d'abord la restaurer, comme pour ses divisions.

## Options écartées

- **Réécrire le texte des anciens matchs** : la lecture resterait simple, mais on modifierait des
  faits (ADR 0003), sans retour possible si le nom était ambigu. L'import aurait quand même besoin
  des anciens noms.
- **Donner à chaque match l'identifiant de ses équipes**, comme aux joueurs (ADR 0004) : la solution
  la plus solide. Mais il faudrait rattacher tous les matchs en ligne et changer la saisie, l'import,
  la correction et les vues, pour quelques renommages par an. Les anciens noms resteraient
  nécessaires à l'import. Cet ADR ne ferme pas cette voie.
- **Une projection « équipes de chaque match »** : la règle ne serait écrite qu'une fois, mais les
  pages d'équipe seraient vides entre la migration et le premier recalcul.
- **Une table `team_aliases`**, comme `player_aliases` : une table, ses droits et une jointure de
  plus pour une trentaine d'équipes. Les commandes passent une par une (ADR 0009) : le contrôle de
  la commande suffit.
- **Une seule liste, noms et tags mêlés** : on ne saurait plus s'il faut afficher le tag ou le nom.
- **Accepter l'ancien nom d'une autre équipe après confirmation**, comme pour les joueurs : une
  performance porte l'identifiant de son joueur, un match n'a que le texte de ses équipes. Les
  anciens matchs changeraient d'équipe, et deux équipes qui se sont affrontées pourraient devenir
  la même.

## Conséquences

- Renommer change une ligne de `teams`. Le recalcul qui suit chaque commande remet à jour les
  classements de soirée et les récaps ; les notes sont identiques.
- La traduction existe deux fois, dans le domaine et en SQL (`current_team_text`), comme
  `permanentTeam` avant elle. Les deux ont les mêmes cas de test.
- Cette traduction ralentit les vues, sans gêner. Sur 400 matchs et 260 joueurs inventés (base
  locale, le 2026-12-26), lire toute l'organisation prend 113 ms au plus pour `team_matches_view`
  (49 sans traduction) et 135 ms pour `player_card_view` (19 sans) ; une seule équipe prend 57 ms,
  un seul joueur 1 ms.
- Un ancien tag reste **réservé pour toujours**, même pris par erreur et quitté aussitôt. L'écran
  demande donc une confirmation. Le libérer demanderait une correction en base.
- Des matchs restés sous un texte qu'aucune équipe ne portait rejoignent l'équipe qui prend ce nom,
  comme à la création d'une équipe aujourd'hui.
- L'espace admin montre une feuille de match telle qu'elle a été saisie, avec l'ancien nom. Un
  message Discord déjà envoyé le garde aussi (ADR 0046).
- Restaurer une équipe homonyme peut encore déplacer les matchs écrits sous le nom partagé (cas
  ouvert de #235). Remède : renommer d'abord l'équipe active, qui les garde alors. La règle 3
  empêche tout nouvel homonyme.
