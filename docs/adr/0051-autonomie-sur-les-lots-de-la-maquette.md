# 0051 — L'autonomie couvre les lots de la maquette, avec une pause

- **Statut** : Accepté, amendé par [0066](0066-autonomie-par-milestone.md) (l'autonomie et la pause par milestone)
- **Date** : 2026-12-23

## Contexte

L'[ADR 0043](0043-l-agent-seul-jusqu-a-la-bascule.md) confie les trois portes à
l'agent pour les tickets de la tranche 2. Le 2026-12-21, Charly a étendu ce mode
aux lots 1 à 3 de la maquette V2 ([ADR 0040](0040-lots-de-la-maquette-et-tranches.md)),
mais cet accord n'était écrit nulle part dans le dépôt.

Le rythme a aussi changé : le 2026-12-23, dix PR ont été fusionnées, soit environ
8 100 lignes ajoutées. Personne ne relit autant dans la journée, et Charly doit
pouvoir dire ce que fait chaque PR.

## Décision

Le mode de l'ADR 0043 couvre les lots 1 à 3 de la maquette, avec les mêmes
arrêts obligatoires, plus un : un écran que la maquette ne montre pas. Les lots 2
et 3 viennent après la bascule : les trois portes reviennent donc à Charly à la fin
du lot 3, et non à la bascule comme le disait l'ADR 0043.

Toutes les cinq PR fusionnées, l'agent s'arrête, et Charly explique l'une d'elles
avec ses mots. Si ça coince, sa famille de code repasse en mode Ensemble.

## Options écartées

- **Charly relit chaque PR avant sa fusion** : c'est le mode normal, qui revient
  après. Trop lent pour des lots dont les écrans sont déjà validés.
- **Aucune pause** : le plus rapide, mais l'écart entre le code et ce que Charly en
  comprend grandirait sans que rien ne le montre.

## Conséquences

- L'accord se lit dans le dépôt, et plus seulement dans la mémoire de l'agent.
- L'agent attend Charly toutes les cinq PR : le rythme baisse, c'est voulu.
