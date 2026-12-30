# 0062 — Les matchs à venir : un fait à part, joué par déduction

- **Statut** : Accepté ; complété par [0064](0064-match-annule-et-forfait.md) (match annulé, forfait) ; précisé par [0068](0068-renommer-une-equipe.md) (une équipe renommée reste la même) et [0074](0074-les-series-en-bo1-bo3-et-bo5.md) (une série entière en joue un) ; amendé par [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md) (la page de l'édition ne montre plus de « Journée en cours »)
- **Date** : 2026-12-25

## Contexte

Une ligue se joue en journées, mais rien ne disait qui joue la semaine prochaine (#115). Un
match (`matches`) porte un résultat et des performances : un match pas encore joué n'en a pas.
De plus, la saisie d'un match n'écrit pas sa journée ; seules les données de la v1 en ont une.

## Décision

Un match à venir est un **fait à part** (`scheduled_matches`) : deux équipes permanentes, une
journée, un instant. Un admin le saisit, le corrige ou le supprime par une commande (ADR 0005),
et il est public tout de suite. Il ne change ni les notes, ni le statut de l'édition (ADR 0013).

**« Joué » ne se saisit pas**, il se déduit (ADR 0003). `project()` écrit la projection
`scheduled_match_results` : quel match publié a joué quel match à venir.

1. Même édition et mêmes équipes, reconnues par leur tag ou leur nom. Le côté ne compte pas.
2. Une affiche publiée joue **un seul** match à venir. Les manches d'une finale comptent pour
   une affiche (ADR 0047).
3. Dans l'ordre des publications, chacune prend **le premier par la date** parmi ceux qui restent.
4. Un match à venir saisi **après** la publication, pour une date plus tardive qu'elle, est le
   **match retour** : elle ne le joue pas. Saisi après coup avec une date passée, il est joué, et
   donne sa journée.

La **journée affichée** est celle du match (v1), sinon celle du match à venir joué. Les vues la
calculent ; elle n'est jamais recopiée dans `matches`.

Le **prochain match** est le premier match à venir non joué dont le **jour**, à Paris, n'est pas
passé : il reste affiché pendant qu'il se joue, jusqu'à minuit. La journée en cours est la sienne.

**Quand ça change** : le recalcul suit chaque commande, dans la même transaction.

- Un brouillon ne joue rien : le match à venir reste affiché jusqu'à la publication.
- Supprimer le match publié, ou corriger ses équipes, fait revenir le match à venir.
- Corriger un match à venir déjà joué est permis : le match publié prend la journée corrigée ; si
  les équipes changent, il n'est plus joué.
- Supprimer un match à venir déjà joué est **refusé** : le match publié perdrait sa journée, ou
  prendrait celle du match retour. Il faut d'abord supprimer le match publié.
- Une saison clôturée refuse la saisie et la correction, mais laisse supprimer un match jamais joué
  (sauf un forfait, ADR 0064).

## Options écartées

- **Une ligne de `matches` sans résultat** : chaque calcul et chaque vue devrait l'écarter.
- **Une case « joué » cochée par l'admin** : un oubli, et le site se contredit.
- **Une affiche joue tous les matchs à venir entre les deux équipes** : le match retour
  disparaîtrait avec l'aller.
- **Comparer la date de l'édition à celle du match** : une ligue n'a qu'une date, et un match n'a
  que sa publication.

## Conséquences

- L'admin ne saisit la journée qu'une fois ; elle est la même sur toutes les pages.
- Un match reporté dont on ne corrige pas la date reste affiché dans sa journée, mais n'est plus le
  « prochain match » dès le lendemain.
- Si le match retour est publié **avant** l'aller, chacun prend la journée de l'autre : l'admin
  corrige alors les dates.
- Un aller **jamais annoncé** joue, une fois publié, le retour déjà saisi. Remède : saisir l'aller avec
  sa date passée ; il est alors pris en premier, et le retour réapparaît.
- Les publications reprises de la v1 sont datées du jour de l'édition. Un match à venir saisi après
  coup, pour une date plus tardive, n'est donc pas joué par un match de la v1, qui garde sa propre
  journée : il suffit de supprimer l'annonce.
- Une équipe renommée garde ses matchs à venir, mais un match publié sous un nom qu'aucune équipe
  ne porte n'en joue aucun.
- La base et les fonctions se mettent en ligne dans un ordre précis
  ([mise en ligne](../operations/mise-en-ligne.md)).
