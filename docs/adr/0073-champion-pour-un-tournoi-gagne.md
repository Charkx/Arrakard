# 0073 — « Champion » se gagne aussi dans un tournoi ou une LAN d'Arrakis

- **Statut** : Accepté ; amende [0061](0061-les-badges-sont-une-projection-par-edition.md)
- **Date** : 2026-12-29

## Contexte

L'ADR 0061 a repris la règle de la v1 : « Champion » ne vient que d'un événement externe que
l'admin déclare gagné par Arrakis. Gagner un tournoi de la communauté ne donnait donc que
« Finaliste », comme à l'équipe battue. Charly a tranché (#287) : un tournoi ou une LAN
d'Arrakis gagnés le donnent aussi.

## Décision

Le type de l'édition dit qui gagne « Champion » :

| Type d'édition                 | Qui le gagne                                                   |
| ------------------------------ | -------------------------------------------------------------- |
| Tournoi, LAN                   | Les joueurs de l'équipe qui gagne la finale (`editionWinner`). |
| LAN externe, événement externe | Tous les participants, si l'admin le déclare gagné. Inchangé.  |
| Ligue, In House                | Personne, même avec une finale marquée.                        |

1. **« Les joueurs de l'équipe » sont ceux qui ont joué pour elle** au moins un match publié de
   l'édition, remplaçants compris, même absents de la finale. Un membre du roster qui n'a pas
   joué ne l'a pas : les faits font foi ([ADR 0003](0003-faits-et-projections.md)). Celui qui a
   dépanné deux équipes du même tournoi l'a si l'une d'elles gagne, même s'il finit dans l'autre.
2. **Une équipe se reconnaît comme ailleurs dans le domaine** : par son nom, sans la casse ni les
   espaces autour. Dans un tournoi, le tag et le nom d'une équipe permanente la désignent tous
   les deux, anciens compris ([ADR 0068](0068-renommer-une-equipe.md), `isSameTeam`). Dans une
   LAN, les équipes sont d'un soir : seul le nom écrit compte.
3. **Une fois par joueur et par édition**, même si la finale a plusieurs manches.
4. **Sans finale publiée, pas de vainqueur**, donc pas de badge.
5. **Une victoire déclarée ne compte que pour un événement externe.** L'ADR 0061 laissait son
   badge à une ancienne édition d'un autre type qui la portait depuis la v1. Ce n'est plus le
   cas : elle le donnerait aussi aux perdants d'un tournoi, ou dans une ligue.

## Options écartées

- **Seulement l'équipe championne** (`championLineup`, les cinq de la dernière manche) : un
  remplaçant qui a gagné la demi-finale a gagné le tournoi avec les autres.
- **Tout le roster** : il dit la place d'un joueur aujourd'hui, pas qui a joué ce jour-là, et une
  LAN n'en a pas.
- **La ligue aussi** : Charly ne retient que le tournoi et la LAN.
- **Un nouveau badge** : une règle de plus à expliquer, et une migration pour la même idée.

## Conséquences

- Aucune migration : `champion` est déjà une valeur de `player_badges.kind`.
- Tout recalcul refait tous les badges : ceux des tournois passés arrivent à la première commande
  qui recalcule, une fois les fonctions envoyées
  ([Mise en ligne](../operations/mise-en-ligne.md#brancher-la-connexion-discord)).
- Un ancien tournoi dont la finale n'est pas marquée ne donne rien, tant qu'un admin ne la marque
  pas en corrigeant le match.
- Une finale publiée manche par manche donne le badge au gagnant de la dernière manche publiée. Il
  peut changer de main à la suivante, comme le vainqueur de l'édition
  ([ADR 0047](0047-la-finale-se-marque-a-la-saisie.md)).
- « Champion » s'écarte de la v1. Le golden master ne contrôle pas les badges : il ne change pas.
