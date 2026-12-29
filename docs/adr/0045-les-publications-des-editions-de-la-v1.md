# 0045 — Les publications des éditions de la v1

- **Statut** : Accepté ; précise [0028](0028-brouillons-caches-par-les-droits.md), complété par [0048](0048-la-publication-designe-le-mvp.md) ; complété le 2026-12-29 (la base déjà remplie)
- **Date** : 2026-12-23

> **Complété le 2026-12-29** (#299) : la base en ligne a été remplie avant cette décision, et la v1
> ne se recharge plus ([ADR 0065](0065-la-v1-est-arretee-sans-bascule.md)). Une commande de l'outil
> de migration, `publications`, ajoute donc les publications qui manquent à partir des matchs en
> base, avec les règles ci-dessous (`planPublications`).
>
> - **Un match publié sans publication vient de la v1** : dans la v2, `publishEdition` rend un match
>   public et écrit sa publication dans la même transaction. Aucune autre marque n'est nécessaire.
> - **La seule écriture sur les faits est l'ajout de publications.** Une publication cite ses matchs
>   (`match_ids`) : ils ne changent pas, ni la version de leur édition.
> - **Si une publication de la v2 a déjà désigné le MVP** de l'édition, celle de la v1 ne le désigne
>   pas : on ne sait plus qui il était alors.
> - **Le recalcul est celui du serveur**, dans la même transaction. Si une note ou un palier change,
>   tout est annulé.
> - Comme le chargement, ce n'est pas une commande d'admin : elle n'a pas d'auteur, et n'entre pas au
>   journal ([ADR 0023](0023-ecritures-en-trois-couches.md)). Elle n'annonce rien
>   ([ADR 0046](0046-annoncer-apres-la-publication.md)).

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
