# Le poste de l'agent

Les pièges déjà rencontrés sur la machine de Charly (macOS), pour ne pas les
redécouvrir à chaque session. Un piège nouveau s'ajoute ici, un piège disparu
s'enlève.

## Outils

- **`pnpm` n'est pas installé seul** : il passe par Corepack. Le hook de démarrage
  le prépare. Sinon, `corepack pnpm` marche, sauf pour les scripts qui appellent
  `pnpm` à leur tour (`check`, `test:db`).
- **Prettier et `git add` se lancent depuis la racine, sur des chemins précis.**
  Depuis un sous-dossier, `.prettierignore` est ignoré et le golden master se
  reformate.

## Bac à sable

À lancer en dehors, avec validation :

- `gh`, qui y échoue sur une erreur TLS ;
- créer ou changer de branche : la commande y échoue à moitié ;
- `pnpm screens`, qui ouvre un port local et un navigateur ;
- `pnpm --filter @arrakis/frontend mockup-screens`, qui ouvre un navigateur.

Avant de revenir sur `main`, l'avancer d'abord : `git fetch origin main:main`, puis
`git switch main`. Sur un `main` en retard, le bac à sable bloque la mise à jour de
`.claude/`.

Deux sessions en même temps ne partagent pas le même dossier : la seconde prend une
copie de travail (`git worktree add`).

Un seul `pnpm screens` complet à la fois sur la machine. Pour quelques captures ciblées (`--grep`),
chaque copie prend son port, sinon l'une teste le site de l'autre : `SCREENS_PORT=5211`.

## Base locale

- Docker doit tourner. S'il est arrêté, `pnpm test:db` ne passe qu'en CI : le dire
  dans la PR.
- `supabase db reset --local` avant de relancer `test:db`, et après une nouvelle
  migration : `supabase start` ne l'applique pas.
- Des fonctions qui répondent `503` : voir « Edge Functions en local » dans
  [Contribuer](../contributing.md#conventions).

## GitHub

- `gh pr merge` peut être refusé par le contrôle du mode automatique. Finir la CI et
  la revue, puis demander à Charly son accord pour cette PR précise, sans chercher
  un autre chemin.
