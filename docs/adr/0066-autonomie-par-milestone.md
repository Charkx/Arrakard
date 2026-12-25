# 0066 — L'autonomie se donne milestone par milestone, sans mode Ensemble

- **Statut** : Proposé
- **Date** : 2026-12-25
- **Amende** : [0010](0010-travailler-avec-un-agent.md) (le mode Ensemble et l'évaluation de fin de phase), [0043](0043-l-agent-seul-jusqu-a-la-bascule.md) (la durée de l'autonomie, le modèle selon le mode), [0051](0051-autonomie-sur-les-lots-de-la-maquette.md) (la pause toutes les cinq PR)

## Contexte

L'autonomie de l'agent valait « jusqu'à la bascule », puis « jusqu'à la fin du lot 3 ».
La bascule n'aura pas lieu (ADR 0065), le lot 3 se termine, et Charly a déjà étendu
l'accord à la première vague de l'audit. Chaque extension demandait un nouvel ADR.

D'autres règles n'ont pas tenu à l'usage :

- la pause toutes les cinq PR a été repoussée plusieurs lots de suite : dix PR sont
  parfois fusionnées en un jour ;
- le mode Ensemble ne sert plus : tous les tickets se font en Délégué depuis le
  2026-11-22 ;
- le bilan de fin de tranche n'a jamais été écrit, et les tranches sont finies.

## Décision

- **Charly donne l'autonomie milestone par milestone**, par une ligne datée qu'il écrit
  lui-même dans la description de la milestone, sur GitHub. Sans cette ligne, les trois
  portes de l'ADR 0010 restent à lui. Les accords déjà donnés, pour les lots 1 à 3 et
  « Audit — vague 1 », s'écrivent de la même façon.
- **Une pause par milestone** remplace la pause toutes les cinq PR : à la fin, Charly
  explique une PR avec ses mots.
- **Le mode Ensemble disparaît.** Restent Délégué et Outillage.
- **Plus de bilan de tranche.** Ce qui gêne devient un ticket ou un changement de règle,
  au moment où on le voit.

Le modèle et l'effort suivent toujours le mode, sans la ligne Ensemble. Les arrêts
obligatoires restent, avec deux précisions : un secret, et la suppression de ce que git ne
garde pas. Le détail est dans
[`docs/contributing.md`](../contributing.md#travailler-avec-un-agent).

## Options écartées

- **Une autonomie permanente** : plus simple, mais Charly ne déciderait plus jamais de ce
  que l'agent fait seul.
- **Rendre les trois portes à Charly** : c'était prévu à la fin du lot 3. Trop lent pour
  des tickets déjà écrits et validés un par un.
- **Garder la pause toutes les cinq PR** : une règle toujours repoussée n'aide personne.

## Conséquences

- L'accord se lit au même endroit que les tickets qu'il couvre, et une nouvelle milestone
  ne demande pas d'ADR.
- L'accord n'est plus dans un fichier relu en PR, mais dans un champ que l'agent pourrait
  modifier techniquement. C'est une protection plus faible : seule la règle l'en empêche.
- `gh pr merge` reste autorisé dans `.claude/settings.json`, alors que l'ADR 0043
  prévoyait de le retirer. Hors autonomie, seule la règle retient l'agent de fusionner.
- Charly n'écrit plus de code avec l'agent par défaut. Il apprend en relisant et en
  expliquant. C'est moins formateur que le ping-pong, et accepté.
