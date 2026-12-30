# 0064 — Un match annulé ou perdu par forfait se note sur le match à venir

- **Statut** : Accepté ; complète [0062](0062-les-matchs-a-venir.md) ; précisé par [0074](0074-les-series-en-bo1-bo3-et-bo5.md) (un forfait vaut une série) ; amendé par [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md) (la page de l'édition ne montre plus de « Journée en cours »)
- **Date** : 2026-12-25

## Contexte

Un match (`matches`) a toujours un vainqueur, une durée et dix performances. Rien ne permettait de
dire qu'un match de ligue ne se jouera pas, ou qu'une équipe a déclaré forfait (#166). Charly a
tranché les règles le 2026-12-25.

## Décision

La décision se note sur le **match à venir**, donc seulement dans une ligue. Une seule commande,
`ruleScheduledMatch`, le marque annulé, le marque forfait, ou revient en arrière. Deux colonnes de
`scheduled_matches` la gardent : `cancelled` et `forfeit_team_id`, jamais les deux à la fois.

- **Annulé** : il reste affiché, marqué « Annulé », et ne compte nulle part.
- **Forfait** : l'admin choisit l'équipe forfait. Elle prend une défaite et l'autre une victoire, au
  **classement de ligue** seulement. Notes, statistiques, badges et classement de soirée ne bougent pas.
- Ni l'un ni l'autre n'est le prochain match, et aucun match publié ne le joue.

Le classement de ligue se calcule à l'affichage : le forfait y entre comme un match de plus. Rien de
calculable n'est enregistré.

**Les cas voisins** :

- **Égalité** : une victoire par forfait compte comme une victoire entre ces équipes.
- **Équipes montrées** : une ligue terminée garde aussi celles qui n'ont qu'un forfait.
- **Bilan d'équipe et confrontations** : le forfait n'y est pas. Le classement de ligue, lui, le
  compte partout où il s'affiche : édition, équipe, accueil.
- **Page de l'édition** : il se range dans sa journée avec les matchs joués, même la ligue terminée,
  sans score, sans diffusion et sans lien vers la fiche de match.
- **Page d'équipe et accueil** : ils n'annoncent que ce qui reste à jouer.
- **Fiche de match** : elle ne prend pas sa journée.
- **Direct** : un match annulé ce soir ne fait plus de ce jour un jour de diffusion.
- **Journée en cours** : sans prochain match, c'est toujours la dernière _jouée_.
- **Statut de l'édition** : inchangé. Une ligue finie sur un forfait se clôture à la main.
- **Déjà joué** : un match à venir joué se tranche aussi. « Joué » est déduit, et parfois à tort :
  si l'aller est perdu par forfait et que le retour est publié avant qu'on le note, le retour a
  « joué » l'aller. Le trancher en détache le match publié, qui joue alors le suivant qui convient,
  ou aucun (ADR 0062). L'admin en est averti avant de confirmer.
- **Corriger** est refusé tant qu'il est annulé ou forfait : on revient d'abord en arrière.
- **Supprimer** un match annulé ou forfait reste permis. Supprimer un match joué reste refusé.
- **Changer d'avis** (annulé, puis forfait) : le serveur l'accepte ; l'écran fait d'abord revenir en
  arrière.
- **Équipe archivée** : elle peut être déclarée forfait, c'est souvent la raison.
- **Retour en arrière** : les règles de l'ADR 0062 reprennent. Si un match publié attend, il joue
  aussitôt ce match à venir.
- **Saison clôturée** : trancher et revenir en arrière sont refusés. Supprimer un **forfait** l'est
  aussi, car le classement final changerait. Un match annulé se supprime toujours.

## Options écartées

- **Un match publié sans performances** : chaque calcul et chaque page devrait l'écarter, et il
  faudrait inventer une durée.
- **Une table des décisions** : une table et ses droits de plus, pour une décision par match.
- **Refuser de trancher un match joué** : le forfait noté en retard, ou jamais annoncé, ne pourrait
  plus l'être.
- **Deux ou trois commandes** : les mêmes contrôles, recopiés.

## Conséquences

- Un match jamais annoncé se saisit d'abord comme match à venir, même à une date passée. S'il est
  aussitôt « joué » par un autre match publié, on le tranche quand même.
- Une **finale** perdue par forfait n'est pas prévue : un match à venir ne dit pas qu'il est une
  finale. Son forfait compterait au classement, et ne donnerait pas de vainqueur à l'édition.
- Le serveur ne vérifie pas que le match publié était bien un autre match. Si c'est le même, le
  forfait et le match publié comptent tous les deux au classement : il faut revenir en arrière.
- Si les matchs à venir ne se lisent pas, le classement s'affiche sans les forfaits.
- La base et les fonctions se mettent en ligne dans un ordre précis
  ([mise en ligne](../operations/mise-en-ligne.md)).
