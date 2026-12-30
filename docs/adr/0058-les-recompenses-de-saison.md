# 0058 — Les récompenses de saison : cinq règles, un seul gagnant chacune

- **Statut** : Accepté, amendé par [0060](0060-une-formule-par-note-de-patch.md) et [0083](0083-une-seule-recompense-par-personne.md), complété par [0063](0063-le-bilan-de-saison.md) et le 2026-12-30 ; précise [0003](0003-faits-et-projections.md) et [0032](0032-une-saison-close-ne-recoit-plus-de-match.md)
- **Date** : 2026-12-24

## Contexte

L'album de saison (V8) montre les récompenses de la saison. La vision en citait
trois, la maquette en montre cinq. Ses calculs ne tiennent pas sur de vraies
données : sa « révélation » est le joueur qui a joué le moins d'éditions, son duo
additionne deux winrates sans vérifier que les joueurs ont joué ensemble, et rien
ne départage deux joueurs à égalité. #90 a besoin de règles écrites.

## Décision

1. **Cinq récompenses**, calculées sur les matchs publiés de la saison qui comptent
   dans la note :

   | Récompense                | Qui la gagne                                                                                                                                                                                                                        | À égalité                                                                                                                               |
   | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
   | **Champion de la saison** | Le premier du classement de la saison.                                                                                                                                                                                              | Le départage du classement.                                                                                                             |
   | **Meilleure progression** | Le joueur classé dont la note a le plus monté entre la première étape de sa frise dans la saison (sa note **après** cette étape) et sa note finale. Il faut un gain d'au moins 1 point. Sans étape de frise, on n'est pas candidat. | Le mieux classé.                                                                                                                        |
   | **Révélation**            | Le mieux classé des joueurs sans saison passée (point 3).                                                                                                                                                                           | Impossible : deux joueurs n'ont jamais le même rang.                                                                                    |
   | **Roi des MVP**           | Le premier du classement MVP du règlement (`rankSeasonMvps`), avec un titre de MVP de soirée au moins.                                                                                                                              | MVP de match, puis pseudo : le départage qui existe déjà.                                                                               |
   | **Meilleur duo**          | Les deux joueurs classés au meilleur winrate **ensemble** (victoires sur matchs, sans arrondi), sur 5 matchs au moins joués du même côté. Les matchs s'additionnent même s'ils ont changé d'équipe ensemble.                        | Le plus de matchs ensemble, puis la plus grande somme des deux notes, puis le duo qui a le joueur le mieux classé, puis son partenaire. |

2. **« Classé » veut dire 5 parties au moins** (`LEADERBOARD_MIN_GAMES`), comme au
   classement. Seul le roi des MVP n'a pas ce minimum. Ses titres comptent toutes les
   éditions de la saison, même celles qui sortiraient de la note.
3. **« Sans saison passée »** : aucun match, qu'il compte ou non dans la note, dans une
   édition d'une autre saison datée d'avant la première édition jouée de celle-ci. L'ordre
   des saisons vient donc des éditions, car une saison peut ne pas avoir de date. Dans la
   toute première saison, personne n'a de saison passée : il n'y a pas de révélation.
4. **Une récompense sans candidat n'existe pas** : elle manque, on n'affiche pas de
   case vide.
5. **Un joueur peut en gagner plusieurs.**

   > **Amendé par [0083](0083-une-seule-recompense-par-personne.md)** (2026-12-30) : une seule par
   > personne, sans compter le duo, et une récompense de plus, Fidélité. Les saisons closes avant
   > gardent la règle d'ici.

6. **Un joueur archivé reste candidat** : l'archivage dit qu'il ne joue plus, pas qu'il
   n'a pas gagné. Les rangs des récompenses se calculent donc avec les archivés, alors que
   le classement affiché les cache : le champion peut différer du premier affiché.

   > **Complété le 2026-12-30 (#293)** : la page Saisons montre le classement et les récompenses
   > ensemble. Le classement d'une saison **close** y garde donc les archivés, sans lien : son
   > premier est toujours le champion. Celui de la saison **en cours** les cache encore : le meneur
   > du bandeau et le Champion provisoire peuvent différer, si un archivé est premier.

7. **Un dernier critère, l'identifiant du joueur**, départage deux joueurs au même pseudo :
   il y a toujours un seul gagnant.
8. **C'est une projection** : rien n'est enregistré à la clôture. Une correction de match,
   un MVP changé ([0050](0050-changer-le-mvp-sans-publier.md)), une fusion de profils ou une
   nouvelle règle de note peut donc changer le gagnant d'une saison close.

   > **Amendé par [0060](0060-une-formule-par-note-de-patch.md)** : une nouvelle formule ne
   > touche plus une saison close. Les autres causes restent.

9. **La saison en cours montre un aperçu**, avec les mêmes règles, marqué comme tel :
   c'est l'écran de la maquette.

## Options écartées

- **Les trois récompenses de la vision** : la maquette, plus récente, est le design
  officiel, et les deux de plus se calculent avec ce qui existe.
- **Des gagnants à égalité** : l'album montre une carte par récompense.
- **Réserver le duo au jungle et au mid**, comme la maquette : les trois autres rôles ne
  pourraient jamais la gagner.
- **Dix matchs ensemble pour un duo** : dans la démonstration, aucune paire n'y arrive ;
  avec cinq, 40 paires. Mais la moitié sont à égalité en tête, car une équipe qui joue
  toujours ensemble donne dix duos au même winrate. D'où le départage par les notes.
- **Figer les gagnants à la clôture** : ils finiraient par contredire les notes affichées
  à côté.

## Conséquences

- Avec 5 matchs, un duo à 5 victoires sur 5 passe devant un duo à 18 sur 20. Si cela
  arrive et choque, on relève le minimum.
- Un joueur dont la note démarre au plancher de 60 a pu progresser plus que ce que
  l'album montre (anomalie A2, question Q5).
- Un joueur qui n'a joué que des matchs hors saison n'a pas de saison passée.
- L'accueil départage les titres de MVP par le pseudo seul et cache les archivés. À
  égalité, il peut nommer un autre joueur que l'aperçu de l'album : #107 devra les accorder.
- #90 n'a besoin d'aucune saisie nouvelle : tout se calcule avec les faits (matchs,
  performances, publications, MVP) et les projections existantes.
