# 0084 — La recherche rapide filtre dans le navigateur

- **Statut** : Accepté
- **Date** : 2026-12-30

## Contexte

La recherche rapide (V9, #294) s'ouvre depuis toutes les pages et trouve un joueur, une équipe ou
une édition, sans tenir compte des accents ni des majuscules. La communauté compte 260 joueurs,
quelques dizaines d'équipes et d'éditions, et peu de saisons.

L'API ne rend jamais plus de 1 000 lignes par lecture. 260 joueurs sur quatre saisons dépassent
cette limite, sans erreur : des joueurs manqueraient en silence.

## Décision

À l'ouverture de la fenêtre, et pas avant, le site lit tous les noms ; chaque lettre tapée les
filtre ensuite dans le navigateur, avec la règle d'alias du domaine (`normalizeAlias`).

- Les joueurs se lisent **une saison à la fois**, par `gallery_view`. Le premier résultat, de la
  saison la plus récente à la plus ancienne, donne la dernière saison d'un joueur.
- Six résultats au plus par sorte. D'abord les noms qui commencent par le texte, puis les autres ;
  à égalité, les joueurs et les équipes par ordre alphabétique, les éditions de la plus récente à
  la plus ancienne.
- Un joueur archivé ou fusionné n'y est pas. Une équipe archivée y est : sa page existe toujours.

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
- Un joueur sans aucune note de saison (il n'a joué que dans des éditions hors saison) ne se trouve
  pas : il n'a pas de carte.
