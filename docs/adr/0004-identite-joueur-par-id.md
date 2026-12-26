# 0004 — Identifier les joueurs par un identifiant stable

- **Statut** : Accepté ; complété par [0068](0068-renommer-une-equipe.md) (les anciens noms, pour les équipes)
- **Date** : 2026-10-03

## Contexte

En v1, une performance référence son joueur par une chaîne (`playerName`,
par exemple « ARK Zéphyr »). Chaque calcul retrouve le joueur en normalisant le
pseudo (retrait du tag, minuscules, accents). Conséquences :

- un renommage ou une fusion oblige à réécrire les lignes de matchs ;
- deux joueurs homonymes sont confondus ;
- le découpage tag/pseudo est heuristique : « KGB Fan » sans équipe est lu
  comme tag `KGB` + pseudo `Fan` ;
- chaque calcul compare des chaînes, partout dans le code.

## Décision

- Chaque performance porte un `player_id` **obligatoire** (clé étrangère).
- Les graphies rencontrées dans les imports sont stockées comme **alias**
  (`player_aliases`), rattachés à un joueur.
- La résolution pseudo → `player_id` a lieu **une seule fois**, à l'import,
  dans `domain/identity`. L'admin tranche explicitement les cas ambigus (joueur
  inconnu, homonyme, faute de frappe). Ensuite, plus aucun calcul ne manipule
  de pseudo.
- Une **fusion** réattribue les performances au joueur conservé et transforme
  le joueur absorbé en alias de celui-ci.
- L'identifiant est un UUID. L'URL publique utilise un _slug_ dérivé du pseudo,
  qui peut changer (avec redirection depuis les anciens slugs).

> **Précision (2026-12-26, #234).** Un admin renomme un joueur par `renamePlayer`. L'ancien
> pseudo devient un alias (une ligne de plus que prévu plus bas), et le reste même si le joueur
> le reprend. Le nouveau n'a pas à
> l'être : l'import et la recherche lisent déjà le pseudo. Un pseudo sous lequel un autre
> joueur est connu demande une confirmation, que le serveur exige ; ensuite, l'import départage
> les homonymes ou demande à l'admin.

## Options écartées

- **Garder le pseudo normalisé comme clé** : c'est la cause du problème.
- **Identifiant = slug du pseudo** (comme `generatePlayerId` en v1) : il casse
  au premier renommage.

## Conséquences

- Renommer un joueur = modifier une seule ligne.
- L'import devient une étape explicite de résolution, avec un écran de
  décisions (déjà présent en v1 sous une autre forme).
- La migration des données v1 doit résoudre une fois pour toutes chaque
  `playerName` historique : c'est un livrable testé de la phase 3.
