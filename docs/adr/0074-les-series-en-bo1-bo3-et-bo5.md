# 0074 — Les matchs se jouent en séries, et la ligue compte des séries

- **Statut** : Accepté ; amende [0049](0049-corriger-et-supprimer-un-match.md) ; précise [0047](0047-la-finale-se-marque-a-la-saisie.md), [0062](0062-les-matchs-a-venir.md) et [0064](0064-match-annule-et-forfait.md) ; complété les 2026-12-30 et 2026-12-31 (le bilan, les confrontations et l'historique d'équipe en séries)
- **Date** : 2026-12-29

> **Complété le 2026-12-30** (#291) : ce que les conséquences laissaient « à trancher » l'est. Charly a
> choisi que le **bilan d'une équipe et ses confrontations comptent des séries, sur toutes les
> saisons**, phase finale comprise. La fiche de match compte donc des séries. Une série inachevée y est
> montrée, sans être ni gagnée ni perdue. Les titres suivent toujours le vainqueur d'édition. Un forfait
> reste hors du bilan et des confrontations ([ADR 0064](0064-match-annule-et-forfait.md)) ; il compte
> dans le bilan de chaque ligue, qui vient du classement. La page d'équipe garde l'ancien compte jusqu'à
> sa refonte.
>
> **Complément du 2026-12-30 (#291)** : la bannière de la page d'équipe compte maintenant des séries.
> Sa liste de matchs garde l'ancien compte ; elle suivra avec le bas de la page.
>
> **Complément du 2026-12-31 (#291)** : c'est fait, son historique range ses séries.

## Contexte

Une affiche se joue en plusieurs manches : une BO3 en ligue, une BO5 en grande finale. Le site ne
connaît que des matchs séparés : une BO3 gagnée 2–1 donne deux victoires et une défaite au
classement de ligue. Charly l'a confirmé (#282) : les ligues passées se jouaient déjà en BO3, et
leurs phases finales en BO5. Environ 400 matchs sont enregistrés sans dire leur série.

## Décision

Une **série** est un fait : son tour, sa journée et son format. Ses **manches** restent des matchs.
Son score, son vainqueur et sa fin se déduisent (`toSeries`), jamais saisis
([ADR 0003](0003-faits-et-projections.md)).

**Le format** vient de l'édition et du tour, et l'admin peut le changer :

| Édition           | Phase de ligue, demi-finale winner, tour loser | Finale winner, finale loser, grande finale |
| ----------------- | ---------------------------------------------- | ------------------------------------------ |
| Ligue, tournoi    | BO3                                            | BO5                                        |
| In House, externe | BO1                                            | BO1                                        |

Une **LAN Arrakis** a ses propres formats (Charly, le 2026-12-29) : des poules en BO1, un bracket en
BO3 et une grande finale en BO5. Une série sans tour y est donc une BO1, et tout autre tour que la
grande finale une BO3, finales winner et loser comprises.

**L'admin dit la série sur la feuille du match** : son tour, ou sa journée en ligue, et son format,
déjà rempli. La page retrouve la série que ces deux équipes ont déjà à cet endroit et propose la
manche suivante ; en ouvrir une autre se demande par une case. Il n'y a qu'une façon de dire la
finale : le tour, et la case « Finale » seulement en In House, qui n'a pas de série. Un match qu'on
corrige peut aussi sortir de sa série (`kind: 'none'`) ; sorti de la grande finale, il n'est plus
marqué comme finale.

1. **Une série s'arrête à sa victoire.** Le serveur refuse une manche de trop (`conflict`) à la
   saisie, à la correction et à l'import. Une finale marquée sans série est vérifiée aussi, en BO5
   au plus.
2. **Corriger un vainqueur peut rendre une manche suivante de trop** : c'est refusé. L'admin
   supprime d'abord cette manche, ou passe la série dans un format plus long. Rien n'est effacé sans
   lui. Une manche déjà de trop avant la commande ne bloque pas le reste.
3. **La grande finale est la finale** : ses manches sont marquées `isFinal`, et la case ne peut pas
   contredire le tour. Une édition n'en a qu'une. Le point 8 de l'ADR 0049 (décocher « Finale »
   pour corriger une équipe) ne vaut donc que sans série : dans une série, on change d'abord son
   tour.
4. **Une série disparaît avec sa dernière manche.** Une série sans manche publiée reste cachée.
5. **Le classement de ligue compte des séries**, départage compris. La phase finale n'y compte pas.
   Une série saisie pas encore gagnée ne donne ni victoire ni défaite. Un forfait vaut une série.
6. **Un match à venir est joué par une série entière**, et une série dont la journée est saisie ne
   joue qu'un match à venir de cette journée.

**Les anciens matchs se regroupent à la lecture**, sans rien écrire en base :

- ceux marqués comme finale forment la grande finale ;
- dans une journée, ceux des deux mêmes équipes forment une série ; s'il y en a trop pour une BO3,
  c'était une BO5 ;
- sans journée connue, ceux de deux équipes se suivent, et une série gagnée laisse place à la
  suivante. Si la dernière reste inachevée, et que les dernières manches font ensemble une BO5
  complète, c'en était une : 3–0 n'est pas 2–0 puis 1–0. Une BO5 qui se coupe en deux BO3 complètes
  (1–2 puis 2–0) ne se reconnaît pas ;
- un groupe incomplet revient à l'équipe qui mène, car personne n'a jamais dit son format, et son
  match comptait jusqu'ici ; à égalité, personne ne gagne ;
- en In House, chaque match est sa propre série ;
- en LAN aussi, sauf la finale marquée : ses poules sont en BO1, et rien ne dit qu'un ancien match
  était du bracket. Un admin peut l'y mettre en le corrigeant.

**Ce qui ne change pas** : les notes, calculées match par match ; le vainqueur d'édition, qui gagne
la dernière manche de la finale ; les badges, les récaps, le bilan d'équipe et les confrontations.

## Options écartées

- **Créer les séries des anciens matchs par une migration** : elle écrirait comme des faits ce qu'on
  devine. À la lecture, la règle se corrige sans toucher aux données, et l'admin peut toujours mettre
  un ancien match dans une vraie série.
- **Enregistrer le score ou le vainqueur de la série** : deux vérités, qui finiraient par se
  contredire.
- **Supprimer d'office la manche devenue de trop** : un match effacé change les notes de dix joueurs.
- **Un moteur d'arbre de tournoi** : l'admin choisit le tour, cela suffit à l'afficher.

## Conséquences

- **Un match sans série n'est pas contrôlé**, finale exceptée. Le formulaire en envoie toujours une
  pour une ligue, un tournoi ou une LAN ; restent les anciens matchs et les imports, où l'écran ne
  propose pas encore de série.
- **Une base ou une fonction pas à jour ne casse pas la saisie** : sans la table des séries, la
  feuille garde sa case « Finale » ; si la fonction refuse la série, la page le dit et garde la
  saisie.
- Une série de la phase finale peut jouer un match à venir entre les mêmes équipes, même prévu pour
  une journée : c'est ainsi qu'une finale annoncée quitte la liste.
- **Les classements des anciennes ligues changent** : une BO3 gagnée 2–1 compte pour une victoire,
  et non plus deux victoires et une défaite. Des rangs peuvent bouger ; c'est voulu.
- Les demi-finales et finales winner et loser des anciennes ligues ne portent pas leur tour : elles
  comptent encore comme la phase de ligue, tant qu'un admin ne les a pas mises dans une série.
- Le bilan d'équipe et les confrontations comptent encore des matchs, sauf la finale : ils ne sont
  plus dans la même unité que le classement de ligue. À trancher.
- Une grande finale publiée à 1–0 a déjà un vainqueur d'édition, comme avant : publier la finale
  entière.
