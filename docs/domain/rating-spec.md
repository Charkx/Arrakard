# Spécification de la note (v1)

> **Statut : référence.** Ce document décrit _exactement_ la formule
> de la v1, `arrakis-cards` (`src/lib/rating.ts`), y compris ses
> défauts. Elle sert de **golden master** : le moteur v2 doit la reproduire
> à l'identique, et toute évolution passera par un ADR dédié (voir
> [Q1](../open-questions.md)).
>
> Le README de la v1 décrit une formule plus ancienne (bonus MVP ×3, décroissance
> à 85 %), qui n'est plus utilisée. Ce document fait foi.

Chaque exemple chiffré de ce document deviendra un test.

> **Et après la v1.** Cette formule s'appelle `v1` dans le code. Une note de patch peut en
> mettre une autre en vigueur ([ADR 0060](../adr/0060-une-formule-par-note-de-patch.md)) ;
> aucune n'est publiée au 2026-12-25.

## Entrées

- Les **performances** d'un joueur dans les éditions de la **saison active**.
- Le **prestige** de l'édition de chaque match.

Les éditions hors de la saison active ne comptent pas dans la note live. Elles
servent à l'historique.

## Constantes

| Constante                                  | Valeur                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| Parties pour fiabilité complète            | 15                                                           |
| Plafond du KDA utilisé dans les sous-notes | 8,0                                                          |
| Multiplicateur de prestige                 | normal 1,0 · premium 1,3 · championship 1,6 (1,0 si inconnu) |
| Pondération de la note                     | impact 0,35 · consistance 0,35 · clutch 0,30                 |
| Bornes                                     | sous-notes [0, 99] · note [60, 99]                           |

Médianes de rôle :

| Rôle | KDA médian | Winrate médian |
| ---- | ---------- | -------------- |
| TOP  | 2,5        | 50 %           |
| JGL  | 3,0        | 50 %           |
| MID  | 3,0        | 50 %           |
| ADC  | 3,0        | 50 %           |
| SUP  | 4,0        | 50 %           |

## Algorithme

Notations : `n` = nombre de performances, `w(p)` = multiplicateur de prestige
de la performance `p`. `round` = arrondi à l'entier le plus proche, `.5` vers
le haut (`Math.round`).

**0. Aucune performance.** Impact, consistance, clutch et note valent 60 ;
palier Bronze ; forme `stable` ; toutes les stats brutes valent 0. Fin.

**1. Stats affichées (non pondérées).**

```
winrate affiché = round(victoires / n × 100)
KDA affiché     = round((K + A) / max(D, 1) × 100) / 100      # totaux bruts
```

**2. Stats pondérées par le prestige** (servent uniquement aux sous-notes).

```
W     = Σ w(p)
WR_w  = Σ w(p) pour les victoires / W
KDA_w = min( (Σ w·K + Σ w·A) / max(Σ w·D, 1), 8.0 )
```

**3. Rôle dominant.** Rôle le plus fréquent parmi les performances. En cas
d'égalité, celui rencontré en premier.

**4. Fiabilité** : régression vers la médiane du rôle dominant.

```
f        = min(n / 15, 1)
KDA_f    = KDA_w × f + KDAmédian × (1 − f)
WR_f     = WR_w  × f + WRmédian  × (1 − f)
```

**5. Scores intermédiaires (non arrondis).**

```
scoreKDA = KDA_f / KDAmédian × 60
scoreWR  = 60 + (WR_f − WRmédian) × 78
```

**6. Sous-notes.**

```
impact      = clamp(round(scoreKDA), 0, 99)
consistance = clamp(round(scoreWR), 0, 99)
clutch      = clamp(round(scoreKDA × 0,5 + scoreWR × 0,5), 0, 99)
```

⚠️ Le clutch utilise les scores **non arrondis**, la note utilise les
sous-notes **arrondies**.

**7. Note.**

```
note = clamp(round(impact × 0,35 + consistance × 0,35 + clutch × 0,30), 60, 99)
```

**8. Palier.** Élite ≥ 90 · Or ≥ 80 · Argent ≥ 70 · Bronze sinon.

**9. Forme récente.** Sur les 3 dernières performances : 2 ou 3 victoires →
`up`, 0 → `down`, sinon `stable`.

## Exemples réels (Saison 3)

Statistiques réelles, joueurs anonymisés (le dépôt est public, voir
[ADR 0006](../adr/0006-tdd-et-golden-master.md)).

Toutes les éditions de cette saison ont le prestige `championship` (×1,6). Comme le
poids est le même pour chaque match, les stats pondérées sont égales aux stats
brutes.

### Exemple A : peu de parties, la fiabilité joue (joueur A)

5 parties en JGL, 4 victoires, 19 / 8 / 44.

| Étape       | Calcul                                  | Résultat    |
| ----------- | --------------------------------------- | ----------- |
| KDA_w       | (19 + 44) / 8 = 7,875 (sous le plafond) | 7,875       |
| f           | 5 / 15                                  | 0,3333      |
| KDA_f       | 7,875 × ⅓ + 3,0 × ⅔                     | 4,625       |
| WR_f        | 0,8 × ⅓ + 0,5 × ⅔                       | 0,6         |
| scoreKDA    | 4,625 / 3,0 × 60                        | 92,5        |
| scoreWR     | 60 + 0,1 × 78                           | 67,8        |
| impact      | round(92,5)                             | **93**      |
| consistance | round(67,8)                             | **68**      |
| clutch      | round(46,25 + 33,9) = round(80,15)      | **80**      |
| note        | round(32,55 + 23,8 + 24) = round(80,35) | **80 — Or** |

Sans la fiabilité, un KDA de 7,9 sur 5 parties donnerait une note Élite.

### Exemple B : régime établi, plafond de l'impact (joueur B)

24 parties en JGL, 19 victoires, 165 / 74 / 219.

| Étape       | Calcul                                    | Résultat       |
| ----------- | ----------------------------------------- | -------------- |
| KDA_w       | 384 / 74                                  | 5,189          |
| f           | min(24 / 15, 1)                           | 1              |
| scoreKDA    | 5,189 / 3,0 × 60                          | 103,78         |
| scoreWR     | 60 + (0,7917 − 0,5) × 78                  | 82,75          |
| impact      | round(103,78) → plafond                   | **99**         |
| consistance | round(82,75)                              | **83**         |
| clutch      | round(51,89 + 41,375) = round(93,27)      | **93**         |
| note        | round(34,65 + 29,05 + 27,9) = round(91,6) | **92 — Élite** |

### Autres valeurs de référence (même saison)

| Joueur   | Rôle · parties | V   | K/D/A      | Impact | Cons. | Clutch | Note              |
| -------- | -------------- | --- | ---------- | ------ | ----- | ------ | ----------------- |
| Joueur C | TOP · 25       | 18  | 115/61/173 | 99     | 77    | 95     | 90                |
| Joueur D | SUP · 20       | 11  | 29/54/305  | 93     | 64    | 78     | 78                |
| Joueur E | JGL · 5        | 4   | 23/22/56   | 64     | 68    | 66     | 66                |
| Joueur F | JGL · 3        | 1   | 17/29/24   | 54     | 57    | 56     | **60** (plancher) |

## Explication de note

`explainRating` fait le calcul ci-dessus et en garde chaque étape
(`RatingBreakdown`, voir le [glossaire](glossary.md)). `computeRating` en est le
résultat : il n'existe qu'un seul calcul.

| Ce que dit l'explication                 | Étape | Champ                                                                                                |
| ---------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------- |
| Le rôle dominant et sa médiane           | 3     | `steps.dominantRole`, `steps.roleBaseline`                                                           |
| Ce que le prestige a changé              | 1 → 2 | `unweighted` → `weighted` (KDA et winrate)                                                           |
| Un KDA ramené au plafond de 8            | 2     | `steps.kda.weighted` (avant le plafond), `capped`, `afterCap`                                        |
| La fiabilité et son effet                | 4     | `steps.reliability`, puis `kda.afterCap` → `kda.reliable` et `winrate.weighted` → `winrate.reliable` |
| Une sous-note bornée à 99                | 5 → 6 | `steps.scores` (KDA, winrate, clutch) comparé aux sous-notes                                         |
| Les points apportés par chaque sous-note | 7     | `steps.contributions`                                                                                |
| Une note remontée au plancher de 60      | 7     | `steps.ratingBeforeFloor`                                                                            |

L'explication de la note de saison est écrite dans la base avec la note
(`player_season_ratings.breakdown`) ; le profil la met en phrases.

Un joueur sans partie n'a aucune étape (`steps` vaut `null`) : sa note est 60
par convention.

### Palier suivant

`nextTierOf` lit l'explication et donne ce que la fiche montre (`NextTier`). Rien n'est
enregistré : le résultat se calcule à l'affichage. Il vaut `null` pour un joueur Élite.

- **Points manquants** (`pointsMissing`) : comptés depuis la note calculée, **avant** le
  plancher de 60 (`steps.ratingBeforeFloor`).
- **Progression** (`progress`) : la part du chemin faite dans le palier, de 0 à 1 exclu.
  Le Bronze part de 60 : sous le plancher, elle vaut 0.
- **Note retenue** (`flooredFrom`) : la note calculée si elle est sous 60, sinon `null`.
  La fiche dit alors pourquoi la note affichée ne bouge pas.

| Note calculée | Note affichée | Palier suivant | Points manquants | Progression | Note retenue |
| ------------- | ------------- | -------------- | ---------------- | ----------- | ------------ |
| 52            | 60            | Argent         | 18               | 0           | 52           |
| 59            | 60            | Argent         | 11               | 0           | 59           |
| 60            | 60            | Argent         | 10               | 0           | —            |
| 69            | 69            | Argent         | 1                | 0,9         | —            |
| 70            | 70            | Or             | 10               | 0           | —            |
| 90 et plus    | la même       | aucun          | —                | —           | —            |
| aucune partie | 60            | Argent         | 10               | 0           | —            |

## Classement

Tri par note décroissante, puis départage dans cet ordre :

1. winrate affiché (décroissant)
2. KDA affiché (décroissant)
3. nombre de parties (décroissant)
4. pseudo (ordre alphabétique)

Seuls figurent les joueurs non archivés ayant au moins **5 parties** dans la
saison. Filtres possibles : rôle, division de l'équipe.

La page Joueurs reprend cet ordre dans chaque saison, sans le minimum de 5 parties ;
les joueurs archivés en restent exclus.

**Différences assumées en v2** (le classement n'entre pas dans le golden
master) :

- Comparaison des pseudos à la française (`Intl.Collator('fr')`, accents et
  casse ignorés). En v1, elle dépendait de la langue du navigateur.
- Rang précédent : position selon la note **de la saison avant sa dernière
  édition**, pour le seul tri par note. En v1, il reposait sur la note de
  carrière toutes périodes confondues. Un joueur sans note précédente est
  « nouveau ».

## Classement de soirée (système distinct)

Points d'un joueur sur une édition, selon le barème de l'édition :

```
points = victoires × win + défaites × loss
       + kills × kill + assists × assist + morts × death
       + MVP de match × mvpMatch + (MVP de soirée ? mvpSoiree : 0)
```

Barème officiel par défaut : win **+5**, loss **−3**, kill **+3**, assist **+2**,
death **−3**, mvpSoiree **+10**, mvpMatch **0**.

Départage : points, puis kills (décroissants). Les joueurs encore à égalité ont
le même rang (1, 2, 2, 4) et se suivent par pseudo (alphabétique). Ce rang
partagé est un écart voulu avec la v1, qui donnait des rangs qui se suivent.

## Anomalies connues de la v1

Le golden master les reproduit. Les corriger est une décision produit
([questions ouvertes](../open-questions.md)).

| #   | Anomalie                                                                           | Effet observé                                                                                            |
| --- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A1  | Le prestige est saisi à la main pour chaque édition                                | La Div 2 était `premium` en S1–S2 et `championship` en S3 : une même performance vaut plus selon l'année |
| A2  | Le plancher à 60 écrase le bas du classement                                       | Le joueur F (sous-notes ~55,6) et un joueur à ~50 affichent tous deux 60                                 |
| A3  | L'impact sature vite (KDA fiabilisé ≥ ~1,64 × médiane → 99)                        | Les 3 premiers de la saison ont tous 99 d'impact : la sous-note ne les départage plus                    |
| A4  | Arrondis mélangés (clutch non arrondi, note arrondie)                              | Écarts de ±1 selon l'implémentation : à reproduire exactement                                            |
| A5  | Forme récente prise dans l'ordre de stockage des matchs, pas l'ordre chronologique | Peut être fausse si les éditions ne sont pas stockées par date                                           |
| A6  | Égalité de rôle dominant tranchée par ordre de rencontre                           | Résultat dépendant de l'ordre des données                                                                |
| A7  | Identité par pseudo normalisé                                                      | Un joueur sans tag dont le pseudo commence par 2 à 4 majuscules (« KGB Fan ») est mal découpé            |
