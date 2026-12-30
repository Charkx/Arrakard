# 0044 — Le récap d'une publication est une projection publique

- **Statut** : Accepté, complété par [0047](0047-la-finale-se-marque-a-la-saisie.md) et [0048](0048-la-publication-designe-le-mvp.md), amendé par [0070](0070-le-recap-nomme-les-nouveaux.md) et [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md) (point 3 : ni la page de l'événement ni l'accueil ne disent plus combien changent de palier ; point 4 : le récap n'a plus sa page) ; précise [0012](0012-publier-les-resultats.md)
- **Date** : 2026-12-23

## Contexte

L'[ADR 0012](0012-publier-les-resultats.md) veut un récap après chaque
publication : la différence entre l'état avant et l'état après, recalculée à
chaque correction. Il ne disait ni où le ranger, ni ce que « avant » compte
quand plusieurs publications se suivent, ni ce qu'on montre d'un joueur dont la
note baisse. L'annonce Discord (S3) a besoin d'une adresse qui ne change pas,
et la maquette ne montre le récap que sur l'accueil.

## Décision

1. **Le récap est rangé comme les autres projections** (`publication_recaps`,
   `recap_risers`), écrit par le seul recalcul, et lu par des vues publiques.
2. **C'est l'aperçu de ses matchs, comme si elle n'était pas encore faite** :
   `projectRecaps` appelle `previewPublication`. « Avant » compte les matchs des
   publications précédentes, avec leurs corrections, et les matchs sans
   publication. Une publication suivante ne change donc pas un récap ; une
   correction, si.
3. **Il ne nomme que ceux qui montent.** Les descentes de palier entrent dans le
   compte « N joueurs changent de palier », sans nom, ni à l'écran ni dans les
   tables publiques du récap. Un joueur qui reçoit sa première note de la saison
   est un nouveau : ni hausse, ni changement de palier.
4. **Il a sa page, `/recap/:id`**, une adresse par publication. Elle reprend le
   bloc « Dernière édition » de la maquette.

## Options écartées

- **Une Edge Function publique**, comme pour l'aperçu
  ([ADR 0042](0042-l-apercu-se-lit-par-une-edge-function.md)) : l'aperçu change
  à chaque brouillon et n'a qu'un lecteur. Le récap a beaucoup de lecteurs et ne
  change qu'avec une commande : le recalcul l'écrit une fois.
- **Le récap dans la page de l'édition** : une ligue publiée en cinq fois y
  empilerait cinq récaps, et un lien devrait dire lequel.
- **Nommer aussi ceux qui baissent** : le lien part sur Discord, et afficherait
  à tous qui a perdu un palier. Chacun voit sa baisse sur son profil.

## Conséquences

- L'aperçu et le récap ne peuvent pas diverger : c'est la même fonction. Elle
  n'appelle plus `project`, comme le disait l'ADR 0042, mais le calcul des notes
  de saison dont `project` se sert aussi (`projectSeasonRatings`).
- Le recalcul fait un aperçu par publication. `previewPublication` ne lit plus
  que les matchs de la saison et des joueurs concernés, pour que cela reste
  rapide avec une centaine de publications.
- La note d'un joueur reste publique sur son profil : le récap ne cache pas une
  baisse, il évite de l'annoncer.
- Aucune commande ne marque encore un match comme finale (#144), ni ne désigne
  le MVP de soirée (cas d'usage A8) : une édition saisie dans la v2 n'a ni
  vainqueur ni MVP dans son récap tant que ce n'est pas fait.
- Corriger un match publié (#48) devra garder son identifiant : sinon il
  sortirait de sa publication, et compterait dans « avant » pour tous les récaps.
- Une publication faite avant cette migration n'a son récap qu'après la
  prochaine commande, ou un nouveau chargement.
- Les badges, prévus par l'ADR 0012, y entreront quand la v2 les calculera.
