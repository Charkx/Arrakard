# 0069 — Une saison clôturée termine ses éditions

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Amende** : [0013](0013-statut-d-edition-deduit.md) (un cas de plus rend une édition « terminée »)

## Contexte

Une ligue sans finale restait « en cours » des mois après la fin de sa saison, tant qu'un admin
ne la clôturait pas (#259). Or une saison clôturée ne reçoit plus de match
([ADR 0032](0032-une-saison-close-ne-recoit-plus-de-match.md)) : rien ne peut plus s'y jouer.

## Décision

Une édition est aussi **terminée** quand **sa saison est clôturée**, sans exception : avec ou sans
match, même à une date future, et même un événement externe. La règle reste déduite, jamais
saisie, et vit au même endroit (`editionStatus`). La saison active et le hors-saison gardent la
règle de l'ADR 0013.

## Options écartées

- **Clôturer les éditions en même temps que la saison** : ce serait écrire ce qui se déduit, et les
  saisons déjà clôturées demanderaient une reprise.
- **Garder « à venir » une édition à la date future** : une édition d'une saison clôturée ne change
  plus ni de date ni de saison, et ne recevra jamais de match.

## Conséquences

- Une ancienne ligue quitte « En cours » sans geste d'un admin. Sans finale, elle n'a pas de
  vainqueur, et elle ne reçoit pas de date de clôture.
- Ce qui doit encore se jouer se rattache ailleurs **avant** la clôture de la saison. Une LAN
  externe future oubliée dans la saison n'est plus annoncée.
- Sur la page d'une ligue, les matchs à venir restés sans décision ne s'affichent plus, comme
  pour toute édition terminée.
- **Les badges ne changent pas** ([ADR 0061](0061-les-badges-sont-une-projection-par-edition.md)) :
  ceux d'une édition à la date future attendent toujours le jour dit, car personne n'y est encore
  venu.
