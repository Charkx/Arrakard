# 0047 — La finale se marque à la saisie, et oppose toujours les deux mêmes équipes

- **Statut** : Accepté ; précise [0037](0037-saisir-un-match-a-la-main.md) et [0039](0039-decider-a-l-import.md) ; complète [0044](0044-le-recap-est-une-projection-publique.md) ; précisé par [0068](0068-renommer-une-equipe.md) (une équipe renommée reste la même) et [0074](0074-les-series-en-bo1-bo3-et-bo5.md) (la finale est une série)
- **Date** : 2026-12-23

## Contexte

Le vainqueur d'une édition est celui de sa finale, et publier la finale termine
l'édition ([ADR 0013](0013-statut-d-edition-deduit.md)). Or rien n'écrivait
cette marque : une édition saisie dans la v2 n'avait jamais de vainqueur. Une
finale mal marquée a des effets visibles de tous : un faux vainqueur, une
édition terminée trop tôt. Charly a tranché le 2026-12-23.

## Décision

1. **L'admin marque la finale lui-même** : une case à la saisie d'un match, une
   case par match dans la revue d'import. Rien n'est coché d'avance.
2. **Une seule marque, `isFinal`**, pour toutes les éditions. Dans une ligue,
   elle ne désigne que la grande finale.
3. **Tous les matchs marqués d'une édition opposent les deux mêmes équipes**
   (`finalConflict`, domaine). Sinon la commande est refusée (`conflict`), et le
   message nomme les deux affiches. Les côtés et la casse ne comptent pas.

## Options écartées

- **Deviner la finale** (le dernier match du fichier) : faux pour une journée de
  ligue ou un fichier incomplet, et personne ne l'aurait voulu.
- **Deux marques, finale et grande finale** : une colonne et un choix de plus,
  pour des finales intermédiaires que rien n'affiche.
- **Accepter toute marque, et compter sur l'aperçu** pour repérer l'erreur : le
  serveur peut la voir, il la refuse.

## Conséquences

- Les noms d'équipe sont du texte libre : une équipe écrite de deux façons dans
  deux manches fait refuser la finale. Il faut corriger le nom, ou, dans une
  ligue ou un tournoi, relier l'équipe inconnue à la bonne pendant l'import.
- Une finale publiée en plusieurs fois termine l'édition dès la première manche
  publiée, et le récap de celle-ci nomme son gagnant. Il vaut mieux publier
  toutes les manches ensemble.
- Une case oubliée ne se rattrape pas encore : la correction d'un match (#48) le
  permettra. D'ici là, l'admin peut clôturer l'édition, sans vainqueur.
