# 0070 — Le récap nomme les nouveaux

- **Statut** : Accepté ; amende [0044](0044-le-recap-est-une-projection-publique.md) (point 3) ; amendé par [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md)
  (point 3 : ni la page de l'événement ni l'accueil ne disent plus combien changent de palier ; point 4 : la page en
  montre quatre et déplie les autres)
- **Date** : 2026-12-26

## Contexte

L'[ADR 0044](0044-le-recap-est-une-projection-publique.md) ne nomme que ceux qui montent. Les
nouveaux, qui reçoivent leur première note de la saison, n'y sont qu'un nombre : « 3 joueurs
reçoivent leur première note de la saison ». Ce sont souvent des membres récents, qui cherchent
leur nom (#253). La première soirée d'une saison peut en compter plus de vingt d'un coup.

## Décision

1. **Le récap nomme chaque nouveau**, avec sa première note, son palier et un lien vers sa fiche,
   de la meilleure note à la plus basse. Un nouveau n'est toujours ni une hausse, ni un changement
   de palier.
2. **Ils ont leur table, `recap_newcomers`**, écrite par le seul recalcul et lue par
   `recap_newcomers_view`. Elle n'a ni note d'avant, ni écart.
3. **Ceux qui baissent restent sans nom**, à l'écran comme dans les tables du récap.
4. **L'accueil montre les cinq premiers et déplie les autres.** La page du récap les montre tous.
5. **Sans leurs noms, leur nombre reste affiché** : `newcomer_count` est gardé. Le site marche donc
   avant la migration, et avant le recalcul qui la suit.

## Options écartées

- **Lire les nouveaux dans `player_timeline`**, publique, où ils n'ont pas de note d'avant : pas de
  table de plus, mais le site choisirait lui-même qui est nouveau, et l'aperçu et le récap
  pourraient diverger.
- **Les ajouter à `recap_risers`** avec une note d'avant vide : un nouveau n'est pas une hausse, et
  la contrainte « la note monte » ne tiendrait plus.
- **Sur l'accueil, un lien vers le récap au lieu du reste de la liste** : il faudrait changer de
  page pour trouver son nom.

## Conséquences

- Une correction met la liste à jour, comme le reste du récap.
- Les récaps déjà publiés gagnent leurs noms d'un coup, à la première commande qui recalcule :
  elle réécrit tous les récaps. D'ici là, ils gardent le nombre.
- Par élimination, on sait maintenant qu'un joueur de la soirée absent des deux listes a une note
  égale ou plus basse. Cela n'apprend rien de neuf : la frise de son profil, publique
  ([ADR 0056](0056-la-frise-est-une-projection-par-publication.md)), donne déjà sa note avant et
  après. Le récap évite d'annoncer une baisse, il ne la cache pas (ADR 0044).
- La migration part **avant** les fonctions : sans sa table, tout recalcul échouerait, donc toute
  commande qui en lance un.
- L'annonce Discord ne change pas.
