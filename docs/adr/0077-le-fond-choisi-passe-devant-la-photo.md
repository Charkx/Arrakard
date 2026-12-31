# 0077 — Le fond choisi passe devant la photo en plein cadre

- **Statut** : Accepté (Charly, le 2026-12-29) ; complété le 2026-12-31 (la fenêtre)
- **Date** : 2026-12-29
- **Précise** : [0055](0055-personnaliser-sa-carte-par-une-commande.md) (le fond d'une carte) et [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (les couleurs de la carte)

## Contexte

L'ADR 0072 donne à un Élite sa photo en plein cadre. L'ADR 0055 lui permet de choisir un fond, et
demande justement le palier Élite. Les deux occupent la même place : une photo en plein cadre
cacherait toujours le fond choisi, et ce réglage ne servirait plus à rien. La maquette ne montre pas
ce cas.

## Décision

- **Sans fond choisi**, un Élite qui a une photo la voit en plein cadre.
- **Avec un fond choisi**, la carte montre ce fond, et la photo reprend sa place dans l'hexagone,
  comme aux autres paliers. Retirer le fond ramène la photo en plein cadre.
- **Le voile posé sur la photo est plus sombre que celui de la maquette**, derrière la note et le
  titre. Sur une photo blanche, le sien donnait un contraste de 1,7 pour la note et 1,5 pour le
  titre ; il faut 3 pour de très grands chiffres et 4,5 pour un texte. Un test le vérifie.

## Options écartées

- **La photo toujours devant** : le choix d'un fond n'aurait plus d'effet pour qui a une photo.
- **Le fond en transparence sur la photo** : ni l'un ni l'autre ne se reconnaît, et la lisibilité du
  texte dépendrait de chaque photo.
- **Un réglage de plus, « photo ou fond »** : le fond suffit à le dire.

## Conséquences

- Un Élite qui avait déjà choisi un fond ne voit pas sa photo en plein cadre tant qu'il le garde.
- Dans le panneau « Personnaliser », l'aperçu montre l'effet avant d'enregistrer.

> **Complété le 2026-12-31** (#290) : une fenêtre a remplacé ce panneau. L'aperçu y est sur ordinateur, pas
> sur téléphone ([ADR 0055](0055-personnaliser-sa-carte-par-une-commande.md)).
