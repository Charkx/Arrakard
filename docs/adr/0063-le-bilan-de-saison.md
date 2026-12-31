# 0063 — Le bilan de saison est une projection par joueur

- **Statut** : Accepté, complété le 2026-12-30 ; complète [0058](0058-les-recompenses-de-saison.md) ; précise [0003](0003-faits-et-projections.md) et [0056](0056-la-frise-est-une-projection-par-publication.md)
- **Date** : 2026-12-25

## Contexte

Le joueur connecté voit son bilan en haut de l'album (V12, #129) : « 70 → 83 », ses éditions,
ses parties, ses titres de MVP, sa meilleure édition et son rang. Presque tout se déduit de ce
que la base a déjà, mais trois règles manquaient : d'où part la note, ce que « meilleure
édition » veut dire, et le rang d'un joueur archivé ou qui a peu joué.

## Décision

1. **Une ligne par joueur et par saison où il a une note**, dans la table `season_reviews`,
   écrite par le seul recalcul (`projectSeasonReviews`). La saison en cours en a aussi : c'est
   un aperçu, marqué comme tel. Sans partie qui compte dans la note, il n'y a pas de bilan, et
   le joueur le voit dit.
2. **La note de départ est celle d'après la première étape de sa frise** dans la saison, comme
   « Meilleure progression ». Sans étape, il n'y en a pas : le bilan ne montre que la note.
3. **La meilleure édition est celle qui a le plus fait monter la note**, d'au moins 1 point.
   Son gain est la **somme de ses étapes**. Une ligue publiée en cinq journées garde donc les
   siens, même si une In House est publiée au milieu. La première étape ne donne aucun gain,
   puisqu'elle est le départ : les gains de toutes les éditions vont exactement de la note de
   départ à la note finale. À égalité, la première publiée. Si aucune ne monte, il n'y en a pas.
4. **Le rang est celui des récompenses** (ADR 0058, points 2 et 6) : cinq parties au moins,
   archivés compris. Le premier du bilan est toujours le champion montré plus bas dans la
   page. Sous cinq parties, le bilan le dit au lieu de donner un rang.
5. **Les titres sont ceux de MVP de soirée**, sur toutes les éditions de la saison, même celles
   qui sortiraient de la note.
6. **La note finale, les éditions et les parties restent celles de la carte**, affichée à côté.
   Les copier dans le bilan permettrait aux deux de se contredire.
7. **Un bilan est public**, comme la carte et la frise dont il se déduit, et se lit pour un
   joueur donné. Seul le site choisit de ne montrer que le sien au joueur connecté, trouvé par
   `my_card`, qui ne change pas ([ADR 0053](0053-un-joueur-lit-sa-carte-par-une-fonction.md)).
8. **Un visiteur est invité à se connecter**, à la place du bilan, et revient ensuite sur
   l'album. Sans session enregistrée, le site le sait sans charger la bibliothèque de connexion :
   elle ne se charge qu'au clic. Un compte sans carte liée, ou dont la carte ne se lit pas, ne
   voit rien.

## Options écartées

- **Une vue SQL** sur la frise et les notes : pas de recalcul à attendre, mais le départage du
  classement et le minimum de parties seraient écrits une seconde fois, hors du domaine.
- **Calculer dans le navigateur** : le ticket demande un calcul côté serveur, et un lien public
  devrait le refaire.
- **La note après l'édition moins la note avant** : une autre soirée publiée au milieu d'une
  ligue lui ajouterait ou lui retirerait des points.
- **Le rang du classement affiché**, sans les archivés : le deuxième se lirait premier, à côté
  d'un champion archivé.

## Conséquences

- La migration part **avant** les fonctions, et **toutes** les fonctions qui recalculent se
  redéploient : une ancienne laisserait les bilans d'avant sans les mettre à jour.
- La table reste vide jusqu'à la première commande qui recalcule. D'ici là, ou si la lecture
  échoue, le bloc garde la carte, la note, les éditions et les parties, et dit que le reste
  n'est pas disponible.
- Une correction, un MVP changé ou une fusion de profils peut changer un bilan d'une saison
  close, comme ses récompenses. Un profil absorbé n'a plus de bilan : ses matchs sont à l'autre.
- Le rang peut différer du classement affiché quand un archivé est devant.
- Un joueur archivé a un bilan en base, mais ne le voit pas : `my_card` ne rend pas sa carte.
- Le partage (lien public, aperçu Discord) viendra à part. Il lira la même ligne.

> **Précision (2026-12-25, #219).** Un compte **sans carte liée** lit maintenant, à la place du bilan,
> qu'un admin peut lier sa carte : invité à se connecter juste avant, il ne voyait plus rien. Un
> compte dont la carte ne se lit pas ne voit toujours rien : on ne sait pas s'il en a une.

> **Complété le 2026-12-30 (#293).** Dans une saison **close**, le classement affiché garde maintenant
> les archivés : le rang du bilan (point 4) y est toujours celui du tableau. L'écart décrit dans les
> conséquences ne reste possible que dans la saison **en cours**, dont le classement les cache.
