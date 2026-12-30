# Cas d'usage

Ce que le système doit faire. La colonne « Tranche » garde la trace de l'ordre de
livraison prévu ([ADR 0011](../adr/0011-livrer-par-tranches.md)) : **T1** la lecture,
**T2** la soirée (saisir et publier), **T3** l'histoire. « Peut suivre » voulait dire : pas
indispensable à la fin de la tranche. Ce qui reste à faire se lit dans
les [milestones](https://github.com/Charkx/Arrakard/milestones).

La v2 ne vise pas la parité avec la v1
([ADR 0016](../adr/0016-perimetre-repris-de-la-v1.md)). Les cas d'usage
marqués _nouveau_ n'existent pas en v1.

Les termes en gras sont définis dans le [glossaire](../domain/glossary.md).

## Visiteur

| ID  | Cas d'usage                                                                                                                                                                                 | Tranche |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| V1  | Voir le **classement** de la **saison active**, filtrable par **rôle**, avec podium                                                                                                         | T1      |
| V2  | Voir la **carte** et le profil d'un joueur : note, sous-notes, **palier**, historique de matchs, champions                                                                                  | T1      |
| V3  | Remonter le temps d'un joueur : son **historique de note** et sa carte après chaque édition, puis de saison en saison. Au grain de la publication en T2                                     | T1      |
| V4  | Voir une page **édition** : résultats, matchs, **classement de soirée**, séries à filtrer par **tour ou journée**, **matchs à venir** d'une ligue                                           | T1      |
| V5  | Voir le profil d'une **équipe** : roster, palmarès, confrontations directes, **classement de ligue** et **matchs à venir**                                                                  | T1      |
| V6  | Parcourir la galerie de toutes les cartes (recherche, filtre par palier). C'est la seule liste de cartes                                                                                    | T1      |
| V7  | Page d'**accueil** : la **prochaine édition** et de quoi s'y inscrire, le top 3 de la **saison active**, le dernier **récap**, à partager par un lien, et l'**agenda**                      | T1      |
| V8  | Feuilleter l'**album de saison** : les cartes figées de chaque saison clôturée et ses **récompenses de saison**, avec un aperçu pour la saison en cours. Remplace l'ArrakisDex              | T3      |
| V9  | Recherche rapide (palette de commandes)                                                                                                                                                     | T3      |
| V10 | Comprendre une note : lire l'**explication de note** d'un joueur, pourquoi elle a bougé, et ce qui lui manque pour le palier suivant. _Nouveau_                                             | T1      |
| V11 | Lire le **récap** d'une publication : qui monte, les nouveaux, combien changent de palier, le MVP, les badges gagnés. _Nouveau_                                                             | T2      |
| V12 | Voir son **bilan de saison** en haut de l'album : un aperçu pendant la saison, définitif à sa clôture. Le partager viendra ensuite. _Nouveau_                                               | T3      |
| V13 | Lire la **fiche de match** d'un match à venir : les dix cartes, les duels par rôle, l'historique entre les deux équipes, deux anecdotes tirées des chiffres. _Nouveau_                      | T3      |
| V14 | Lire une **note de patch** : ce qui change dans le calcul de la note, pourquoi, et la note de chacun avant et après. _Nouveau_                                                              | T3      |
| V15 | **Comparer** deux joueurs : leurs cartes, qui est devant sur chaque chiffre, et leurs **parties communes**, l'un contre l'autre et ensemble. Partager la comparaison par un lien. _Nouveau_ | T3      |

## Joueur connecté

| ID  | Cas d'usage                                                                                                       | Tranche         |
| --- | ----------------------------------------------------------------------------------------------------------------- | --------------- |
| J1  | Se connecter avec Discord                                                                                         | T2              |
| J2  | Personnaliser **sa** carte (titre et fond selon son palier ; badges, comptes Riot et photo Discord à tout palier) | T2              |
| J3  | S'**inscrire** à une édition à venir, modifier ou annuler son inscription                                         | T2              |
| J4  | Exporter sa carte en PNG et la partager sur Discord                                                               | T3              |
| J5  | Voir où il en est : sa carte en un clic depuis la barre du haut, sa soirée en tête du récap. _Nouveau_            | T2, peut suivre |

## Admin

| ID  | Cas d'usage                                                                                                                                                                                                                                                       | Tranche         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| A1  | **Importer une édition** depuis un fichier Excel, en **brouillon**, avec détection des réimports, des joueurs inconnus, des équipes inconnues et des **transferts**                                                                                               | T2              |
| A2  | Corriger un match ou une performance, en brouillon ou déjà publié                                                                                                                                                                                                 | T2              |
| A3  | Créer, modifier, archiver une édition (y compris événements externes sans matchs) ; la **clôturer** quand les faits ne suffisent pas à la terminer                                                                                                                | T2              |
| A4  | Gérer les équipes et les rosters : créer, **renommer**, transférer un joueur, archiver, restaurer, changer de division, donner une couleur et un **logo**                                                                                                         | T2              |
| A5  | **Fusionner** deux profils qui désignent le même joueur                                                                                                                                                                                                           | T2              |
| A6  | Lier une carte à un compte Discord                                                                                                                                                                                                                                | T2              |
| A7  | Ouvrir et clôturer une **saison** (la clôture fige les notes de la saison)                                                                                                                                                                                        | T2              |
| A8  | Désigner le **MVP de soirée**, le changer ou le retirer, et ajuster le **barème** d'une édition                                                                                                                                                                   | T2, peut suivre |
| A9  | Consulter et gérer les inscriptions d'une édition                                                                                                                                                                                                                 | T2              |
| A10 | Configurer les chaînes Twitch suivies                                                                                                                                                                                                                             | T3              |
| A11 | **Publier** les résultats en brouillon d'une édition, après avoir lu l'**aperçu** de ce qui va changer et confirmé un court résumé. _Nouveau_                                                                                                                     | T2              |
| A12 | Obtenir une proposition d'équipes d'In House équilibrées, à partir des inscrits, de leurs rôles et de leurs notes. _Nouveau_                                                                                                                                      | T3              |
| A13 | Simuler un changement de règle de note, puis le publier avec sa **note de patch**. _Nouveau_                                                                                                                                                                      | T3              |
| A14 | **Saisir un match à la main**, en brouillon, quand il n'y a pas de fichier Excel (soirées In House) ; la feuille reprend les équipes et les joueurs du dernier match de l'édition et, en ligue, tournoi ou LAN, propose la manche suivante de sa série (ADR 0074) | T2              |
| A15 | Annoncer les **matchs à venir** d'une ligue : équipes, **journée**, date et heure ; les corriger, les supprimer, les marquer annulés ou perdus par forfait, même joués. _Nouveau_                                                                                 | T3              |
| A16 | **Renommer** un joueur ; son ancien pseudo reste reconnu dans la recherche et à l'import. _Nouveau_                                                                                                                                                               | T3              |

## Système

| ID  | Cas d'usage                                                                                                                                | Tranche |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| S1  | Recalculer toutes les **projections** quand les faits changent : à chaque migration en T1, à chaque publication et à chaque commande en T2 | T1      |
| S2  | Attribuer le rôle admin d'après le rôle Discord, et le retirer quand il disparaît                                                          | T2      |
| S3  | Annoncer chaque publication sur Discord, avec le lien du récap                                                                             | T2      |
| S4  | Exposer le statut « en direct » des chaînes Twitch                                                                                         | T3      |
| S5  | Rejouer la migration v1 → v2 de bout en bout, sans intervention manuelle. Ne sert plus qu'aux tests (ADR 0065). _Nouveau_                  | T1      |

## Critères de mise en ligne de la tranche 1

Ils ont servi à la mise en ligne du 2026-11-21 (#16). Leur texte est dans l'historique
de git.

## Critères de bascule

Sans objet : la v1 est arrêtée, sans bascule
([ADR 0065](../adr/0065-la-v1-est-arretee-sans-bascule.md)).
