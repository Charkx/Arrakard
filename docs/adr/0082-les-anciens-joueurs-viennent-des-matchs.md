# 0082 — Les anciens joueurs d'une équipe se déduisent de ses matchs

- **Statut** : Accepté ; précise [0003](0003-faits-et-projections.md) (calcul à la lecture) ; complète [0033](0033-transferts-dates-du-jour.md)
- **Date** : 2026-12-30

## Contexte

La page d'une équipe doit garder ses anciens joueurs, avec leurs saisons (#291). Deux faits en parlent :

- **les passages** (`team_memberships`), datés du jour depuis la v2. La reprise de la v1 n'en a créé
  qu'un par joueur, dans son équipe du moment. Celui qui avait déjà changé d'équipe n'en a aucun dans
  l'ancienne ;
- **les matchs publiés**, qui disent depuis le début qui a joué pour qui.

## Décision

**Un ancien joueur est quelqu'un qui a joué au moins un match publié de ligue ou de tournoi pour
l'équipe, et qui n'est plus dans son roster. Ses saisons sont celles de ces matchs.** La fonction pure
`formerPlayers` le calcule quand la page s'ouvre ; rien n'est enregistré.

1. **Le roster d'aujourd'hui, coachs et remplaçants compris, dit qui n'est pas « ancien ».** Un joueur
   revenu n'est donc plus un ancien joueur. C'est le roster **affiché** : un joueur archivé n'y est pas,
   même si son passage dure encore. Il est donc un ancien joueur.
2. **Un seul match suffit**, comme pour « Champion »
   ([ADR 0073](0073-champion-pour-un-tournoi-gagne.md)). La page donne le nombre de parties : on voit
   qui n'a fait que dépanner.
3. **Hors saison compte aussi** : un tournoi sans saison donne `null` parmi les saisons du joueur.
4. **Son rôle** est celui qu'il a le plus joué pour cette équipe ; à égalité, le dernier joué. Un
   match n'a pas de date : l'ordre suit celle de l'édition, puis à date égale l'identifiant de
   l'édition, puis le numéro du match.
5. **L'ordre** : la dernière édition jouée la plus récente d'abord, puis le plus de parties, puis
   l'identifiant du joueur, pour que la liste ne change pas d'un chargement à l'autre.

Le calcul se fait à la lecture, dans le domaine. L'[ADR 0003](0003-faits-et-projections.md) refuse
qu'une valeur calculée par le navigateur soit enregistrée, ou qu'une règle vive hors du domaine : ici,
ni l'un ni l'autre. Aucune commande ni aucune autre page n'en dépend, et la page lit déjà les matchs
de l'équipe. Si cela change, il devient une projection, avec la même fonction.

## Options écartées

- **Les passages terminés** : il manquerait tous les départs d'avant la v2, sans que rien ne le signale.
- **Les deux ensemble** : deux règles pour une liste, et des saisons à déduire de dates de transfert,
  qui sont celles de la saisie et non du départ.
- **Un nombre minimum de parties** : un seuil que rien ne justifie, et un remplaçant oublié.

## Conséquences

- Aucune migration. Une correction de match se voit au prochain chargement.
- **Un coach ou un remplaçant parti sans avoir joué n'apparaît pas.**
- Un joueur d'une autre équipe venu dépanner apparaît, même pendant la saison en cours.
- Une équipe archivée n'a plus de roster : tous ceux qui ont joué pour elle sont ses anciens joueurs.
- Un joueur archivé est parmi eux s'il a joué ; la page le nommera sans lien.
