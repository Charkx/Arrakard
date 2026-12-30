# 0084 — La recherche rapide filtre dans le navigateur

- **Statut** : Accepté ; amende [0076](0076-le-blason-le-nom-et-les-violets.md) (le nom du site sous 360 px)
- **Date** : 2026-12-30

## Contexte

La recherche rapide (V9, #294) s'ouvre depuis toutes les pages et trouve un joueur, une équipe ou
une édition, sans tenir compte des accents ni des majuscules. La communauté compte 260 joueurs,
quelques dizaines d'équipes et d'éditions, et peu de saisons.

L'API ne rend jamais plus de 1 000 lignes par lecture. 260 joueurs sur quatre saisons dépassent
cette limite, sans erreur : des joueurs manqueraient en silence.

## Décision

À l'ouverture de la fenêtre, et pas avant, le site lit tous les noms ; chaque lettre tapée les
filtre ensuite dans le navigateur, avec la règle du domaine (`matchesSearch`).

- Les joueurs se lisent **une saison à la fois**, par `gallery_view`. Le premier résultat, de la
  saison la plus récente à la plus ancienne, donne la dernière saison d'un joueur.
- **Une seule règle de recherche** sur le site : la galerie et les notes de patch la suivent aussi.
  Elle ignore les accents et les majuscules, confond apostrophes, tirets et espaces, et rapproche
  « œ » de « oe » et « æ » de « ae ». Elle est à part de `normalizeAlias`, qui dit à l'import si deux
  graphies sont le même joueur : l'élargir confondrait deux personnes.
- Six résultats au plus par sorte ; la fenêtre dit combien d'autres existent. D'abord l'équipe dont
  le tag est exactement le texte, car c'est ainsi qu'on les nomme ; puis les noms affichés qui
  commencent par le texte ; puis les autres. À égalité, les joueurs et les équipes par ordre
  alphabétique, les éditions de la plus récente à la plus ancienne. Les sortes gardent leur ordre :
  joueurs, équipes, événements.
- Un joueur archivé ou fusionné n'y est pas. Une équipe archivée y est : sa page existe toujours.
- **Sous 360 px de large, l'en-tête ne garde que le blason** : à côté de la loupe et du compte, le nom
  « ARRAKARD » n'y serait plus lisible. C'est une exception à l'ADR 0076, choisie par Charly.

## Options écartées

- **Chercher dans la base à chaque lettre** : une attente à chaque frappe sur téléphone, une
  extension de Postgres pour les accents, et une seconde règle à garder égale à celle du domaine.
- **Une vue SQL « dernière saison de chaque joueur »** : une seule lecture au lieu d'une par
  saison, mais une migration, et l'ordre des saisons écrit une deuxième fois en SQL. À reprendre
  si les saisons se comptent en dizaines.
- **Lire les noms à l'ouverture du site** : tout le monde paierait une lecture que peu utilisent.

## Conséquences

- Aucune migration, et une réponse immédiate une fois les noms lus.
- Chaque ouverture relit les noms : les résultats sont à jour, au prix d'une courte attente.
- La recherche ne connaît que les joueurs qui ont une note de saison. C'est tout le monde : une saison
  est une année, et il n'y a pas d'événement hors saison en pratique. Le modèle le permet toujours,
  mais la recherche ne prévoit rien pour ce cas.

> **Complété le 2026-12-30** (#294) : la page Joueurs réunit toutes les saisons et lit aussi
> `gallery_view` une saison à la fois. La règle « un joueur est rangé sous sa dernière saison » est
> dans le domaine (`groupByLastSeason`), pour elle et pour la recherche. Ce que les cartes montrent en
> plus de la note se lit pour les seules cartes affichées, par lots de 24.
