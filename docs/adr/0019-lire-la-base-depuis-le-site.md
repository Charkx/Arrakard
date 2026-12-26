# 0019 — Lire la base depuis le site

- **Statut** : Accepté, amendé par [0024](0024-lire-avec-postgrest-js.md) (postgrest-js au lieu de supabase-js)
- **Date** : 2026-11-12

## Contexte

La page Classement est la première qui lit la base. L'[ADR 0017](0017-outils-du-site.md)
renvoyait à cette page trois choix : la navigation entre pages, l'accès à la
base et le cache.

Les chiffres : quelques centaines de joueurs, une saison en cours, des pages
qui changent après chaque publication, quelques fois par semaine.

## Décision

- **Navigation** : `react-router-dom`. Les adresses sont celles de la v1
  (`/leaderboard`, `/player/:id`), pour que les liens partagés restent valides.
  Les filtres d'une page vivent dans son adresse.
- **Accès à la base** : `@supabase/supabase-js`, qui lit une **vue SQL par
  besoin de page** (`leaderboard_view` pour le classement ; le profil en lit
  deux, le joueur et ses matchs), avec les droits d'un visiteur, limitée à
  l'organisation du site. Le site ne lit une table directement que pour une
  question simple (l'organisation, la saison en cours).

  > **Amendé par [0024](0024-lire-avec-postgrest-js.md)**. La lecture passe
  > par `@supabase/postgrest-js`, plus léger : `supabase-js` reviendra avec la
  > connexion, seulement sur les pages qui en ont besoin.

- **Pas de cache** : chaque page charge ses données à l'ouverture, par un
  petit crochet maison (`useLoaded`). Les pages sont derrière une source de
  données (`DataSource`) : les tests les nourrissent en mémoire.

Le navigateur range et affiche. Il ne calcule aucune note : elles viennent de
la base. Il range avec la règle du domaine (`rankLeaderboard`), pour que l'ordre
soit le même partout.

## Options écartées

- **TanStack Query** (prévu dans la vue d'architecture) : un cache utile quand
  les données changent souvent ou que les pages se rechargent beaucoup. Pas ici,
  pas encore. Il s'ajoutera si une page le justifie.
- **Lire les tables directement** : chaque page devrait recoller elle-même les
  joueurs, les équipes et les notes, et en télécharger plus qu'elle n'affiche.
- **Requêtes SQL écrites à la main** (sans bibliothèque) : il faudrait refaire
  ce que fait déjà `supabase-js`.

## Conséquences

- Une page de plus, c'est une ou deux vues SQL de plus, avec leurs tests d'accès.
- En local, le site lit la base de `pnpm db:start` sans configuration. En
  ligne, il lui faut l'adresse et la clé publique du projet (`env.example`).
- Le JavaScript du site passe de 69 à 143 kB compressés, surtout à cause de
  `supabase-js` : la limite reste à 250 kB.
- Le rang d'avant la dernière édition se calcule encore dans le navigateur, à
  partir des notes de la base. Il pourrait passer dans la vue si une autre page
  en a besoin.

> **Précision (2026-12-24, #83).** La page d'une édition et le profil lisent la
> couleur des équipes dans la table `teams`, à côté de leurs vues : c'est une
> question simple, et le site garde des écus neutres si la lecture échoue ou si
> la base en ligne n'a pas encore la colonne.
>
> La même lecture donne leurs divisions (#115) : le classement de ligue y trouve les
> équipes sans match. Si elle échoue, il ne montre que celles qui ont joué.
>
> La page d'une équipe lit de même son roster dans `team_memberships` et `players`
> (ADR 0033) ; ses matchs, eux, ont leur vue (`team_matches_view`).
>
> **Précision (2026-12-26, #228).** La page d'une édition lit aussi l'identifiant de son MVP
> dans `editions`, et dans `players` si un joueur nommé a encore une page. Si la lecture
> échoue, le nom reste, sans lien.
