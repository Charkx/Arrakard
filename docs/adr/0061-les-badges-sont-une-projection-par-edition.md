# 0061 — Les badges : les règles de la v1, une ligne par édition

- **Statut** : Accepté ; précise [0003](0003-faits-et-projections.md) et applique [0027](0027-statut-calcule-a-l-affichage.md) ; amendé le 2026-12-29 par [0073](0073-champion-pour-un-tournoi-gagne.md) (qui gagne « Champion ») ; complété par [0078](0078-les-badges-affiches-sur-une-carte.md) (les badges d'une carte) ; précisé par [0081](0081-l-histoire-d-un-joueur-a-la-lecture.md) (ce qui peut se calculer à la lecture) ; complété le 2026-12-31 (les trophées deviennent une section)
- **Date** : 2026-12-25

## Contexte

La v1 calcule trente badges dans le navigateur, à chaque affichage. L'onglet
« Trophées » du profil (#117) doit les reprendre et dire d'où vient chacun : quelle
édition, à quelle date, LAN comprises. Charly a décidé de garder ceux de la v1, sauf
« MVP de la Saison ». Aucun badge ni aucune règle n'est inventé ici.

## Décision

1. **Un badge est une projection.** Le domaine les calcule tous (`projectBadges`), le
   recalcul les écrit dans `player_badges`, le site les affiche.
2. **Une ligne par joueur, par badge et par édition**, avec le nombre de fois. « Bourreau
   ×3 » est la somme de ses lignes ; son origine, c'est leurs éditions. Un badge de
   carrière (« 10 éditions ») vient de l'édition où le seuil est atteint, et ne se gagne
   qu'une fois.
3. **Trois portées**, celles de la v1 :
   - **toute édition**, événements externes compris (« Champion » : ceux-là seulement) ;
   - **tout match publié**, quel que soit le type d'édition ;
   - **la soirée** : les In House et les tournois seulement, avec au moins un match publié.
4. **Tous les joueurs à égalité gagnent le badge.** Vainqueur IH, Podium et Back-to-Back se
   lisent donc aux points : les kills, qui départagent le classement affiché, n'y font rien.
5. **Une édition à venir ne donne rien.** Le domaine ne connaît pas la date du jour : il
   compte déjà ses participants saisis. La vue `player_badges_view` donne les faits du statut
   de l'édition, et le site écarte ses badges jusqu'au jour dit, avec `editionStatus`
   ([ADR 0027](0027-statut-calcule-a-l-affichage.md)). Une édition archivée ne donne rien non plus.
6. **« Pas lu » n'est pas « aucun ».** Sans la vue, ou sans aucun badge pour un joueur qui a
   joué (il a au moins « Présent »), l'onglet dit que les trophées ne sont pas disponibles.

   > **Complété le 2026-12-31** (#290) : la page d'un joueur n'a plus d'onglets. Les trophées y sont une
   > section, avec les mêmes règles ; un ancien lien `?tab=…` ouvre la page, sans plus.

### Les 29 règles

| Badge (`BadgeKind`)             | Identifiant v1    | Rareté     | Portée      | Qui le gagne                                                                            |
| ------------------------------- | ----------------- | ---------- | ----------- | --------------------------------------------------------------------------------------- |
| Vainqueur IH (`winner`)         | `ih_winner`       | Légendaire | Soirée      | Le plus de points au classement de soirée.                                              |
| Champion (`champion`)           | `ih_champion`     | Légendaire | Év. externe | Les participants d'une LAN externe ou d'un événement externe déclaré gagné par Arrakis. |
| Back-to-Back (`backToBack`)     | `ih_backtoback`   | Légendaire | In House    | Vainqueur de deux In House jouées de suite ; il vient de la seconde.                    |
| Triple Couronne (`tripleCrown`) | `ih_triple_crown` | Légendaire | Soirée      | Bourreau, Stratège et Forteresse de la même soirée.                                     |
| MVP soirée (`eventMvp`)         | `ih_mvp`          | Épique     | Soirée      | Le MVP de soirée désigné.                                                               |
| Sans Faille (`flawless`)        | `ih_perfect`      | Épique     | Soirée      | Chaque match fini sans mourir, avec au moins un kill ou une assist.                     |
| Carnage (`carnage`)             | `ih_carnage`      | Épique     | Soirée      | Le plus de kills sur un match.                                                          |
| Invaincu (`unbeaten`)           | `ih_unbeaten`     | Épique     | Soirée      | Aucune défaite, sur deux matchs au moins.                                               |
| Intraitable (`untouchable`)     | `ih_invincible`   | Épique     | Soirée      | Aucune mort, sur deux matchs au moins.                                                  |
| Finaliste (`finalist`)          | `ih_finalist`     | Épique     | Tout match  | Les dix joueurs d'une finale, une fois par finale.                                      |
| Globe-trotter (`globetrotter`)  | `ih_globetrotter` | Épique     | Toute éd.   | Sa 3e LAN ou son 3e événement externe.                                                  |
| Chirurgien (`surgeon`)          | `ih_surgeon`      | Rare       | Soirée      | Le meilleur KDA sur un match.                                                           |
| Bourreau (`executioner`)        | `ih_kills`        | Rare       | Soirée      | Le plus de kills au total.                                                              |
| Forteresse (`fortress`)         | `ih_wall`         | Rare       | Soirée      | Le moins de morts au total.                                                             |
| Régularité (`steady`)           | `ih_steady`       | Rare       | Soirée      | La meilleure moyenne des KDA de chaque match.                                           |
| Magnat (`tycoon`)               | `ih_magnat`       | Rare       | Soirée      | Le plus d'or par minute sur un match dont la durée est connue.                          |
| Éclair (`blitz`)                | `ih_eclair`       | Rare       | Soirée      | Les gagnants du match le plus court.                                                    |
| Marathonien (`marathoner`)      | `ih_marathon`     | Rare       | Soirée      | Les dix joueurs du match le plus long.                                                  |
| Altruiste (`altruist`)          | `ih_altruist`     | Rare       | Soirée      | Le plus d'assists sur un match.                                                         |
| Série (`streak`)                | `ih_streak`       | Rare       | Soirée      | Trois victoires de suite ; une fois par soirée.                                         |
| Spécialiste (`specialist`)      | `ih_specialist`   | Rare       | Tout match  | Son 5e match sur un même champion ; une fois.                                           |
| Caméléon (`chameleon`)          | `ih_cameleon`     | Rare       | Tout match  | Son 3e rôle différent ; une fois.                                                       |
| Vétéran (`veteran`)             | `ih_veteran`      | Rare       | Toute éd.   | Sa 10e édition.                                                                         |
| En LAN (`lan`)                  | `ih_lan`          | Rare       | Toute éd.   | Chaque LAN, LAN externe ou événement externe où il est venu.                            |
| Stratège (`playmaker`)          | `ih_playmaker`    | Commun     | Soirée      | Le plus d'assists au total.                                                             |
| Homme du Match (`matchMvp`)     | `ih_match_mvp`    | Commun     | Tout match  | Le MVP de chaque match.                                                                 |
| Forçat (`workhorse`)            | `ih_workhorse`    | Commun     | Soirée      | Le plus de matchs joués.                                                                |
| Podium (`podium`)               | `ih_podium`       | Commun     | Soirée      | Les trois premiers du classement de soirée, et ceux qui ont autant de points que le 3e. |
| Présent (`attendee`)            | `ih_present`      | Commun     | Toute éd.   | Chaque édition où il a joué, ou dont il est un participant saisi.                       |

### Ce qui diffère de la v1

- **Finaliste** : une finale en plusieurs manches compte une fois
  ([ADR 0047](0047-la-finale-se-marque-a-la-saisie.md)). La v1 comptait chaque match.
- **Éclair, Marathonien** comparent les durées à la seconde près.
- **Magnat** : l'or par minute est recalculé depuis l'or et la durée exacte. La v1 lisait une
  valeur enregistrée. Sans durée connue, le match ne donne rien.
- **Champion** : la v1 acceptait une victoire déclarée sur tout type d'édition. Le serveur ne
  l'accepte plus que sur un événement externe, LAN externe comprise. La reprise des données
  recopie pourtant la valeur de la v1 sans regarder le type : une ancienne édition d'un autre
  type qui la porterait garderait son badge, comme en v1. Le texte du site dit comment le
  gagner aujourd'hui.
- **Vétéran, Globe-trotter** : les éditions se comptent par date. Si le seuil est atteint par
  une édition à venir, le badge attend le jour dit, même si une édition plus tardive, déjà
  clôturée, aurait suffi. Cas rare : il faut clôturer une édition avant sa date.

## Options écartées

- **Recopier « MVP de la Saison »** : Charly l'a écarté ; le « Roi des MVP » de l'album
  ([ADR 0058](0058-les-recompenses-de-saison.md)) dit déjà la même chose.
- **Calculer dans le navigateur, comme en v1** : contraire à l'ADR 0003.
- **Une ligne par match gagné** : plus précis, mais le ticket demande l'édition et la date,
  et un badge de soirée n'a pas de match.
- **Une seule ligne par badge, avec un total** : on ne saurait plus d'où il vient.
- **Cacher les éditions à venir dans la vue SQL** : la règle du statut existerait en deux
  endroits, ce qu'écarte l'ADR 0027.
- **Donner la date du jour au domaine** : un badge de participation n'apparaîtrait qu'au
  prochain recalcul après l'événement, au lieu du jour même.

## Conséquences

- Corriger un match, un participant ou une fusion de profils refait les badges, sans code
  en plus.
- La migration `20261225110000` part **avant** les fonctions, sinon tout recalcul échoue.
  La table reste vide jusqu'à la première commande qui recalcule ; d'ici là, l'onglet dit
  « pas disponibles ». Un joueur qui n'a jamais joué, seulement participant d'un événement
  externe, lit pendant ce temps qu'il n'a aucun badge.
- Un badge peut changer de main après une correction : il n'est jamais acquis.
- « Régularité » est la seule moyenne de KDA par match du projet (glossaire, « KDA »).
- Une règle de plus demande une migration, pour la liste fermée de la colonne `kind`.
- Hors de ce ticket : les badges sur la carte (`selected_badges`,
  [ADR 0055](0055-personnaliser-sa-carte-par-une-commande.md)), dont les valeurs reprises
  sont les identifiants v1 du tableau ; dans le récap
  ([ADR 0044](0044-le-recap-est-une-projection-publique.md)) et dans l'aperçu
  ([ADR 0042](0042-l-apercu-se-lit-par-une-edge-function.md)).
