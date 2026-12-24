# Évolutions de la note : propositions chiffrées

> **Statut : proposition** (#82). Rien n'est décidé ici, sauf E1 et E2
> ([ADR 0007](../adr/0007-evolution-de-la-note.md)). Les admins répondent dans le
> [questionnaire](../questionnaires/note-v2.md) ; chaque évolution retenue aura son ADR.

## Ce que le chiffrage apprend

- **Le multiplicateur ne sépare pas les divisions.** Le KDA et le winrate pondérés sont des
  moyennes : si tous les matchs d'un joueur ont le même poids, ce poids s'annule. Il ne joue
  que pour un joueur qui mélange plusieurs types d'édition.
- **Sortir les In House (E2) bouge peu de notes, mais beaucoup** : jusqu'à −11, et un joueur
  vu seulement en In House n'a plus de note.
- **Le plancher de 60 cache plus de la moitié de la démonstration** : 12 joueurs sur 23.

## Dans quel ordre

Une évolution = une PR, une note de patch, un avant/après publié. Les effets se mesurent par
rapport à la note v1, un changement à la fois, sur les 23 joueurs notés de la Saison 3 de la
démonstration.

| Rang | Évolution                                     | Question | Notes changées    | Écart     | Paliers changés |
| ---- | --------------------------------------------- | -------- | ----------------- | --------- | --------------- |
| 1    | **E1** — poids déduit du type (1,6 / 1,3 / 1) | 2        | 0                 | —         | 0               |
|      | LAN ×1,6 au lieu de ×1 (cas simulé)           | 3        | 5                 | −4 à +2   | 1               |
|      | LAN hors note au lieu de ×1 (cas simulé)      | 3        | 3, et 3 sans note | −11 à +7  | 3               |
| 2    | **E2** — In House hors note                   | décidée  | 3, et 3 sans note | −11 à +7  | 3               |
| 3    | Plancher retiré, ou abaissé à 40              | 6, 7     | 12                | −16 à −2  | 0               |
|      | Variante : étaler 60–99 sur 0–99              | 7        | 23                | −60 à −12 | 9               |
| 4    | Div 2 : −5 points, au prorata des matchs      | 1        | 5                 | −5 à −3   | 1               |
| 5    | MVP de soirée : +2 par titre, 8 au plus       | 4        | 1                 | +2        | 0               |
| 6    | Forme sur 5 matchs : de −2 à +2               | 5        | 10                | +2        | 3               |
|      | Variante : de −5 à +5                         | 5        | 11                | −1 à +5   | 5               |

**Pourquoi cet ordre.** E1 et E2 sont décidées et fixent ce qui compte. Le plancher vient
avant les bonus : sinon, un malus en Div 2 ou une mauvaise forme ne se voit pas chez un joueur
déjà à 60. Le MVP et la forme ajoutent des critères : ils passent en dernier, s'ils sont
retenus.

## Comment c'est calculé

- Le moteur v1 (`explainRating`) sur `tools/migrate-v1/demo-backup`, avec les règles de
  `rules.ts` pour E1 et E2. Les autres propositions partent de la note avant plancher
  (`ratingBeforeFloor`), arrondie puis bornée de 60 à 99, sauf mention contraire.
- **LAN** : la démonstration n'a aucun match de LAN. Sa soirée In House de 3 matchs est
  traitée comme une LAN. C'est donc un ordre de grandeur.
- **Forme** : (victoires − défaites) sur les 5 derniers matchs, divisé par leur nombre, fois
  2 ou 5.
- Le script de calcul n'est pas dans le dépôt : le simulateur (#97) fera ce travail.

## Limites

- La démonstration est petite et inventée : 15 matchs dans la saison, personne n'a 15 parties.
  Elle montre le sens d'un effet, pas son ampleur chez les vrais joueurs. Avant de publier une
  évolution, l'avant/après se recalcule sur les vraies données.
- La « régularité » de la maquette (écart entre les meilleures et les pires parties) n'est pas
  chiffrée : il faut d'abord la définir.
- La saturation de l'impact (anomalie A3) n'est pas dans le questionnaire.
