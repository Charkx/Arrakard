# 0048 — La publication désigne le MVP de soirée, et aucun autre récap ne le montre

- **Statut** : Accepté ; complète [0012](0012-publier-les-resultats.md), [0028](0028-brouillons-caches-par-les-droits.md), [0045](0045-les-publications-des-editions-de-la-v1.md) et [0044](0044-le-recap-est-une-projection-publique.md) ; complété par [0049](0049-corriger-et-supprimer-un-match.md) et [0050](0050-changer-le-mvp-sans-publier.md) ; point 5 précisé par le complément du 2026-12-29 de [0045](0045-les-publications-des-editions-de-la-v1.md)
- **Date** : 2026-12-23

## Contexte

Aucune commande n'écrivait le MVP de soirée : une édition saisie dans la v2 n'en
avait jamais. Et le récap de chaque publication montrait celui de l'édition : une
ligue publiée en cinq journées l'aurait annoncé cinq fois, dès la première.
Charly a tranché le 2026-12-23.

## Décision

1. **Le MVP se désigne en publiant** (`publishEdition`), jamais avant : la page
   d'une édition est publique même quand elle n'a que des brouillons
   ([ADR 0028](0028-brouillons-caches-par-les-droits.md)).
2. **Il doit avoir joué l'édition**, dans un match publié ou en brouillon. Sinon
   le serveur refuse la publication entière (`conflict`).
3. **Une édition n'a qu'un MVP.** Une publication qui en désigne un remplace le
   précédent ; une publication sans MVP le laisse.
4. **Une publication retient qu'elle a désigné un MVP** (`designatesEventMvp`),
   pas lequel. Le récap de la dernière à l'avoir fait montre celui de l'édition ;
   les autres n'en montrent pas.
5. **Pour une édition de la v1**, sa dernière publication est celle qui désigne.

## Options écartées

- **Garder le joueur dans chaque publication** : il serait écrit à deux endroits,
  et la fusion de deux profils devrait corriger les deux.
- **Un lien de l'édition vers la publication** : les deux tables se citeraient
  l'une l'autre, et il faudrait les remplir en deux fois.
- **Désigner le MVP dans le formulaire de l'édition** : il serait public avant
  les résultats.

## Conséquences

- Un ancien récap déjà partagé perd son MVP si une publication suivante en
  désigne un autre. Le journal des commandes garde qui avait été désigné.
- On ne peut pas retirer un MVP, ni en changer sans rien publier : cela viendra
  avec la correction des résultats (#48).
- La correction (#48) devra aussi décider quoi faire d'un MVP dont on retire le
  dernier match.
