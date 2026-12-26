# 0067 — L'heure de début est une heure de Paris, à côté de la date

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Amende** : [0035](0035-editions-saisies-par-l-admin.md) (une modification remplace tout ce que l'admin saisit)

## Contexte

Une édition a une date, mais pas d'heure : un joueur ne sait pas quand se connecter (#227). Il
faut une heure facultative, sans effet sur le statut (ADR 0013), les inscriptions ni les notes.
Un match à venir range son coup d'envoi comme un instant (`timestamptz`, ADR 0062) ; une
édition, elle, a déjà une date, dont tout dépend.

## Décision

L'heure se range telle que l'admin la saisit : une heure de Paris (`editions.start_time`, de type
`time`), à côté de la date. L'instant n'est pas enregistré : le site le déduit au moment
d'afficher, par `parisInstant`, qui connaît l'heure d'été et l'heure d'hiver.

Une commande qui **ne parle pas** de l'heure la laisse comme elle est ; `null` la retire.

## Options écartées

- **Un instant, comme les matchs à venir** : la date serait écrite deux fois, et les deux
  pourraient se contredire. Corriger la date demanderait de recalculer l'instant.
- **Remplacer la date par un instant** : le statut, les inscriptions et l'ordre des notes en
  dépendent, et la plupart des éditions passées n'ont pas d'heure.
- **Rendre l'heure obligatoire dans la commande** : une page ouverte avant la mise en ligne
  ne pourrait plus enregistrer une édition.

## Conséquences

- Changer la date garde l'heure : « 21:00 » reste 21:00 à Paris, été comme hiver.
- Trier des éditions par instant, en SQL, demanderait une conversion. Rien n'en a besoin : à
  date égale, l'ordre des éditions ne change pas.
- Le site cache le champ tant que la base n'a pas la colonne. Les fonctions se mettent en ligne
  avant la migration ([mise en ligne](../operations/mise-en-ligne.md)).
