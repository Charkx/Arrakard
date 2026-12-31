# 0056 — La frise d'un joueur est une projection par publication

- **Statut** : Accepté ; précise [0003](0003-faits-et-projections.md) et [0044](0044-le-recap-est-une-projection-publique.md) ; point 3 complété le 2026-12-30 (la frise d'une saison passée) et le 2026-12-31 (la frise devient une courbe)
- **Date** : 2026-12-24

## Contexte

L'onglet Frise du profil (cas d'usage V3, #116) montre la note après chaque
publication, et la carte de ce moment. La base ne garde que la note de saison
actuelle, la note de carrière par édition et, dans les récaps, ceux qui montent.
Le HANDOFF de la maquette propose d'enregistrer un instantané par édition ;
l'écart E16 l'a refusé : l'historique se recalcule.

## Décision

1. **Une étape par joueur et par publication où il a joué**, dans la table
   `player_timeline`, écrite par le seul recalcul (`projectTimeline`).
2. **« Avant » compte la même chose que le récap** : les matchs des publications
   précédentes, avec leurs corrections, et ceux sans publication.
3. **Une étape garde ce que la carte montrait** : note, sous-notes, palier, rôle,
   parties, éditions, champions. Le titre, le fond et l'équipe sont ceux
   d'aujourd'hui : aucun fait ne dit ce qu'ils étaient.

   > **Complété le 2026-12-30** (#290) : la page montre aussi les saisons passées. La frise d'une
   > saison passée porte l'équipe d'alors, déduite des matchs
   > ([ADR 0081](0081-l-histoire-d-un-joueur-a-la-lecture.md), règle 2), et ni titre ni fond. Celle
   > de la saison en cours ne change pas.

   > **Complété le 2026-12-31** (#290) : l'onglet Frise laisse la place à « Sa progression », une courbe
   > sur la page, comme dans la maquette. Dans la carrière, elle enchaîne toutes les saisons. Elle
   > demande deux étapes au moins. La page ne montre plus la carte de chaque moment, et ne lit plus
   > que la note et le palier d'une étape ; la table garde le reste. L'édition, le jour, la variation
   > et le changement de palier restent dans une liste que lit un lecteur d'écran.

4. **Les baisses y paraissent** : l'ADR 0044 les laisse au profil.

## Options écartées

- **Un instantané enregistré à la publication** : corriger un match ne le
  changerait pas, et il finirait par contredire la note.
- **Calculer dans le navigateur** : il lui faudrait tous les matchs du joueur avec
  l'or, la durée et le poids de chaque édition, pour refaire un calcul que le
  serveur fait déjà.
- **Une étape par édition** : une ligue publiée en cinq journées n'aurait qu'un
  point.

## Conséquences

- Corriger un match change toutes les étapes qui le suivent.
- Le recalcul écrit une ligne de plus par joueur et par publication : quelques
  milliers de lignes au plus à l'échelle du projet.
- La migration part **avant** les fonctions : sans la table, tout recalcul
  échouerait, donc toute commande.
- La frise reste vide jusqu'à la première commande qui suit la migration ; d'ici là,
  l'onglet d'un joueur noté ne paraît pas.
- L'historique de note reste au grain de l'édition : la frise couvre le grain de la
  publication que l'ADR 0012 prévoyait.
