# 0040 — Les lots de la maquette V2 et les tranches

- **Statut** : Accepté, amendé par [0065](0065-la-v1-est-arretee-sans-bascule.md) (pas de bascule)
- **Date** : 2026-12-20

## Contexte

La maquette V2 du 20 décembre 2026 (`docs/maquette/`) découpe le travail en
trois lots : Core, League life, Stream & season. L'ADR 0011 et les cas d'usage
le découpent en tranches : la T2 se termine par la bascule depuis la v1, la T3
suit. Le lot 1 mélange la fin de la T2 (aperçu, récap, inscriptions, carte) avec
une refonte visuelle et des pages neuves ; les lots 2 et 3 relèvent de la T3.
Sans règle, on ne sait plus ce qui conditionne la bascule.

## Décision

Le lot 1 est la fin de la T2 plus la nouvelle charte ; les lots 2 et 3 sont la
T3, dans cet ordre. Les critères de bascule ne changent pas : la bascule a lieu
dès que les cas d'usage T2 marchent, sans attendre la fin de la refonte.

## Options écartées

- **Basculer après tout le lot 1** : le site v2 arriverait plus beau, mais la
  bascule attendrait des pages qui ne la conditionnent pas.
- **Remplacer les tranches par les lots** : il faudrait réécrire les cas
  d'usage et l'ADR 0011 pour un simple changement de rangement.

## Conséquences

- Les issues gardent un seul repère de priorité : le milestone de leur lot.
- Les cas d'usage restent la référence de ce que fait chaque tranche ; une page
  de la maquette sans cas d'usage n'entre dans un lot qu'après en avoir reçu un.
- Une partie de la refonte peut arriver après la bascule : on accepte que le
  site bascule avec des pages encore au style de la v1.
