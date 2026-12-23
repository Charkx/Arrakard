# 0050 — Changer ou retirer le MVP de soirée sans publier

- **Statut** : Accepté ; complète [0048](0048-la-publication-designe-le-mvp.md) et [0049](0049-corriger-et-supprimer-un-match.md) ; complété par [0051](0051-le-mvp-suit-les-matchs-publies.md)
- **Date** : 2026-12-23

## Contexte

Le MVP de soirée ne se désigne qu'en publiant
([ADR 0048](0048-la-publication-designe-le-mvp.md)). Une fois tout publié, un
oubli ou une erreur ne se rattrape plus, et un titre perdu en corrigeant un match
ne peut pas être redonné. La maquette ne montre pas ce choix. Charly a tranché le
2026-12-23.

## Décision

1. **Un admin change ou retire le MVP d'une édition qui a un match publié**
   (`changeEventMvp`), parmi les joueurs de ses matchs publiés. Les joueurs des
   seuls brouillons sont refusés : la page de l'édition est publique.
2. **Le choix est sur la page admin de l'édition**, dans son propre panneau, au-dessus
   des matchs. Un seul clic l'enregistre, sans confirmation : il se refait.
3. **Si une publication a déjà désigné un MVP**, son récap montre le nouveau.
   **Sinon**, c'est la dernière publication de l'édition qui le désigne, comme pour
   une édition de la v1. Une publication vidée de ses matchs ne compte pas.
4. **Retirer le MVP efface la désignation** : plus aucune publication de l'édition
   n'en désigne. Même effet quand il perd son titre parce qu'un match est corrigé ou
   supprimé.
5. **C'est permis dans une saison clôturée**, et le panneau avertit que le classement
   de soirée va bouger, pas les notes.

## Options écartées

- **Un champ du formulaire de l'édition** : il mélangerait réglages et résultats.
- **L'onglet « Ce qui va changer »** : il sert aux brouillons, et il faudrait y
  montrer des éditions qui n'ont rien à publier.
- **Ne montrer ce MVP dans aucun récap** : un oubli en publiant ne s'y rattraperait
  jamais.
- **Garder la désignation après un retrait** : le MVP d'une ligue pourrait
  apparaître dans le récap de sa première journée.
- **Refuser dans une saison clôturée** : y corriger un match peut retirer un MVP, et
  on ne pourrait plus en désigner un autre.

## Conséquences

- Un récap déjà partagé peut gagner, perdre ou changer son MVP. L'annonce Discord
  déjà envoyée ne change pas.
- Le journal des commandes garde chaque changement.
- Les récompenses de fin de saison (#90) devront compter avec un MVP qui change après
  la clôture.
