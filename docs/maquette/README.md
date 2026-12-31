# La maquette

Le site voulu, validé par Charly : c'est elle que suivent les tickets #282 à #298
([ADR 0072](../adr/0072-la-nouvelle-maquette-precise-la-charte.md), complété par
[l'ADR 0076](../adr/0076-le-blason-le-nom-et-les-violets.md) pour la marque et les couleurs). Tout y est inventé : joueurs,
équipes, scores, dates.

## L'ouvrir

Ouvrir `index.html` dans un navigateur. En haut, deux réglages :

- **Je suis** : Lanterne (toutes les saisons), Vigie (saison 1 seulement), Mousse (une seule
  soirée), ou un visiteur sans compte ;
- **On est** : en pleine saison 3, le soir de l'ArrakIn House #6, ou au début de la saison 4.

La page tient en un fichier. Seules les images des champions et des profils viennent d'un serveur de
Riot (ddragon), comme les champions du vrai site : il faut le réseau pour les voir.

## La changer

Les sources sont dans `src/`. Elles sont figées : elles ne lisent rien du vrai site.

| Fichier                 | Contenu                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `page.html`             | Le squelette de la page                                            |
| `data.js`               | La communauté inventée                                             |
| `icons.js`, `ui.js`     | Les badges, puis les briques communes et la carte                  |
| `pages.js`, `player.js` | Les pages, puis la page joueur et la navigation                    |
| `charter.css`           | Les styles du site, recopiés le 2026-12-29, couleurs du 2026-12-30 |
| `site.css`              | Les styles propres à la maquette                                   |
| `assets.css`            | Les polices, le blason et le nom, intégrés                         |

Après une modification, depuis la racine du dépôt :

```bash
python3 docs/maquette/src/build.py                  # reconstruit index.html
pnpm --filter @arrakis/frontend mockup-screens      # refait toutes les captures
```

La seconde commande demande le réseau et le navigateur de Playwright
([Regarder les écrans](../contributing.md#regarder-les-écrans)). Elle échoue si une image manque ou
si une page déborde. Ses captures se regardent avant d'être commitées.

Le blason et le nom sont copiés de `frontend/public/brand/`. Son menu a cinq liens, la cible :
« Équipes » arrivera sur le site avec #291. Le ciel étoilé derrière les bannières n'y est pas : le
site l'a déjà pour un événement (#292) et une équipe (#291), il viendra avec les pages de #290 et #295.

## Quelle capture suivre

Chaque capture existe en 1320 px (`screens/desktop/`) et en 390 px (`screens/mobile/`).

| Écran                                        | Capture                                                                       | Ticket           |
| -------------------------------------------- | ----------------------------------------------------------------------------- | ---------------- |
| Hub, connecté                                | `hub-connecte`                                                                | #295             |
| Hub, absent cette saison ou une seule soirée | `hub-connecte-vigie`, `hub-connecte-mousse` (le haut de la page)              | #295             |
| Hub, visiteur                                | `hub-visiteur`                                                                | #295             |
| Hub, le soir d'un événement                  | `hub-soir-evenement`                                                          | #296             |
| Hub, au début d'une saison                   | `hub-debut-saison`                                                            | #295             |
| Événements                                   | `evenements`                                                                  | #292             |
| Une In House, un tournoi, une ligue          | `evenement-in-house`, `evenement-tournoi`, `evenement-ligue`                  | #292             |
| Une ligue en cours                           | `evenement-ligue-en-cours`                                                    | #292             |
| Une série ouverte sur ses manches            | `evenement-serie-ouverte`                                                     | #282, #292       |
| Équipes                                      | `equipes`                                                                     | #291             |
| Une équipe                                   | `equipe`                                                                      | #288, #291       |
| Joueurs, en cartes ou en liste               | `joueurs`, `joueurs-liste`                                                    | #294             |
| Un joueur, sa carrière                       | `joueur-lanterne-carriere`, `joueur-vigie-carriere`, `joueur-mousse-carriere` | #286, #290       |
| Un joueur, une saison                        | `joueur-lanterne-saison`                                                      | #290             |
| Un joueur, son historique                    | `joueur-lanterne-historique`                                                  | #282, #289       |
| Une saison, en cours ou terminée             | `saison-en-cours`, `saison-terminee`                                          | #293             |
| Le classement d'une saison, en cartes        | `saison-classement-cartes`                                                    | #293             |
| Une saison qui n'a pas commencé              | `saison-debut`                                                                | #293             |
| Comparer                                     | `comparer`                                                                    | #297             |
| La recherche                                 | `fenetre-recherche`                                                           | #294             |
| L'inscription, la connexion                  | `fenetre-inscription`, `fenetre-connexion`                                    | #284 (boutons)   |
| Personnaliser sa page : photo et badges      | `fenetre-personnalisation`                                                    | #283, #286, #290 |

Partout : les photos et icônes de rôle (#283), les boutons, l'en-tête et le menu (#284), la carte
(#285, en grand sur `joueur-lanterne-carriere`), les logos d'équipe (#288), les finitions (#298).
#287 (le badge Champion) n'a pas d'écran à lui.

## Ce qu'elle ne montre pas

Ces écrans gardent les captures de la première maquette, dans `screens/ancienne/`. Leur mise en page
vaut toujours ; l'en-tête, le menu et la carte suivent la nouvelle.

| Écran                                  | Captures                                                        |
| -------------------------------------- | --------------------------------------------------------------- |
| Admin                                  | `admin-events`, `admin-saisie`, `admin-apercu`, `admin-formule` |
| Comment ça marche, notes de patch      | `comment`, `notes`                                              |
| Fiche de match pour les commentateurs  | `fiche-ligue-d2-4`                                              |
| Un événement à venir                   | `event-noel`                                                    |
| Un événement externe, à venir ou passé | `event-ga-2027`, `event-lan-ete`                                |
| Le menu du compte                      | `menu-compte`                                                   |
| Régie et overlay (pas planifiés)       | `regie-*`, `overlay`                                            |

La collection « Arrakis Dex » n'y est plus : la galerie et l'album l'ont remplacée
([PLAN.md](PLAN.md), écart E10). Toutes n'existent pas en 390 px. L'anglais n'est pas montré non plus : le site reste dans les deux
langues ([ADR 0018](../adr/0018-deux-langues-dictionnaire-maison.md)).

## La première maquette

[HANDOFF.md](HANDOFF.md) et [PLAN.md](PLAN.md) la décrivent, et restent comme historique. Des
commentaires du code citent encore ses captures (`hub`, `joueur-theo`, `saison`…) : chaque ticket
corrige ceux de la page qu'il refait.
