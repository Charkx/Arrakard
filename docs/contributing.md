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

## En binôme : le ping-pong

C'était le mode de travail de la phase 2.

1. **A** écrit un test qui échoue.
2. **B** le fait passer, puis écrit le test suivant qui échoue.
3. **A** le fait passer, et ainsi de suite. Celui qui vient de passer au vert
   propose le refactor.

Règle : celui qui fait passer le test n'a pas le droit d'écrire plus de code
que le test n'en exige. S'il en faut plus, c'est qu'il manque un test.

Seul avec un agent, le ping-pong sert au premier exemplaire de chaque famille de
code : voir [Travailler avec un agent](#travailler-avec-un-agent).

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
  `frontend/src/data/`. Une page n'importe pas une autre : le lint l'impose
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

L'agent va vite. Ce qui garde le contrôle, ce sont trois décisions qui
reviennent toujours à Charly, hors petite correction. Les rituels plus bas en
donnent le détail.

1. **Le ticket** : quoi construire.
2. **Le plan** : comment le construire.
3. **La fusion** : oui ou non, sur une PR dont la CI est verte.

Entre deux portes, le travail avance sans nouvelle validation, sur une branche
et jamais sur `main` : à deux en mode Ensemble, l'agent seul dans les autres
modes.

### Jusqu'à la bascule : l'agent seul

Décision de Charly du 2026-11-22
([ADR 0043](adr/0043-l-agent-seul-jusqu-a-la-bascule.md)) : pour amener la v2 à la bascule (les tickets
de la tranche 2), l'agent travaille seul, et les trois portes passent à
l'agent, avec ces limites :

- il prend les tickets dans l'ordre de leurs blocages, tous en mode Délégué, le
  ping-pong compris ;
- il fusionne une PR lui-même, seulement quand `pnpm check`, `pnpm test:db`, la
  CI et les deux rapports de `revue` sont verts. Chaque PR garde sa description
  en mots simples, avec les fichiers modèles à relire en premier ;
- il tranche les choix structurants dans un ADR et les termes dans le
  glossaire, que Charly relit après ;
- il s'arrête et demande toujours pour une nouvelle dépendance, les données
  réelles, la production, ou un service hébergé (Supabase en ligne, Discord,
  Vercel).

Depuis le 2026-12-21, ce mode couvre aussi les lots 1 à 3 de la maquette V2
([ADR 0051](adr/0051-autonomie-sur-les-lots-de-la-maquette.md)) :

- un écran qui suit sa capture (`docs/maquette/screens/`) ne demande pas d'autre
  accord ; un écran que la maquette ne montre pas en demande un ;
- **une pause toutes les cinq PR fusionnées** : l'agent s'arrête et en choisit une,
  que Charly explique avec ses mots, ce qu'elle fait et pourquoi. Si ça coince, sa
  famille repasse en mode Ensemble.

À la fin du lot 3, donc après la bascule, les trois portes reviennent à Charly. Il
retire alors `Bash(gh pr merge *)` des commandes autorisées dans
`.claude/settings.json`.

### Trois modes

Chaque ticket porte son mode, fixé au découpage.

| Mode          | Pour quoi                                   | Qui écrit                                        |
| ------------- | ------------------------------------------- | ------------------------------------------------ |
| **Ensemble**  | Le premier exemplaire d'une famille de code | À deux, en [ping-pong](#en-binôme--le-ping-pong) |
| **Délégué**   | Les suivants de la même famille             | L'agent seul, en TDD                             |
| **Outillage** | CI, scripts, configuration, documentation   | L'agent seul                                     |

Une famille de code est un modèle qui se répète : une commande, une vue SQL, une
règle d'accès, un module du domaine. Un ticket ne passe en Délégué que si un
exemple de sa famille a déjà été écrit Ensemble. Un code métier qui ne ressemble
à aucun exemple existant est donc le premier de sa famille, et s'écrit Ensemble.

En ping-pong, l'agent tient le rôle de B, et le skill `ping-pong` fixe le
détail. Si une PR déléguée n'est pas comprise, sa famille repasse en Ensemble.

### Quel modèle, quel effort

Le [mode](#trois-modes) d'un ticket dit déjà si son code est inédit ou s'il
recopie une famille connue. Il suffit donc à choisir au démarrage de la session.

| Mode du ticket | Modèle         | Effort  |
| -------------- | -------------- | ------- |
| **Outillage**  | le plus rapide | courant |
| **Délégué**    | intermédiaire  | courant |
| **Ensemble**   | le plus fort   | élevé   |

Sans ticket — un `grill`, un `to-tickets`, un ADR à trancher, une exploration —
on est dans le cas Ensemble.

Exception : quand l'agent s'arrête pour demander de **trancher** quelque chose,
monter d'un cran avant de lui répondre. S'il est déjà au plus haut, il n'y a
rien à faire.

Charly règle les deux dans Claude Code : l'agent ne décide ni de son modèle ni
de son effort. Ils se changent aussi en cours de session, dès qu'un ticket se
révèle plus épineux que son mode ne le laissait croire.

Jusqu'à la bascule, tous les tickets sont en Délégué
([plus haut](#jusquà-la-bascule--lagent-seul)) : c'est donc la ligne du milieu
qui s'applique presque toujours.

_Décision de Charly du 2026-12-21
([ADR 0043](adr/0043-l-agent-seul-jusqu-a-la-bascule.md))._

### Les rituels

1. **Partir d'un ticket.** Hors petite correction, chaque travail part d'un
   ticket : une issue GitHub dont la liste « Done when » sert de critères
   d'acceptation. Chaque ligne se vérifie par un test ou une action précise.
2. **Le plan d'abord.** Pour tout ce qui dépasse une petite correction, l'agent
   montre son plan et attend la validation avant de toucher au dépôt.
3. **Une revue avant chaque fusion.** Seul, il n'y a pas de relecteur : l'agent
   lance `revue` sur chaque PR avant de la présenter, joint les deux rapports,
   « Conventions » et « Demande », à la description ou en commentaire, et corrige
   ce qui doit l'être. Un hook refuse la fusion
   s'ils n'y sont pas ([garde-fous](#les-garde-fous)). Avant de fusionner, on vérifie qu'on comprend :
   chaque ligne en mode Ensemble, ce que fait la PR et pourquoi dans les deux
   autres modes.
4. **Une maquette avant tout changement visuel.** On valide ce qu'on va voir
   avant d'écrire le code qui l'affiche.
5. **Un handoff avant une longue pause**, ou quand la session approche de sa limite. `handoff` note l'état, les
   décisions et la prochaine étape dans `.handoff/`, ignoré par git.
6. **Un debrief à la fin de chaque tranche.** Court : ce qui a marché, ce qui
   a gêné, ce qu'on change. Ses conclusions vont dans le dépôt
   (`docs/debriefs/tranche-N.md`), pas seulement dans la mémoire locale de
   l'agent. Les tranches ont remplacé les phases
   ([ADR 0011](adr/0011-livrer-par-tranches.md)).

### Une PR écrite par l'agent seul

En mode Délégué comme en mode Outillage, pour que la fusion se décide vite et
sans risque, l'agent livre :

- une PR petite : un ticket, une branche ;
- une description en mots simples : ce que ça fait, le « Done when » coché avec
  sa preuve, où regarder en priorité, ce qui n'a pas pu être vérifié ;
- `pnpm check` et `pnpm test:db` (droits d'accès en pgTAP, tests
  d'écriture, puis lecture par le site) verts en local, et la CI verte ;
- les deux rapports de `revue`, corrections faites ;
- l'explication de n'importe quelle ligne, sur demande.

### Quand l'agent s'arrête

Il demande avant de continuer quand :

- aucun exemple de cette famille de code n'a été écrit Ensemble ;
- un choix structurant se présente (donc un ADR), une nouvelle dépendance, ou un
  terme absent du glossaire ;
- le diff dépasse nettement la taille annoncée dans le plan ;
- le travail touche aux données réelles, à un environnement hébergé ou à la
  production.

### Les skills

Les skills du projet sont dans [`.claude/skills/`](../.claude/skills/README.md) :
`ping-pong`, `tdd`, `grill-with-docs`, `to-questionnaire`, `to-tickets`, `revue`
et `handoff`. On n'en écrit pas de nouveau à l'avance : seulement quand la même
recette s'est répétée trois fois.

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
`docs/maquette/screens/`. En CI, elles se téléchargent depuis la page du lancement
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
