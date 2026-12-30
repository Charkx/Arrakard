# 0083 — Une seule récompense de saison par personne

- **Statut** : Accepté ; précise [0058](0058-les-recompenses-de-saison.md) et [0063](0063-le-bilan-de-saison.md)
- **Date** : 2026-12-30

## Contexte

L'ADR 0058 (point 5) laisse un joueur gagner plusieurs récompenses : le premier du classement les
prend souvent presque toutes. La page Saisons (#293) veut mettre plus de monde en avant : une seule
récompense par personne.

Les récompenses sont une projection : chaque commande les recalcule pour toutes les saisons, closes
comprises. Changer la règle dans le code changerait donc aussi les gagnants des saisons déjà closes.

## Décision

1. **Une personne ne reçoit qu'une récompense par saison.** Elles s'attribuent dans cet ordre, et
   chacune passe au candidat suivant si le premier est déjà récompensé. Charly l'a tranché
   le 2026-12-30.

   | Ordre | Récompense                | Ses candidats, et leur départage                              |
   | ----- | ------------------------- | ------------------------------------------------------------- |
   | 1     | **Champion de la saison** | Ceux de l'ADR 0058                                            |
   | 2     | **MVP**                   | Ceux du « roi des MVP » de l'ADR 0058                         |
   | 3     | **Révélation**            | Ceux de l'ADR 0058                                            |
   | 4     | **Meilleure progression** | Ceux de l'ADR 0058                                            |
   | 5     | **Fidélité**              | Les joueurs classés, au plus de parties, puis au mieux classé |

2. **Le duo est à part** : il récompense une paire. Ses deux joueurs gardent leur récompense.
3. **Fidélité est nouvelle**, et n'existe que si la saison n'a pas donné de révélation. Elle compte
   les parties qui comptent dans la note, celles qu'affiche la carte.
4. **Une saison garde la règle de sa clôture**, comme elle garde sa formule
   ([ADR 0060](0060-une-formule-par-note-de-patch.md)). `closeSeason` l'écrit dans
   `seasons.reward_rules`. **Vide dans une saison close, c'est l'ancienne règle, pour toujours** : les
   cumuls restent, sans Fidélité. La migration ne remplit donc aucune saison.
5. **La saison ouverte suit la nouvelle règle**, en aperçu.
6. **« Roi des MVP » devient « MVP »** : le gagnant n'est plus toujours celui qui a le plus de titres.
   L'accueil, qui montre un record, lit maintenant les titres dans `season_reviews`. À égalité, il
   montre le mieux classé, comme pour ses autres records.

## Options écartées

- **Appliquer la règle à toutes les saisons** : des joueurs perdraient une récompense déjà annoncée.
- **Une date dans le code** : une saison close entre cette date et l'envoi des fonctions changerait
  de gagnants après coup.
- **Enregistrer les gagnants à la clôture** : l'ADR 0058 l'a déjà écarté ; une correction de match ne
  s'y verrait plus.
- **La progression avant le MVP**, comme dans la maquette : peu de joueurs ont un titre de MVP, presque
  tous peuvent progresser. L'ordre inverse laisserait plus souvent une récompense sans gagnant.

## Conséquences

- Avec peu de joueurs, des récompenses manquent, comme dans l'ADR 0058 (point 4).
- Une correction, un MVP changé ou une fusion peut toujours changer un gagnant d'une saison close. Un
  seul changement peut maintenant en déplacer plusieurs, puisque chacune dépend des précédentes.
- À égalité de titres, l'accueil et l'album peuvent nommer deux joueurs différents. L'accueil ne voit
  pas un MVP sans note de saison, qui n'a pas de bilan.
- La migration part **avant** les fonctions : le recalcul lit la colonne. Une saison close par une
  ancienne fonction garde l'ancienne règle.
- Recharger la sauvegarde de la v1 (`load --replace`) laisse la colonne vide.
