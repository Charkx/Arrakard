# Spécification de l'import Excel

L'import d'une édition (cas d'usage A1) se fait en trois étapes. Seule la
première touche au fichier.

1. **Extraction** (côté web) : la bibliothèque Excel transforme la feuille en
   lignes d'objets (`SheetRow`). Le domaine ne dépend d'aucune bibliothèque.
2. **Lecture** (`parseStatsSheet`, domaine) : validation et structuration en
   matchs, lignes de rôle et performances brutes.
3. **Résolution** (domaine) : chaque nom brut est rattaché à un joueur
   ([ADR 0004](../adr/0004-identite-joueur-par-id.md)), les équipes inconnues
   et les transferts sont détectés, puis l'admin tranche.

## Décisions de l'admin (`planImport`)

Après l'analyse (`analyzeImport`), l'admin doit trancher, sans quoi le plan
est refusé avec la liste des décisions manquantes :

| Cas                               | Décisions possibles                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pseudo inconnu ou homonyme ambigu | Nouveau joueur, ou joueur existant (la graphie devient un alias)                                                                                                         |
| Pseudo reconnu automatiquement    | Rien à faire, mais une décision peut corriger le rattachement                                                                                                            |
| Équipe inconnue (ligue, tournoi)  | Créer, ignorer ou relier à une équipe connue ou créée par le même import, que ses matchs nomment alors. Un nouveau joueur n'est rattaché qu'à une équipe connue ou créée |
| Transfert détecté                 | Appliquer ou ignorer                                                                                                                                                     |

Toute équipe inconnue est proposée, même écrite dans un seul match. **La casse ne
distingue pas deux équipes** : « blb » désigne BLB si BLB est connue ; « ION » et
« Ion », inconnues, ne se décident qu'une fois, sous la graphie la plus fréquente du
fichier. Les matchs et les joueurs portent ce tag. Un import ne crée donc jamais deux
équipes qui ne diffèrent que par la casse. « Ion » désigne ION même archivée : comme elle ne
recrute plus, un import qui lui amènerait un joueur est refusé.

Relier à une équipe du fichier n'est possible que si elle est créée. Si l'admin change
d'avis sur elle, l'équipe reliée est de nouveau à décider.

**L'équipe principale d'un joueur** est celle de la plupart de ses matchs, une fois les
équipes reliées : les nouveaux joueurs la rejoignent, les transferts se comparent à elle, et
elle départage deux homonymes. Relier une équipe peut donc changer les pseudos à décider. Si
elle est ignorée, le joueur ne change pas d'équipe.

**Le préfixe d'un pseudo** (« ION Nova ») est retiré si c'est une équipe connue ou, hors In
House, écrite dans le fichier. L'équipe de la ligne est aussi reconnue dans une autre casse,
sauf si le pseudo entier est déjà celui d'un joueur (« Ark Angel »).

En In House, les équipes sont éphémères (régions de Runeterra) : il n'y a ni
équipe inconnue ni transfert.

## Format de la feuille `LIGUE1_STATS`

- La première ligne (totaux) est ignorée ; la deuxième contient les en-têtes.
- Chaque ligne décrit **un rôle d'un match** : l'équipe A à gauche, l'équipe B
  à droite, avec les mêmes colonnes suffixées `.1` (ou `_1`, selon la version
  de la bibliothèque).
- Colonnes obligatoires (côté A) : `MATCH`, `GAGNANT`, `DURÉE`, `EQUIPE`,
  `POSTE`, `NOM DU JOUEUR`, `CHAMPION`, `K`, `D`, `A`, `GOLD`.

## Règles de lecture

| Règle              | Détail                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lignes ignorées    | Sans numéro de match, ou sans nom de joueur côté A (totaux Excel)                                                                                                              |
| Regroupement       | Par numéro de match ; matchs triés par numéro, rôles dans l'ordre TOP, JGL, MID, ADC, SUP                                                                                      |
| Postes             | Synonymes acceptés : `JUNGLE` → JGL, `MIDDLE` → MID, `BOT` → ADC, `SUPP`/`SUPPORT` → SUP. Un poste inconnu ignore la ligne avec un avertissement                               |
| Résultat           | `WIN` (casse et espaces ignorés) est une victoire, tout le reste une défaite                                                                                                   |
| Nombres            | Arrondis à l'entier ; une cellule vide ou illisible vaut 0                                                                                                                     |
| Durée              | `minutes.secondes` : 33.11 → 33:11 ; 33.5 → 33:50                                                                                                                              |
| Garde-fous         | Équipe ≤ 16 caractères, nom ≤ 80, champion ≤ 32                                                                                                                                |
| Champion           | Un champion du jeu, écrit de façon courante (« ksante », « Maître Yi ») ; enregistré sous son nom officiel ([ADR 0071](../adr/0071-la-liste-des-champions-dans-le-domaine.md)) |
| Avertissements     | Match qui n'a pas exactement 5 lignes, poste inconnu, champion inconnu (« Garenn »), avec sa ligne, son match, son poste et son équipe ; un seul refuse l'import, dès la revue |
| Erreurs bloquantes | Feuille vide, colonnes manquantes, aucune colonne d'équipe B, aucun match exploitable                                                                                          |

KDA et GPM ne sont **pas** lus dans le fichier : ils se recalculent à partir des
kills, morts, assists, de l'or et de la durée.

## Écarts avec la v1

- **Durées** : la v1 transformait les secondes de 01 à 09 en dizaines (33:05 →
  33:50), ce qui faussait le GPM et le « match le plus rapide ». C'est corrigé.
- **Tags d'équipe** : le préfixe d'un nom n'est retiré que s'il désigne une
  équipe connue ou du fichier (anomalie A7 de la [spec de note](rating-spec.md)).
