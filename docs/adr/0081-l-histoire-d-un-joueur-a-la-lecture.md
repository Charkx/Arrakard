# 0081 — L'histoire d'un joueur se calcule à la lecture

- **Statut** : Accepté ; précise [0003](0003-faits-et-projections.md) et [0061](0061-les-badges-sont-une-projection-par-edition.md) ; amendé par [0085](0085-comparer-deux-joueurs-a-la-lecture.md) (quand un élément devient une projection) ; complété le 2026-12-31 (les moyennes par partie, la comparaison au rôle, le palier et le lien d'une rencontre, un joueur sans saison, l'histoire derrière la fenêtre)
- **Date** : 2026-12-30

## Contexte

La page d'un joueur raconte tout son parcours (#290) : ses titres, l'équipe et les coéquipiers de
chaque saison, ses moments forts, ses records, ceux qu'il a croisés. Aucun de ces éléments n'est
enregistré ; tous se déduisent des matchs publiés.

Il faut dire où ils se calculent. L'[ADR 0061](0061-les-badges-sont-une-projection-par-edition.md) a
refusé de calculer les badges dans le navigateur, au nom de l'ADR 0003. D'autres décisions acceptent
un calcul à la lecture : le statut d'une édition ([0027](0027-statut-calcule-a-l-affichage.md)), les
séries des anciens matchs ([0074](0074-les-series-en-bo1-bo3-et-bo5.md)), les badges affichés
([0078](0078-les-badges-affiches-sur-une-carte.md)).

Un joueur très présent a une centaine de parties, soit un millier de lignes avec les dix joueurs de
chacune.

## Décision

**Des fonctions pures du domaine (`backend/src/domain/player-story/`) calculent l'histoire d'un joueur
quand sa page s'ouvre. Rien n'est enregistré.**

### Pourquoi pas comme les badges

|                        | Les badges                                                                    | L'histoire d'un joueur                             |
| ---------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------- |
| Ce qu'il faut lire     | Tous les joueurs de chaque soirée, l'or, le barème                            | Les matchs du joueur, déjà lus pour son historique |
| Qui s'en sert          | La page, les cartes, et le serveur, qui refuse un badge que le joueur n'a pas | Sa page seulement                                  |
| Une décision en dépend | Oui                                                                           | Non                                                |

L'ADR 0003 veut éviter deux choses : une valeur calculée par le navigateur puis enregistrée, et une
règle écrite loin du domaine testé. Ici, rien ne s'enregistre, et la règle est dans le domaine. **Le
jour où une commande ou une autre page en dépend, l'élément devient une projection**, avec la même
fonction. La note, le palier et les badges restent des projections : cette page les lit.

### Les règles

1. **Un titre gagné est une finale gagnée** (Charly, le 2026-12-30) : ligue, tournoi, LAN ou In House,
   et un événement externe déclaré gagné. Un match joué pour l'équipe suffit, comme pour « Champion »
   ([ADR 0073](0073-champion-pour-un-tournoi-gagne.md)). Le badge, lui, ne change pas. Une In House
   sans finale marquée n'en donne pas : le plus de points n'est pas une finale.
2. **L'équipe d'une saison passée se déduit des matchs** de ligue et de tournoi : la plus jouée, et à
   égalité la dernière. Dans la saison active, c'est celle d'aujourd'hui, comme sur la carte : un
   joueur qui a quitté son équipe n'en a plus. **Ses coéquipiers** sont ceux des matchs joués pour
   elle. S'il n'en a joué aucun (seulement des In House ou des LAN, ou un transfert tout récent), ce
   sont ceux avec qui il a le plus joué dans la saison, comme pour un joueur sans équipe. Le résultat
   dit lequel des deux cas s'applique (`playedFor`) : la page ne présente jamais des partenaires d'un
   soir comme les coéquipiers de son équipe.
3. **« En face », c'est l'adversaire direct** : le joueur du même rôle, dans ce match.
4. **Un moment par match.** Un record déjà montré par son match est passé, plutôt que de présenter le
   deuxième comme le premier. Sous cinq parties, le tout premier match peut aussi être un record. À
   égalité, le premier match garde le record.
5. **Les records et la moyenne du rôle demandent cinq parties** dans la saison, comme le classement.
   À égalité, la première saison garde le record. Un joueur seul classé à son rôle n'a pas de moyenne :
   il se comparerait à lui-même.
6. **La moyenne du rôle laisse de côté les joueurs archivés ; le rang d'une saison les garde.** La
   moyenne situe un joueur parmi ceux que montre le classement affiché, sans les archivés. Le rang est
   celui du classement de la saison (`rankSeason`) : l'archivage dit qu'un joueur ne joue plus, pas
   qu'il n'a pas gagné ([ADR 0058](0058-les-recompenses-de-saison.md)).

### Les faits qui manquent

| Ce que montre la maquette                | Ce que la base sait                            | Le choix                                                              |
| ---------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| L'équipe d'une saison de la v1           | Un seul passage par joueur, à une date estimée | La déduire des matchs (règle 2)                                       |
| Le titre et le fond d'une ancienne carte | Seulement ceux d'aujourd'hui                   | Ne pas les montrer, comme dans l'album                                |
| Une ancienne In House gagnée             | Rien, si sa finale n'est pas marquée           | Pas de titre ; un admin peut marquer la finale en corrigeant le match |

## Options écartées

- **Une projection de plus** : une migration et plusieurs tables, écrites pour tous les joueurs à chaque
  commande, pour une seule page.
- **Une vue SQL** : les règles seraient écrites en SQL, loin du domaine testé (ADR 0003).
- **Lire les passages pour une saison passée** : ceux de la v1 donneraient une équipe fausse, sans que
  rien ne le signale.

## Conséquences

- Aucune migration, aucun recalcul : une correction de match se voit au prochain chargement.
- La page lit plus de lignes : les dix joueurs de chacun de ses matchs, page par page au-delà de 1 000.

  > **Complément du 2026-12-30.** La page lit tous les matchs de ses éditions, pas seulement les siens :
  > un titre demande la finale, et un remplaçant peut en être absent. Lire à part ses matchs et les
  > finales ferait deux lectures, et mettrait une centaine d'identifiants dans l'adresse. Seuls les dix
  > joueurs de ses matchs sont gardés.

- Un match annulé ou un forfait n'a pas de performance : il ne donne ni titre, ni rencontre, ni
  victoire ([ADR 0064](0064-match-annule-et-forfait.md)).
- Après une fusion, les matchs du profil absorbé comptent pour le profil conservé, sans code en plus.
- Un joueur archivé reste dans les rencontres : elles ont eu lieu. La page le nomme sans lien.
- Un coéquipier de la saison peut avoir changé d'équipe depuis.
- Un joueur transféré qui n'a pas encore joué pour sa nouvelle équipe voit ses partenaires de la saison,
  souvent ceux de l'ancienne, sans le nom de la nouvelle.
- Une grande finale publiée à 1–0 donne déjà un titre, comme elle donne déjà un vainqueur
  ([ADR 0074](0074-les-series-en-bo1-bo3-et-bo5.md)).
- « La plus belle partie » manque encore aux moments : sa règle arrive avec les exploits d'une édition
  (#292), et la page la reprendra au lieu de la réécrire.

> **Complément du 2026-12-31** (#290) : « La plus belle partie » est maintenant un moment. Elle passe
> après le titre et le tout premier match, avant les autres records. Sa règle est celle des exploits
> d'une édition (`gameScore`) : le meilleur KDA, compté moitié moins dans une défaite.
>
> Le titre à côté de la carte est le **chapitre** du joueur (`seasonChapter`, `careerChapter`), calculé
> lui aussi à la lecture. « Une soirée avec Arrakis » demande un seul événement, hors ligue, et non
> moins de cinq parties comme la maquette : deux soirées d'une partie n'en font pas une. Si les badges ne
> se lisent pas, un événement externe peut manquer : la page garde alors « Toute son histoire » et compte
> les parties au lieu des événements.

> **Complété le 2026-12-31** (#290) : « Son jeu » remplace l'onglet « Statistiques ». Les **moyennes par
> partie** (`playerAverages`) se calculent aussi à la lecture. L'écart d'une saison se mesure avec celle
> d'avant dans la liste du joueur, qui a pu en manquer une, et entre les deux valeurs affichées. Un or ou
> une durée à zéro ne sont pas connus : la partie ne compte pas dans cette moyenne.
>
> **« Comparé à son rôle »** (`compareToRole`) porte toujours sur une seule saison, pour le joueur comme
> pour la moyenne : celle qu'on regarde, ou sa dernière dans la carrière, que la légende nomme. La
> maquette y mêlait les sous-notes de la dernière saison et le KDA de toute la carrière.

> **Complété le 2026-12-31** (#290) : « À ses côtés » et « En face » montrent les trois **rencontres** les
> plus fréquentes de la saison choisie, ou de toute la carrière. Le palier de quelqu'un est celui de la
> saison montrée (la dernière, pour une carrière) ; s'il n'y a pas de note, son visage reste neutre, plutôt
> que de porter un palier d'une ancienne saison. Son lien, lui, se décide avec tous les classements lus :
> l'archivage est le même dans chacun, celui d'aujourd'hui. Sans note dans aucune de ces saisons, on ne sait
> pas s'il est archivé : il est nommé sans lien. La bannière suit la même règle pour ses coéquipiers.
> _(La règle du lien est remplacée par le complément suivant.)_

> **Complété le 2026-12-31** (#290) : **le lien d'une rencontre ou d'un coéquipier ne vient plus des
> classements.** Il suit la règle des pages Équipe et Événement : la page lit la liste des joueurs archivés
> ou fusionnés (`loadHiddenPlayerIds`), et tous les autres ont leur lien (`profileCheck`). L'ancienne règle
> laissait sans lien un joueur noté seulement dans une saison que celui de la page n'a pas jouée, et tout le
> monde chez un joueur sans saison. Si cette lecture échoue, personne n'a de lien, et la page tient. Le
> palier, lui, reste celui de la saison montrée.
>
> **Un joueur qui n'a joué que hors saison** a aussi son histoire (Charly) : sans carte, elle prend toute la
> largeur. Sa phrase compte ses événements et ses titres, jamais « 0 saison ». « Sa note » dit que seules les
> parties de saison en donnent une. Un événement externe suffit, par ses badges : il n'a pas de match.

> **Complété le 2026-12-31** (#290) : l'histoire d'un joueur reste affichée pendant qu'il personnalise sa
> page. Elle s'effaçait pour laisser la place au panneau ; une fenêtre l'a remplacé
> ([ADR 0055](0055-personnaliser-sa-carte-par-une-commande.md)).
