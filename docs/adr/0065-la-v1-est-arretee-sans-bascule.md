# 0065 — La v1 est arrêtée, sans bascule

- **Statut** : Accepté ; précisé le 2026-12-29 (l'outil de migration en ligne) ; amendé par [0079](0079-le-logo-d-une-equipe-dans-le-stockage.md) (la commande `logos`)
- **Date** : 2026-12-25
- **Amende** : [0002](0002-supabase-source-de-verite.md) (un staging dédié après la bascule), [0011](0011-livrer-par-tranches.md) (la fin de la tranche 2), [0020](0020-heberger-le-site-en-lecture.md) (recharger après un événement), [0021](0021-staging-jusqu-a-la-bascule.md) (le staging jusqu'à la bascule), [0040](0040-lots-de-la-maquette-et-tranches.md) (les critères de bascule)

> **Précisé le 2026-12-29** (#299) : ce qui est interdit en ligne est de **recharger** la v1. L'outil
> de migration y garde deux commandes qui partent de la base elle-même, sans la v1 : `champions`, en
> lecture seule ([ADR 0071](0071-la-liste-des-champions-dans-le-domaine.md)), et `publications`, qui
> ajoute les publications manquantes sans rien remplacer
> ([ADR 0045](0045-les-publications-des-editions-de-la-v1.md)).
>
> **Amendé le 2026-12-30** (#288) : une troisième commande y reste, `logos`. Elle part aussi de la base :
> elle dépose dans le stockage les logos que la migration y a recopiés, sans toucher à ceux des admins
> ([ADR 0079](0079-le-logo-d-une-equipe-dans-le-stockage.md)).

## Contexte

Les ADR 0011 et 0021 décrivent une v1 officielle, que les admins utilisent jusqu'à
une **bascule** : une dernière migration, une coupure, un retour arrière possible.
Les critères de cette bascule étaient dans les
[cas d'usage](../product/use-cases.md#critères-de-bascule).

Ce n'est pas ce qui s'est passé. Charly l'a précisé le 2026-12-24 et confirmé le
2026-12-25 : la v1 était un prototype, jamais mis en production. Ses données n'ont
pas bougé depuis leur chargement dans la v2. Aucun admin n'y saisit de résultat.

Garder la bascule dans les documents a un coût : des règles valent « jusqu'à » un
jour qui n'arrivera pas, et la marche à suivre demande encore de recharger la v1
après chaque événement. Ce rechargement effacerait ce qui a été saisi dans la v2.

## Décision

- **La v1 est arrêtée.** Il n'y a pas de bascule : la v2 est le seul outil, et le
  projet Supabase `arrakard` est la production.
- **On ne recharge plus la v1 dans l'organisation `arrakis`.** Les résultats se
  saisissent dans l'espace admin.
- **L'organisation d'essai reste** (`arrakis-essai`, ADR 0021) : elle sert à répéter
  sans toucher au site public.
- L'outil de migration et le golden master restent dans le dépôt : le premier
  fournit la communauté inventée des tests, le second prouve que la formule
  d'origine n'a pas changé.

## Options écartées

- **Dérouler la bascule prévue** : une sauvegarde, une répétition et un retour
  arrière pour un site que personne n'utilise.
- **Supprimer aussi l'outil de migration** : les tests de lecture du site
  dépendent de sa sauvegarde de démonstration.

## Conséquences

- Les documents ne parlent plus de la v1 que comme d'une source passée. Les ADR
  antérieurs gardent leur texte.
- Une erreur de saisie ne se répare plus en rechargeant la v1 : elle se corrige
  dans l'espace admin (ADR 0049), ou depuis une sauvegarde de la v2.
- L'autonomie de l'agent « jusqu'à la bascule »
  ([ADR 0043](0043-l-agent-seul-jusqu-a-la-bascule.md)) ne se règle pas ici : elle a sa
  propre décision.
- L'ADR 0021 prévoyait que la v1 coupée libère un projet gratuit pour un staging
  séparé. Rien n'est décidé : une migration de base touche donc toujours
  directement la production, et s'essaie d'abord en local.
