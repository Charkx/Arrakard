# Arrakard

v2 de la plateforme de la communauté esport Arrakis (League of Legends). Charly
y travaille seul et apprend l'architecture et le TDD avec ce projet. Ce fichier
donne les règles ; le détail est dans les docs, qu'il ne recopie pas.

## À lire avant d'agir

1. [Glossaire](docs/domain/glossary.md), **en premier** : un mot = une
   définition, et la colonne « Code » donne le seul identifiant à utiliser.
2. [Contribuer](docs/contributing.md) : cycle TDD, conventions, définition de
   « terminé », rituels de travail avec un agent.
3. [ADR](docs/adr/README.md) : pourquoi l'architecture est ce qu'elle est. Lire
   ceux de la zone touchée, et signaler toute contradiction au lieu de passer
   outre.

Le reste (vision, cas d'usage, specs, modèle de données, questions ouvertes) est
listé dans le [README](README.md#documentation).

## Principes

1. **Les faits sont la vérité, tout le reste se recalcule** (ADR 0003).
2. **Le serveur décide** : le navigateur affiche et envoie des commandes, il ne
   calcule jamais une valeur qu'il enregistre ensuite.
3. **Le domaine est pur** : `backend/src/domain`, sans dépendance, écrit en TDD.
4. **Chaque décision structurante est écrite** dans un ADR, avec son pourquoi.
5. **Simple tant que les chiffres le permettent** : ~400 matchs, 260 joueurs.

## Commandes

```bash
pnpm check                              # lint, format, types, tests et couverture (= CI)
pnpm db:start && pnpm test:db          # base et API locales : droits, écriture, lecture (= CI)
pnpm --filter @arrakis/backend test:watch
```

**Sur le Mac, l'agent ne lance que les tests des fichiers touchés**, sans Docker si
possible : le contrôle complet le fait saturer. `pnpm check`, `pnpm test:db` et les
captures tournent en CI, sur la PR. **Ne pas dire que c'est fini avant que la CI soit
verte**, et montrer son résultat. Pour les lancer en local, demander à Charly.

## Conventions

- **Langues** : code en anglais ; docs, noms de tests, commits et PR en français.
- **Commits** : Conventional Commits (`feat(domain): …`, `docs(adr): …`).
- **ADR** : un choix structurant = un ADR dans la même PR, écrit depuis
  `docs/adr/template.md` et ajouté à l'index.
- **Vocabulaire** : un terme métier absent ou ambigu se règle dans le glossaire
  avant d'écrire le code.

## Règles absolues

- **Fichiers interdits.** Ne jamais lire, afficher ni commiter `.env*`,
  `*.local.json`, `*.export.json`, `localStorage_export.json`, ni aucune donnée
  réelle de joueur. Vaut aussi pour la v1 (`../arrakis-cards`) et pour le shell
  (`cat`, `grep`, scripts). Seule exception, au commit : un `.env.example` sans
  secret.
- **Jamais de travail sur `main`** : une branche, une PR, pas de push forcé. Charly
  fusionne lui-même, sauf dans une milestone où il a donné l'autonomie (« L'autonomie,
  milestone par milestone », dans `docs/contributing.md`).
- **Pas de nouvelle dépendance** sans demander.
- **Aucune mention de Claude** dans les commits ni les PR : ni `Co-Authored-By`,
  ni « Generated with ».
- **Répondre en français.**

## Travailler avec Charly

La méthode est dans `docs/contributing.md`, section « Travailler avec un agent ». **La
lire avant tout travail** : les trois portes, l'autonomie, quand s'arrêter, la revue.
En plus :

- Expliquer quoi, pourquoi et comment, **en mots simples**, et signaler ce qu'il peut
  faire lui-même (« à toi »).
- Préférer le code simple et nommer les concepts nouveaux.
- Les skills du projet : [présentation](.claude/skills/README.md).
