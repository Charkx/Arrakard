# 0085 — Comparer deux joueurs se calcule à la lecture

- **Statut** : Accepté ; précise [0081](0081-l-histoire-d-un-joueur-a-la-lecture.md) (une seconde page qui lit ces calculs)
- **Date** : 2026-12-30

## Contexte

La maquette montre une page « Comparer » (#297) : deux cartes, dix lignes de chiffres, une phrase qui
dit qui est devant, puis les parties des deux joueurs l'un contre l'autre et ensemble. Aucun cas
d'usage ne la portait.

L'[ADR 0081](0081-l-histoire-d-un-joueur-a-la-lecture.md) calcule l'histoire d'un joueur à la lecture,
et dit qu'un élément dont une autre page dépend devient une projection. Cette page a besoin des titres
gagnés, que la page d'un joueur calcule déjà : il faut dire si la règle s'applique.

Avec environ 260 joueurs, il y a plus de 33 000 paires possibles.

## Décision

**Des fonctions pures du domaine (`comparePlayers`, `sharedGames`) comparent les deux joueurs quand la
page s'ouvre. Rien n'est enregistré, et les titres gagnés restent calculés à la lecture.**

L'ADR 0081 craint une règle écrite deux fois ou une lecture trop lourde. Ici, les deux pages appellent
la même fonction, et on ne lit que les matchs de deux joueurs. Un élément devient une projection quand
une commande en dépend, ou quand une page en a besoin pour beaucoup de joueurs à la fois.

### Les règles

1. **D'où viennent les chiffres.** La note et les sous-notes : la dernière saison où le joueur a une
   note, même s'il est absent de la saison active. Le reste : toutes ses parties publiées. La page le
   dit sous son titre, comme la maquette.
2. **Le plus grand chiffre est devant**, sur les dix lignes, parties et titres compris.
3. **On compare ce qui s'affiche.** Le KDA et les moyennes par partie sont arrondis au dixième avant
   d'être comparés : deux « 4,8 » sont à égalité.
4. **Une égalité ne compte pour personne.** Celui qui est devant sur le plus de lignes est devant ;
   autant de lignes chacun, personne ne l'est.
5. **Un chiffre qui manque n'est pas un zéro.** Sans note, ou sans partie pour un winrate ou une
   moyenne, la valeur est vide et personne n'est devant sur cette ligne.
6. **Aucun minimum de parties.** Un joueur d'une seule soirée se compare comme les autres, et la ligne
   « Parties » montre l'écart.
7. **« L'un contre l'autre » compte toutes les parties dans des équipes opposées**, quel que soit le
   rôle, comme la maquette. Sur la page d'un joueur, « En face » ne compte que l'adversaire du même
   rôle.

## Options écartées

- **Une projection par paire de joueurs** : des dizaines de milliers de lignes réécrites à chaque
  commande, presque jamais lues.
- **Une projection des titres gagnés** : une migration, sans aucune commande qui en dépende.
- **Comparer les valeurs exactes** : la page montrerait deux fois « 4,8 », avec un joueur devant.
- **Compter zéro pour un chiffre qui manque** : un joueur sans note serait battu sur quatre lignes
  qu'il n'a jamais jouées.
- **Demander cinq parties, comme le classement et les records** : la page serait presque vide pour un
  nouveau, alors que la maquette le compare.

## Conséquences

- Aucune migration, aucun recalcul : une correction de match se voit au prochain chargement.
- Un joueur qui a gagné sa seule partie est devant sur les victoires, avec 100 %.
- La même paire peut montrer plus de parties ici que sous « En face », sur la page d'un joueur.
- Les sous-notes comptent chacune pour une ligne, en plus de la note qu'elles composent : être devant
  sur le plus de lignes ne veut pas dire être le mieux noté.
- Un match annulé ou un forfait n'a pas de performance : il ne compte nulle part
  ([ADR 0064](0064-match-annule-et-forfait.md)).
