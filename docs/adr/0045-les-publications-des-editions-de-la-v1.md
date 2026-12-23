# 0045 — Les publications des éditions de la v1

- **Statut** : Accepté ; précise [0028](0028-brouillons-caches-par-les-droits.md), complété par [0048](0048-la-publication-designe-le-mvp.md)
- **Date** : 2026-12-23

## Contexte

L'[ADR 0012](0012-publier-les-resultats.md) prévoit que la migration crée les
publications des éditions de la v1, sans dire comment les dater ni qui en est
l'auteur : la v1 ne connaît que la date de l'édition. L'ADR 0028 dit que seule
la commande `publishEdition` écrit une publication, et la base exigeait un
auteur. Or l'adresse d'un récap porte l'identifiant de sa publication
([ADR 0044](0044-le-recap-est-une-projection-publique.md)) : il doit durer.

## Décision

1. **L'outil de migration écrit aussi des publications**, en plus de la commande :
   une par journée quand elle est connue, sinon une pour l'édition.
2. **Elles n'ont pas d'auteur** : `published_by` devient facultatif. Une
   publication faite par la commande en a toujours un.
3. **Elles ont la date de l'édition**, à midi UTC, avec une seconde d'écart entre
   celles d'un même jour. Cette heure ne sert qu'à les ranger.
4. **Leur identifiant est tiré de l'édition et de la journée** : recharger la
   sauvegarde redonne les mêmes adresses.

## Options écartées

- **Un auteur fictif** (« migration ») : un faux compte dans les utilisateurs, et
  un fait inventé.
- **Pas de publication pour la v1** : ses éditions n'auraient jamais de récap.
- **Une date par journée** : la v1 ne l'a pas, il faudrait l'inventer.

## Conséquences

- Tout code qui lit l'auteur d'une publication doit prévoir son absence.
- Les récaps des journées d'une ligue de la v1 affichent la même date.
