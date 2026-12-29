# 0074 — Les matchs se jouent en séries, et la ligue compte des séries

- **Statut** : Accepté ; amende [0049](0049-corriger-et-supprimer-un-match.md) ; précise [0047](0047-la-finale-se-marque-a-la-saisie.md), [0062](0062-les-matchs-a-venir.md) et [0064](0064-match-annule-et-forfait.md)
- **Date** : 2026-12-29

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

| Édition             | Phase de ligue, demi-finale winner, tour loser | Finale winner, finale loser, grande finale |
| ------------------- | ---------------------------------------------- | ------------------------------------------ |
| Ligue, tournoi, LAN | BO3                                            | BO5                                        |
| In House, externe   | BO1                                            | BO1                                        |

Rien n'a été décidé pour une **LAN** : elle suit le tournoi, en attendant la réponse de Charly.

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
- en In House, chaque match est sa propre série.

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

- **Un match saisi sans série n'est pas contrôlé**, finale exceptée. Le formulaire actuel n'envoie pas
  encore de série : jusqu'à la seconde partie de #282, une manche de trop y passe.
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
