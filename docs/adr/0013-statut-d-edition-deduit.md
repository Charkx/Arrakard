# 0013 — Déduire le statut d'une édition

- **Statut** : Accepté ; amendé le 2026-12-26 (saison clôturée)
- **Date** : 2026-11-11

## Contexte

La v1 a un statut saisi (`upcoming`, `ongoing`, `completed`), parfois périmé :
une LAN externe passée y est encore « en cours » (anomalie M7 de la
[migration](../domain/migration-spec.md)). La v2 n'a pas de statut, alors que
les inscriptions (J3) et l'accueil (V7) doivent savoir qu'une édition est à
venir.

Le principe est décidé : le statut se déduit, il ne se saisit pas (question
Q9, tranchée le 2026-11-11). La règle approuvée ce jour-là était : date future
→ à venir ; matchs importés → terminée ; événement externe → terminé une fois
sa date passée.

Cette règle a un défaut. Une ligue dure plusieurs semaines, et sa fin dépend
de l'agenda des équipes : elle serait « terminée » dès sa première journée.
Elle doit aussi tenir compte des publications
([ADR 0012](0012-publier-les-resultats.md)). Cet ADR fixe la règle
corrigée, validée par Charly le 2026-11-19.

## Décision

Le statut d'une édition (`EditionStatus`) n'est **jamais saisi**. Il se déduit
des faits :

- **à venir** : sa date est dans le futur et rien n'est publié ;
- **terminée** dans l'un de ces cas :
  - son match final est publié ;
  - c'est une soirée In House dont des résultats sont publiés, et sa date est
    passée ;
  - c'est un événement externe, et sa date est passée ;
  - un admin l'a **clôturée** ;
- **en cours** dans tous les autres cas.

La **clôture** est un fait daté, posé par une commande. Elle sert quand les
faits ne suffisent pas : une ligue sans finale, un tournoi interrompu.

La règle exacte s'écrit en tests dans le domaine.

## Options écartées

- **Un statut saisi, mis à jour par les commandes** : il peut être périmé,
  comme en v1.
- **« Terminée » dès que des matchs existent** (règle approuvée le
  2026-11-11) : une ligue serait terminée dès sa première journée.
- **Clôturer à la main les événements externes** (proposition écrite de la
  question Q9) : c'est un geste de plus, qu'on oublie. L'anomalie M7 est
  justement une LAN externe jamais clôturée.

## Conséquences

- Aucun statut à tenir à jour. Les inscriptions et l'accueil lisent le statut
  déduit.
- Le statut dépend de la date du jour. Il ne peut donc pas être calculé une
  fois pour toutes à l'écriture, comme les autres projections
  ([ADR 0003](0003-faits-et-projections.md)) : il se calcule au moment où on
  le lit. C'est une exception assumée, limitée à une comparaison de dates. Où
  ce calcul a lieu se décide dans le ticket du statut.
- La migration ne reprend pas `editions.status`. Une édition `completed` en
  v1 reçoit une clôture, pour rester terminée même sans match final repéré.
  Les autres statuts v1 sont ignorés.
- Un statut « terminée » n'interdit pas d'écrire : on peut encore publier un
  match oublié ou corriger un résultat.

> **Complété par [0027](0027-statut-calcule-a-l-affichage.md).** Le statut se
> calcule à l'affichage, au jour de Paris, par la fonction du domaine ; il
> n'est pas stocké.

> **Amendé le 2026-12-26 : une saison clôturée termine ses éditions.** Une ligue sans finale
> restait « en cours » des mois après la fin de sa saison, tant qu'un admin ne la clôturait pas.
> Or une saison clôturée ne reçoit plus de match ([ADR 0032](0032-une-saison-close-ne-recoit-plus-de-match.md)).
> Un cas de plus rend donc une édition **terminée** : **sa saison est clôturée**.
>
> - **Sans exception**, comme la clôture d'édition : avec ou sans match, même à une date future,
>   et même un événement externe. Une édition d'une saison clôturée ne change plus ni de date
>   ni de saison : ce qui doit encore se jouer se rattache ailleurs avant la clôture.
> - **Rien n'est écrit** : l'édition ne reçoit pas de date de clôture, et une édition sans finale
>   n'a pas de vainqueur.
> - **La saison active et le hors-saison** gardent la règle ci-dessus.
> - **Les badges ne changent pas.** Seule une édition à venir n'en donne pas encore
>   ([ADR 0061](0061-les-badges-sont-une-projection-par-edition.md)). Celle d'une saison clôturée,
>   à la date future, est terminée, mais ses badges attendent toujours le jour dit : personne n'y
>   est encore venu.
> - Écarté : **clôturer les éditions en même temps que la saison**. Ce serait écrire ce qui se
>   déduit, et les saisons déjà clôturées demanderaient une reprise.
