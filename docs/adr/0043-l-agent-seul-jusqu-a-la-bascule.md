# 0043 — L'agent seul jusqu'à la bascule, et le modèle selon le mode

- **Statut** : Accepté, amendé par [0051](0051-autonomie-sur-les-lots-de-la-maquette.md) (les lots de la maquette, une pause toutes les cinq PR), puis par [0066](0066-autonomie-par-milestone.md) (l'autonomie par milestone)
- **Date** : 2026-12-22

## Contexte

L'[ADR 0010](0010-travailler-avec-un-agent.md) donne toujours les trois portes
(le ticket, le plan, la fusion) à Charly. Pour amener la v2 à la bascule, Charly
a décidé le 2026-11-22 de les confier à l'agent pour un temps, puis le
2026-12-21 de choisir le modèle et l'effort de l'agent selon le mode du ticket.
Les deux décisions n'étaient écrites que dans des lignes datées de
[`docs/contributing.md`](../contributing.md). Or la première change la décision
de l'ADR 0010, et un ADR accepté ne se retouche pas : il s'amende par un
nouvel ADR.

## Décision

Jusqu'à la bascule, l'agent prend les trois portes, dans les limites de
[« Jusqu'à la bascule »](../contributing.md#lautonomie-milestone-par-milestone) :
tous les tickets en mode Délégué, une fusion seulement quand tout est vert, et
un arrêt obligatoire pour une dépendance, les données réelles, la production ou
un service hébergé. Après la bascule, les portes reviennent à Charly.

Le modèle et l'effort de l'agent se choisissent selon le mode du ticket, comme
le décrit [« Quel modèle, quel effort »](../contributing.md#deux-modes).
Charly les règle, jamais l'agent.

## Options écartées

- **Garder des lignes datées dans `contributing.md`** : c'était le premier
  choix. Mais la décision de l'ADR 0010 changeait sans que l'ADR le dise.
- **Réécrire l'ADR 0010** : contraire à la règle des ADR, et l'exception est
  temporaire.

## Conséquences

- L'ADR 0010 dit maintenant qu'il est amendé, et vers quoi.
- Le détail reste dans `contributing.md` : l'ADR ne le recopie pas.
- À la bascule, un nouvel ADR lève l'exception.
