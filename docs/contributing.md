# Contribuer

## Le cycle TDD

1. **Rouge.** Écrire _un_ test qui exprime _un_ comportement attendu, et le
   voir échouer pour la bonne raison : le comportement n'existe pas encore.
   Une fonction qui n'existe pas encore est un échec valable ; une faute de
   frappe dans le test, non.
2. **Vert.** Écrire le code **le plus simple** qui fait passer ce test, même
   s'il paraît naïf.
3. **Refactor.** Nettoyer le code _et_ les tests, tests au vert à chaque étape.
4. Recommencer avec le comportement suivant.

Choisir le prochain test : du cas le plus simple vers le plus riche (aucune
partie → une partie → plusieurs → cas limites). Les exemples chiffrés de la
[spec de note](domain/rating-spec.md) sont des tests tout prêts.

## Écrire un bon test

- Le nom décrit un **comportement**, en français :
  `« un joueur sans partie a une note de 60 »`, pas `« test computeRating »`.
- Structure **Préparer / Agir / Vérifier**, séparées par une ligne vide.
- Un test vérifie un comportement. Plusieurs `expect` sont permis s'ils
  décrivent le même résultat.
- Les données de test se construisent avec des fabriques (`aPerformance({ kills: 5 })`)
  pour que chaque test ne montre que ce qui compte pour lui.
- Le domaine ne se mocke pas : c'est du code pur, on l'appelle. On ne
  remplace que ce qui touche l'extérieur (base, réseau, horloge).

## Conventions

- **Langue** : code en anglais, docs et noms de tests en français. Les termes
  métier suivent le [glossaire](domain/glossary.md).
- **Commits** : [Conventional Commits](https://www.conventionalcommits.org/fr/)
  (`feat(domain): …`, `test(rating): …`, `docs(adr): …`), rédigés en français
  comme les PR.
- **Branches** : `main` toujours déployable ; une branche courte par sujet,
  fusionnée par PR.
- **PR** : la description commence par `Closes #N`, le mot-clé que GitHub
  reconnaît pour fermer l'issue à la fusion, même dans une PR en français
  (« Ferme #N » ne ferme rien). Une PR sans issue le dit en tête et renvoie à
  la décision qu'elle écrit.
- **Décisions** : un choix structurant = un [ADR](adr/README.md) dans la même PR.
- **Rangement** : par sujet, pas par type. Le code vit dans `src/`, rangé par
  couche puis par sujet métier (`backend/src/domain/rating/`), les commandes une
  par fichier dans `backend/src/application/commands/`. Les tests vivent dans
  `tests/`, qui reprend l'arborescence de `src/` :
  - `tests/unit/` : le miroir de `src/` (`src/domain/rating/rating.ts` se teste
    dans `tests/unit/domain/rating/rating.test.ts`), lancé par `pnpm check` ;
    `tests/unit/api/` fait de même pour `frontend/api/`.
    Trois exceptions, sans fichier source en face : le golden master
    (`tests/unit/domain/golden-master/`, qui vérifie tout le domaine contre la
    v1), les tests des outils de test eux-mêmes (`tests/unit/support/`) et celui des
    règles d'adresses de Vercel (`tests/unit/vercel.test.ts`) ;
  - `tests/integration/` : les tests qui ont besoin de la base locale, lancés par
    `pnpm test:db` ;
  - `frontend/tests/visual/` : les tests dans un vrai navigateur, surtout les captures des pages, sur des
    données inventées (« Regarder les écrans », plus bas) ;
  - `tests/support/` : jeux d'essai, entrepôts en mémoire, suites de contrat, outils des tests.

  Un test importe le code par les imports internes du paquet (`#domain/…`,
  `#application/…`, `#src/…`, `#api/…`) et ses outils par `#support/…`. Le code de `src/`
  n'importe jamais `tests/`.

  Le site se range **par fonctionnalité** : `frontend/src/features/<page>/`
  (classement, profil, édition) contient la page, ses composants, ses données
  et son style. Ce qui sert à plusieurs pages va dans `frontend/src/shared/`
  (composants, i18n, outils), qui ne dépend d'aucune page. La source de données
  (`DataSource`, son contexte React et son implémentation Supabase) est dans
  `frontend/src/data/`. `supabase-source.ts` l'assemble ; les lectures sont dans
  `supabase/`, un fichier par sujet. Un sujet n'en importe pas un autre : ce que
  plusieurs partagent va dans `supabase/common/`. Une page non plus n'importe pas
  une autre. Le lint impose les deux
  ([ADR 0029](adr/0029-le-site-par-fonctionnalite.md)).
  À part, `frontend/api/` contient les fonctions Vercel : chaque fichier y devient une
  adresse publique et n'importe rien
  ([ADR 0057](adr/0057-l-apercu-discord-vient-d-une-fonction-vercel.md)).

- **Edge Functions en local** : le moteur suit les fichiers du back tels qu'à
  son démarrage. Après un changement de branche ou un fichier ajouté au back,
  relancer `supabase stop && pnpm db:start`, sinon les fonctions répondent
  `503`.
- **Base de données** : une migration fusionnée ne se modifie plus. Tout
  changement de schéma est une nouvelle migration, écrite après ses tests
  pgTAP. Une migration qui crée une table lui retire d'abord les droits que
  Supabase accorde par défaut (`revoke all … from anon, authenticated`) : un
  test le vérifie.

## Travailler avec un agent

Le projet se fait seul, avec un agent de code. Les règles que l'agent suit sont
dans [`CLAUDE.md`](../CLAUDE.md). Cette section fixe la méthode : ce qu'on fait
à chaque fois, sans le rediscuter. Son pourquoi est dans
l'[ADR 0010](adr/0010-travailler-avec-un-agent.md).

### Trois portes

L'agent va vite. Ce qui garde le contrôle, ce sont trois décisions qui reviennent
à Charly, hors petite correction :

1. **Le ticket** : quoi construire.
2. **Le plan** : comment le construire.
3. **La fusion** : oui ou non, sur une PR dont la CI est verte.

Entre deux portes, l'agent avance sans nouvelle validation, sur une branche et
jamais sur `main`.

### L'autonomie, milestone par milestone

Charly peut confier les trois portes à l'agent pour **une milestone**
([ADR 0066](adr/0066-autonomie-par-milestone.md)). Il écrit lui-même l'accord dans la
description de la milestone, sur GitHub : « Autonomie : oui, le AAAA-MM-JJ ». L'agent ne
l'écrit jamais. Sans cette ligne, les trois portes restent à Charly. L'accord finit avec
la milestone.

Quand il l'a, l'agent :

- prend les tickets de la milestone dans l'ordre de leurs blocages ;
- fusionne une PR lui-même, seulement quand la CI (`pnpm check`, `pnpm test:db` et les
  captures) et les deux rapports de `revue` sont verts ;
- tranche les choix structurants dans un ADR et les termes dans le glossaire, que
  Charly relit après ;
- construit un écran qui suit sa capture ([liste par ticket](maquette/README.md)) sans autre accord ;
- **fait une pause à la fin de la milestone** : il choisit une PR, et Charly explique
  avec ses mots ce qu'elle fait et pourquoi. Si ça coince, on reprend cette partie du code
  ensemble. La milestone suivante attend cette pause.

### Quand l'agent s'arrête

Toujours, même en autonomie, il demande avant de continuer pour :

- une nouvelle dépendance ;
- les données réelles, un secret, la production ou un service hébergé (Supabase en
  ligne, Discord, Vercel) ;
- un écran que la maquette ne montre pas ;
- un diff qui dépasse nettement la taille annoncée dans le plan ;
- la suppression de ce que git ne garde pas.

Hors autonomie, il demande aussi pour un choix structurant (donc un ADR) et pour un terme
absent du glossaire.

### Deux modes

Chaque ticket porte son mode, fixé au découpage. L'agent écrit dans les deux ; Charly
doit pouvoir dire ce que fait la PR et pourquoi.

| Mode          | Pour quoi                                           | Modèle         | Effort  |
| ------------- | --------------------------------------------------- | -------------- | ------- |
| **Délégué**   | Le produit : domaine, base, fonctions, site. En TDD | intermédiaire  | courant |
| **Outillage** | CI, scripts, configuration, documentation           | le plus rapide | courant |

Sans ticket (un `grill`, un `to-tickets`, un ADR à trancher, une exploration) : le modèle
le plus fort, effort élevé. Quand l'agent demande de trancher, ou qu'un ticket se révèle
épineux, monter d'un cran. Charly règle le modèle et l'effort dans Claude Code, jamais
l'agent.

### Les rituels

1. **Partir d'un ticket.** Hors petite correction, chaque travail part d'une issue
   GitHub dont la liste « Done when » sert de critères d'acceptation. Chaque ligne se
   vérifie par un test ou une action précise. Les
   [milestones](https://github.com/Charkx/Arrakard/milestones) sont le seul découpage du travail à venir.
2. **Le plan d'abord.** Pour tout ce qui dépasse une petite correction, l'agent montre
   son plan et attend la validation avant de toucher au dépôt, sauf en autonomie.
3. **Une revue avant chaque fusion.** L'agent lance `revue` sur chaque PR, joint les deux
   rapports, « Conventions » et « Demande », à la description ou en commentaire, et corrige
   ce qui doit l'être. Un hook
   refuse la fusion s'ils n'y sont pas ([garde-fous](#les-garde-fous)).
4. **Une maquette avant tout changement visuel.** On valide ce qu'on va voir avant
   d'écrire le code qui l'affiche.
5. **Dire ce qui attend Charly.** Une issue ou une PR qui a besoin de lui porte
   l'étiquette `attend-charly`. Elle s'enlève quand il a répondu.
6. **Un handoff avant une longue pause**, ou quand la session approche de sa limite.
   `handoff` note l'état et la prochaine étape dans `.handoff/`, ignoré par git.

### Une PR écrite par l'agent

Pour que la fusion se décide vite et sans risque, l'agent livre :

- une PR petite : un ticket, une branche, ouverte vers `main` ;
- une description en mots simples : ce que ça fait, le « Done when » coché avec sa
  preuve, où regarder en priorité, ce qui n'a pas pu être vérifié ;
- les tests des fichiers touchés verts en local, et la CI verte : elle seule fait le
  contrôle complet, qui sature le Mac de Charly ;
- les deux rapports de `revue`, corrections faites ;
- l'explication de n'importe quelle ligne, sur demande.

### Les skills

Les skills du projet et leur règle de création sont dans
[`.claude/skills/`](../.claude/skills/README.md).

### Les garde-fous

[`.claude/settings.json`](../.claude/settings.json) pose trois protections, de
la plus solide à la plus fragile :

- **Le bac à sable.** Les commandes shell de l'agent ne peuvent pas lire les
  secrets ni les fichiers de données réelles, quel que soit l'outil (`grep`,
  script…). Trois commandes tournent en dehors : `supabase` et `docker`, qui en
  sont exclues, et `gh`, qui n'y fonctionne pas et que l'agent relance hors du
  bac à sable, avec validation. Quelques autres s'y heurtent aussi :
  [Le poste de l'agent](operations/poste-de-l-agent.md).
- **Les lectures interdites.** L'outil de lecture de l'agent refuse ces mêmes
  fichiers.
- **Les commandes interdites.** Le push forcé, le push sur `main` et
  `git diff --no-index` sont refusés d'après le texte de la commande. Ce filtre
  se contourne : il évite les erreurs, il ne protège pas `main`.

S'y ajoutent quatre hooks, des scripts lancés tout seuls à un moment précis. Leur
code et leurs tests sont dans [`tools/agent/`](../tools/agent/), et
`.claude/settings.json` les branche :

- **au démarrage**, `session-start` prépare `pnpm` et affiche l'état du poste ;
- **après une modification**, `after-edit` lance Prettier depuis la racine ;
- **avant un commit ou une PR**, `before-commit` refuse les signatures de l'agent et
  les mentions courantes ;
- **avant une fusion**, `before-merge` refuse une PR sans ses deux rapports de
  `revue`.

Eux aussi évitent les oublis, sans être une protection : l'agent peut modifier
ces scripts, ce qui se voit dans la PR. Les pièges du poste sont dans
[Le poste de l'agent](operations/poste-de-l-agent.md).

La vraie barrière pour `main` est sa protection sur GitHub : une PR et une CI
verte obligatoires, y compris pour l'administrateur du dépôt. Elle n'existe que
si l'administrateur l'a activée dans les réglages du dépôt. Pour le vérifier :

```bash
curl -s https://api.github.com/repos/Charkx/Arrakard/branches/main | jq .protected
```

Tant que la réponse n'est pas `true`, seul le filtre ci-dessus retient un push
direct sur `main`.

## Regarder les écrans

`pnpm screens` ouvre les pages principales dans un vrai navigateur (Playwright), sans
Docker, et range leurs images dans `frontend/screens/`, en 1320 et 390 px. Au premier
usage, et après une montée de version de Playwright, installer son navigateur :

```bash
pnpm --filter @arrakis/frontend exec playwright install chromium
```

La commande échoue si une page plante, reste en chargement, affiche une erreur, défile
horizontalement ou appelle une adresse non prévue. Elle ne juge pas la ressemblance avec la maquette :
**toute PR qui change un écran demande de regarder ses captures** à côté de
`docs/maquette/screens/` ([quelle capture suivre](maquette/README.md)). En CI, elles se téléchargent depuis la page du lancement
(« captures ») ; cette tâche n'est pas obligatoire pour fusionner.

Elle vérifie aussi, sur chaque page, ce qui permet de lire et d'utiliser le site
(`accessibility.ts`) : contraste du texte tel qu'il s'affiche (4,5:1), ordre des titres,
nom de chaque bouton et de chaque champ, taille des zones à toucher. Huit pages sont aussi
parcourues à la touche Tab : le contour du focus doit toujours se voir. Ce contrôle ne remplace ni un essai au lecteur d'écran, ni un vrai téléphone.

`scroll.spec.ts`, à côté, ne prend pas d'images : il ouvre le site à de vraies adresses et
vérifie la hauteur de défilement (lien, Retour, Avancer, onglet, rechargement).

Les données viennent de `frontend/tests/visual/demo-site.ts`. Elles sont inventées et le
restent : le dépôt est public, ses captures aussi. Une nouvelle page s'ajoute à la liste
de `screens.spec.ts`. Une page montrée exprès en chargement ou en panne va dans sa liste
`STATES`, à part, pour que le contrôle des autres reste entier. Les images des champions et des rôles sont remplacées par un carré
neutre : une adresse d'image fausse ne se voit donc pas ici.

## Définition de « terminé »

Une modification est terminée quand :

- [ ] elle a été écrite en TDD (le domaine), ou couverte par des tests (le reste) ;
- [ ] lint, `tsc --strict` et tests passent en local et en CI ;
- [ ] si un écran change, ses captures (`pnpm screens`) ont été regardées ;
- [ ] le glossaire, la spec ou un ADR sont à jour si la modification touche
      au métier ou à l'architecture ;
- [ ] aucune donnée réelle de joueur n'est commitée.
