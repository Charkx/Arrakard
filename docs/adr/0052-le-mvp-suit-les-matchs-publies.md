# 0052 — Après une correction, le MVP de soirée suit les matchs publiés

- **Statut** : Accepté ; amende [0049](0049-corriger-et-supprimer-un-match.md) (point 4) ; complète [0050](0050-changer-le-mvp-sans-publier.md)
- **Date** : 2026-12-23

## Contexte

La relecture de #152 a trouvé deux cas que les ADR 0049 et 0050 ne règlent pas.
Un MVP dont on supprime le seul match publié gardait son titre s'il jouait aussi
un brouillon : la page publique montrait un MVP sans match. Et un MVP désigné par
une publication vidée de ses matchs restait dans ce récap vide. Charly a tranché
le 2026-12-23.

## Décision

1. **Un MVP sans aucun match publié dans l'édition perd son titre**, même s'il joue
   un brouillon.
2. **Si la publication qui le désigne est vidée** et qu'il garde son titre, la
   dernière publication qui a encore un match le désigne à sa place.
3. **Un MVP de la v1 qui n'avait déjà aucun match publié** dans l'édition garde
   son titre : corriger un autre match ne doit pas retirer un titre donné autrement.
   Il le perd seulement si le changement lui retire son dernier match, même un
   brouillon. Le point 2 vaut aussi pour lui.

## Options écartées

- **Garder le titre tant qu'il joue un brouillon** : la règle différait de celle du
  choix d'un MVP, qui demande un match publié.
- **Laisser le MVP dans le récap vidé** : il fallait le choisir à nouveau pour le
  déplacer.

## Conséquences

- Une désignation plus ancienne ne revient pas : si la journée 3 vidée avait remplacé
  le MVP de la journée 1, c'est la dernière journée restante qui le montre.
- Un MVP qui a perdu son titre peut le retrouver quand son brouillon est publié,
  si l'admin le désigne à ce moment-là.
- Supprimer un match peut ajouter un MVP à un autre récap, déjà partagé.
