# 0078 — Une carte porte trois badges, choisis ou les plus rares

- **Statut** : Accepté ; complété le 2026-12-30 (la page et la frise d'une saison passée) et le 2026-12-31 (la frise ne montre plus de carte, la fenêtre remplace le panneau)
- **Date** : 2026-12-30
- **Complète** : [0055](0055-personnaliser-sa-carte-par-une-commande.md) (le choix des badges, laissé pour plus tard) et [0061](0061-les-badges-sont-une-projection-par-edition.md) (où les badges se montrent)
- **Applique** : [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (les quatre couleurs de rareté deviennent des jetons)

## Contexte

Les 29 badges sont calculés (ADR 0061), mais la carte n'en montre aucun. La v1 en affichait trois,
choisis par le joueur, et la nouvelle maquette les reprend. Il reste à dire lesquels montrer quand il
n'a rien choisi, sur une carte d'une saison passée, ou quand un badge choisi disparaît après la
correction d'un match.

## Décision

**Une carte porte trois badges au plus, du plus rare au plus commun.** Une seule règle du domaine,
`shownBadges`, les donne au profil, aux petites cartes et à l'album :

- **Le joueur a choisi** : ses choix, pris parmi tous ses badges, toutes saisons confondues.
- **Il n'a rien choisi** : ses plus rares de la saison de la carte. À rareté égale, le plus souvent
  gagné passe devant.
- **Une carte d'une saison passée** ignore le choix, qui est d'aujourd'hui : elle garde les badges de
  sa saison.
- **Un badge choisi qu'il n'a plus** se cache, et revient s'il le regagne ; il est effacé dès que le
  joueur enregistre un nouveau choix de badges. S'il n'en reste aucun, la
  carte reprend ses plus rares. Les identifiants repris de la v1 (`ih_…`) suivent la même règle.
- **La frise** montre les badges d'aujourd'hui à chaque étape, comme le titre et le fond.

> **Complété le 2026-12-30** (#290) : la page d'un joueur montre aussi ses saisons passées. Sa carte et
> sa frise y portent les badges de cette saison et l'équipe d'alors, sans titre ni fond
> ([ADR 0081](0081-l-histoire-d-un-joueur-a-la-lecture.md)). Dans la saison en cours, la frise garde les
> badges d'aujourd'hui.

> **Complété le 2026-12-31** (#290) : la frise est devenue une courbe, « Sa progression ». Elle ne montre
> plus de carte, donc plus de badges ([ADR 0056](0056-la-frise-est-une-projection-par-publication.md)).

**Le choix passe par `customizeCard`**, avec une liste `badges`. Le serveur refuse un badge que le
joueur n'a pas, un doublon et un quatrième badge. Une liste vide rend à la carte ses plus rares. Il
s'écrit dans la colonne `selected_badges`, qui existait déjà, et devient public avec la carte.

**Aucun palier n'est demandé** pour porter ou choisir ses badges : la maquette en montre dès Bronze.

**Le choix se fait dans le panneau « Personnaliser » de la page**, comme le titre et le fond. La
fenêtre « Personnaliser ma page » de la maquette est laissée au ticket #290.

> **Complété le 2026-12-31** (#290) : cette fenêtre a remplacé le panneau
> ([ADR 0055](0055-personnaliser-sa-carte-par-une-commande.md)).

**Les icônes de Lucide sont copiées** dans `badge-shapes.tsx`, avec leur licence (ISC, et MIT pour
celle qui vient de Feather) dans `public/licences/lucide.txt`.

## Options écartées

- **Le palier Or pour choisir ses badges**, comme en v1 et comme l'annonçait « Comment ça marche » :
  un débutant a justement peu de choses à montrer.
- **Les plus rares de toute sa carrière, sans choix** : la carte raconte une saison, et l'album
  répéterait les mêmes badges d'une saison à l'autre.
- **Calculer les badges affichés dans une vue SQL** : la rareté et l'ordre seraient écrits deux fois.
- **Convertir les choix de la v1** : le joueur refait le sien en trois clics.
- **Ajouter la bibliothèque `lucide-react`** : une dépendance pour 29 dessins qui ne changent pas.

## Conséquences

- Deux vues gagnent une colonne : `player_card_view` les badges choisis, `player_badges_view` la
  saison de l'édition. Le site marche sans elles : pas de badge sur les cartes, pas de choix proposé.
- Un badge gagné hors saison n'apparaît sur une carte que si le joueur le choisit.
- Une page qui montre des petites cartes lit les badges de chaque joueur, une lecture par carte. Une
  seule lecture pour tous dépasserait la limite de 1 000 lignes de l'API.
- Le violet des badges épiques est trop sombre pour un petit texte : le mot « Épique » a sa propre
  teinte, plus claire que la maquette. Un test mesure les contrastes.

> **Complété le 2026-12-30** (#294) : la page Joueurs montre jusqu'à 24 cartes par saison, et une lecture
> par carte y serait trop lente. Les badges de plusieurs joueurs se lisent désormais ensemble, page par
> page (`allRows`), donc sans buter sur la limite de 1 000 lignes.
