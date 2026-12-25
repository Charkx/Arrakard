---
name: lot
description: Mène plusieurs tickets de suite ou en parallèle, d'une milestone ou d'une liste, jusqu'à leur fusion. L'agent qui l'utilise orchestre, des sous-agents codent. À utiliser quand Charly dit « fais ce lot », « continue la milestone » ou donne plusieurs tickets d'un coup.
argument-hint: 'La milestone ou les tickets (ex. « Audit — vague 1 », ou #226 #227 #228)'
---

# Lot

La recette fixe pour mener plusieurs tickets. Une note de `.handoff/` ne la recopie
donc pas : elle garde ce qui change d'un lot à l'autre.

Les droits de l'agent et ses arrêts obligatoires sont dans `docs/contributing.md`,
« Travailler avec un agent ». Ce skill ne donne aucun droit de plus.

## 1. Démarrer

1. Lire la dernière note de `.handoff/`, `docs/operations/poste-de-l-agent.md`, puis
   chaque issue avec ses commentaires, et l'état des PR ouvertes. La note peut avoir
   vieilli : GitHub a raison.
2. Vérifier l'autonomie **ticket par ticket**, dans la description de sa milestone. Sans
   elle, ou sans milestone, demander à Charly de valider le plan, et lui laisser la
   fusion.
3. Repérer les autres sessions (`git worktree list`, PR ouvertes). Ne jamais toucher à
   leurs copies ni à leurs branches.
4. Donner à Charly l'ordre prévu en quelques lignes, et tout de suite les questions qui
   bloqueraient un ticket plus tard.

## 2. Répartir

- **Un ticket, un sous-agent, une copie de travail, une branche** partie d'`origin/main`
  à jour (`git fetch`, puis `git worktree add --no-track`).
- **Deux pistes en parallèle, trois au plus**, sans fichiers en commun. Les plus
  disputés : dictionnaires, glossaire, index des ADR, `supabase-source.ts`,
  `demo-site.ts`, `screens.spec.ts`.
- Un ticket bloqué part après la **fusion** de celui qui le bloque. Jamais de PR
  empilée.
- Réserver d'avance les numéros d'ADR et de migration, vérifiés sur `origin/main`.

Un sous-agent part sans contexte. Lui donner : l'issue entière et son « Done when », les
décisions de Charly, les repérages, ses numéros réservés, les règles absolues de
`CLAUDE.md`, et le skill `tdd` si le ticket est en Délégué. Il rend ce qui est fait, les
résultats **réels** des contrôles, ses choix et ce qui manque. Il ne pousse pas et ne
fusionne pas.

## 3. Pour chaque ticket

1. **Relire le diff soi-même.** Un rapport ne se croit pas sur parole.
2. **Contrôler** : `pnpm check`, `pnpm test:db`, et les captures si un écran change, à
   reprendre après chaque correction de l'écran. Sur la machine, un seul `pnpm screens`
   et un seul `pnpm test:db` à la fois.
3. **Commiter en nommant les fichiers** dans `git add`, jamais tout d'un coup : des
   fichiers non suivis traînent dans le dossier.
4. **Ouvrir la PR** avec `Closes #N`, au format de « Une PR écrite par l'agent ». Dire
   l'effet en ligne : le site doit supporter qu'une table ou une fonction nouvelle n'y
   soit pas encore.
5. **Lancer `revue`** avec deux sous-agents neufs. Personne ne modifie le code pendant
   qu'ils lisent. Corriger, relancer les contrôles, puis publier les deux rapports.
6. **Fusionner**, si l'autonomie est donnée et que ses conditions sont toutes remplies :
   branche à jour avec `origin/main`, puis
   `gh pr merge N --merge --match-head-commit <sha>`. Si c'est refusé, ne pas chercher
   un autre chemin : étiquette `attend-charly`, et le lui dire.

Un ticket qui attend Charly n'arrête pas les autres : le noter, poser l'étiquette,
continuer.

## 4. La production

L'agent prépare et vérifie ; **Charly lance** chaque commande qui écrit en ligne, en
suivant `docs/operations/mise-en-ligne.md`.

1. Lui faire confirmer qu'une sauvegarde récente existe, sans jamais l'ouvrir.
2. Une étape à la fois : la commande, ce qu'elle fait, ce qu'il doit voir. Attendre son
   résultat avant la suivante.
3. En cas d'erreur, s'arrêter. Ne pas proposer de forcer.

## 5. Finir

Quand chaque ticket est fusionné ou bloqué :

1. supprimer ses propres copies de travail ;
2. si la milestone est finie, faire la **pause** décrite dans `docs/contributing.md`,
   sans donner la réponse ;
3. écrire la passation avec `handoff` ;
4. faire un point court : fusionné, bloqué et pourquoi, à envoyer en production dans
   l'ordre, et les questions, chacune avec un conseil.
