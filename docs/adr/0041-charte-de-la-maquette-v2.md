# 0041 — La charte de la maquette V2

- **Statut** : Accepté ; remplace les points couleurs et polices de [0017](0017-outils-du-site.md) ; amendé par [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (icônes de rôle, Kiona, logo, couleurs de la carte) ; amendé par [0076](0076-le-blason-le-nom-et-les-violets.md) (violets des boutons, fonds surélevés) ; amendé par [0079](0079-le-logo-d-une-equipe-dans-le-stockage.md) (couleurs des emblèmes de région)
- **Date** : 2026-12-21

## Contexte

L'ADR 0017 reprenait les couleurs de la feuille de style de la v1 et laissait
les polices en attente d'une décision de licence. Depuis, Charly a livré la
maquette V2 (`docs/maquette/`) et l'a déclarée design officiel du site
(écart E3 de `docs/maquette/PLAN.md`). La charte « Arrakis » (artefact Design
System) a été mise à jour d'après elle (#77).

Deux écarts avec la v1 comptent pour le code : la lavande remplace l'or comme
couleur d'accent, et la maquette écrit titres et chiffres en Kiona, dont la
version gratuite n'autorise qu'un usage personnel (spike #78).

## Décision

Les variables de style du site sont les jetons de la charte Arrakis (thème
« nuit »), déclarées une seule fois dans `frontend/src/styles.css`. Aucune
couleur n'est écrite en dur ailleurs, sauf dans la carte de la v1, reprise
telle quelle. Les titres et les chiffres sont en **Bebas Neue**, le
reste en **DM Sans**, toutes deux libres (OFL) et servies par le site.

## Options écartées

- **Garder les variables de la v1 en alias des jetons** : deux noms pour une
  même couleur, et les pages à venir n'auraient pas su lequel employer.
- **Kiona sous licence web achetée** : le dépôt public rend les fichiers
  téléchargeables, ce qu'une licence web interdit en général.
- **Écrire à l'autrice de Kiona** : possible plus tard ; la police se
  changerait alors en une ligne (`--font-display`).

## Conséquences

- Une couleur de page s'écrit avec un jeton (`var(--ink-2)`), ou un mélange de
  jetons (`color-mix(in srgb, var(--brand-violet) 12%, transparent)`) pour une
  teinte transparente.
- Les rôles n'ont plus de couleur : ils s'écrivent (charte).
- Le néomorphisme de la v1 disparaît des primitives partagées (ombres
  `shadow-raised` et `shadow-block` de la charte) ; les ombres propres à
  chaque page partent avec leur issue du lot 1.
- La carte garde ses couleurs propres jusqu'à son passage à la charte (#94).
  Ses variables internes s'appellent `--card-tier` pour ne pas masquer le
  jeton `--accent`.
- Tous les jetons de la charte sont déclarés, même ceux qu'aucune page
  n'utilise encore (espaces, tailles, `--on-accent`, `--discord`…) : les
  issues du lot 1 les emploient, et la charte reste lisible d'un seul tenant.
- Deux jetons de même valeur ne sont pas des alias : `--positive` dit une
  hausse, `--brand-teal` la marque. On choisit le jeton par son sens.
- La police à chasse fixe de la v1 disparaît : les durées s'écrivent en DM Sans
  à chiffres tabulaires.
- Les pages gardent leur mise en page de la v1 jusqu'à leurs issues du lot 1 ;
  seules leurs couleurs et leurs ombres changent ici.

> **Précision (2026-12-24, #126).** Deux variables s'ajoutent aux jetons de la
> charte, pour les boutons violets : le texte blanc n'y atteignait pas le contraste
> de 4,5:1 (WCAG). Validées par Charly, elles se calculent depuis `--brand-violet`,
> qui ne change pas. Au repos, `--brand-violet-button` (`#6f68c2`) passe de 3,76:1 à
> 4,74:1 ; au survol, `--brand-violet-button-hover` (`#625bac`), de 2,53:1 à 5,81:1.

> **Précision (2026-12-24, #83).** Deux couleurs de la charte sont recopiées hors
> de la feuille de style, faute de pouvoir l'y lire : le fond de page, pour que le
> domaine juge le contraste d'une couleur d'équipe (`PAGE_BACKGROUND`), et le
> violet proposé par le sélecteur (`SUGGESTED_TEAM_COLOR`). Un test vérifie
> qu'elles restent égales à leurs jetons. La couleur d'une équipe, elle, est une
> donnée, et non un jeton.
