# Plan des specs : maquette V2

Plan tiré de la maquette du 20 décembre 2026 (`HANDOFF.md`, captures de
`screens/`), confronté à la [vision](../product/vision.md), aux
[cas d'usage](../product/use-cases.md), aux [ADR](../adr/README.md) et au code
de `main` (1bead19). Les issues sont créées : voir la fin du fichier.

Lecture :

1. Les **écarts** d'abord : chacun attend ta décision. Ce qu'ils touchent
   n'est **pas** planifié plus bas, ou l'est sous sa forme conforme aux ADR.
2. Puis les **milestones** et les **issues**, numérotées `P01`… dans ce plan.
   Leurs numéros GitHub sont dans le tableau de fin de fichier.
3. En fin de fichier : les totaux et le chemin critique du lot 1.

Conventions des issues :

- **Taille** : S = ½ j, M = 1–2 j, L = 3 j. Aucune issue n'est en L : tout ce
  qui dépassait 2 j est découpé.
- **Mode** ([contribuer](../contributing.md)) : Délégué sauf mention.
- **Langue** : tout texte visible existe en FR et en EN (ADR 0018). Ce critère
  vaut pour chaque issue de front, il n'est pas répété.
- **Vocabulaire** : celui du [glossaire](../domain/glossary.md), pas celui de
  la section 4 du HANDOFF (voir écart E19).
- **Captures** : `screens/desktop/<nom>.jpg` et, quand elle existe,
  `screens/mobile/<nom>.jpg`. Chaque page doit correspondre aux deux largeurs
  (1320 px et 390 px).

---

## Écarts

Chaque ligne : ce que montre la maquette, ce qu'elle contredit, ma
recommandation. Chaque recommandation a été acceptée : elle vaut décision.

**Tranchés le 2026-12-20** (recommandation acceptée) : E1 (ADR 0040), E3 (ADR
dans P04), E4, E5, E6 (formule v1 à l'écran, le reste au spike P35), E10
(galerie et album, ADR 0016 inchangé), E2 (compléter #47, #53, #54, découper
#47 et #53), E7 (saisie et import gardés), E8 (modèle gardé), E11 (J5 réécrit
dans les cas d'usage et la vision), E12, E13, E14, E16, E19, E15 (pas
planifiés), E17 (capacité, pleine = refus, glossaire), E18 (fin prévue
affichée seulement, glossaire, issue P57), E9 (spike P34, admins d'ici là),
E20, E21, E22. **Tous les écarts sont tranchés.**

### Organisation du travail

**E1 — Les lots et les tranches.** La maquette découpe en trois lots ; l'ADR
0011 et les cas d'usage découpent en tranches (T2 se termine par la bascule,
T3 suit). Le lot 1 mélange la fin de T2 (aperçu, récap, inscriptions) avec une
refonte visuelle et des pages neuves ; les lots 2 et 3 reprennent des cas T2
« peut suivre » et des cas T3, que l'ADR 0040 range tous en T3.
_Reco :_ un ADR qui dit « le lot 1 = la fin de la T2 + la nouvelle charte ; les
lots 2 et 3 = la T3, dans cet ordre ». Les critères de bascule ne changent
pas ; la bascule n'attend pas la refonte si les cas T2 marchent avant.

**E2 — Les issues T2 encore ouvertes.** #47 (aperçu), #48 (corrections), #53
(personnalisation et inscription), #54 (récap et Discord) recouvrent P19, P21,
P23, P24, P27, P28. _Reco :_ ne pas créer de doublon. À la création, ces six
issues du plan deviennent des commentaires et des labels sur les issues
existantes (#53 et #47 découpées en deux pour garder le grain), et #48
entre dans le lot 1 telle quelle.

**E3 — Le design de la v1 gardé « pour l'instant ».** La décision en mémoire
était de garder le design v1 jusqu'à un nouveau design. La maquette est ce
nouveau design ; l'ADR 0017 dit que les couleurs viennent de la v1 et que les
polices attendent une décision de licence. _Reco :_ un ADR « la charte de la
maquette V2 » dans P04, qui remplace ces deux points de l'ADR 0017.

### La note

**E4 — La formule.** La maquette affiche une note de 0 à 100, « base commune +
winrate, KDA, MVP, régularité, forme récente » (`joueur-theo`, `comment`).
La note réelle est la formule v1 (60 à 99, impact, consistance, clutch), gardée
pendant la T2 (ADR 0007, ADR 0022), et la page « D'où vient la note » existe
déjà avec cette formule (V10). _Reco :_ les écrans montrent la formule v1 et son
explication réelle ; la formule de la maquette part dans le spike P35, qui
rejoint le questionnaire aux admins (Q2 bis, Q4, Q5).

**E5 — Ce qui compte dans la note.** La maquette dit que les LAN ne comptent
pas, et le formulaire admin a une case « Compte pour la note Arrakard »
(`admin-events`). L'ADR 0007 (E1) déduit le poids du type d'édition, avec une
exception justifiée et enregistrée ; Q2 bis propose LAN ×1,6 ; la v1 compte
les LAN. Les In House font bouger les notes dans le récap de la maquette (`hub` :
Théo +14 après IH #5), alors que l'évolution E2 de l'ADR 0007 les sortira de la
note. _Reco :_ pas de case à cocher ; le poids reste déduit du type. Le cas des
LAN rejoint P35. Le récap montre ce que la publication a vraiment changé, quelle
que soit la règle du moment.

**E6 — Le MVP partout.** MVP par match, MVP de l'édition, colonne MVP du
classement, « +2 par titre de MVP » dans la note. Le glossaire a `eventMvp` et
`matchMvp`, mais le MVP de match est « sans effet au barème » et la désignation
du MVP (A8) est « peut suivre ». _Reco :_ afficher les MVP enregistrés là où ils
existent, rien quand ils manquent ; le MVP dans la note rejoint P35. Planifier
A8 (désigner le MVP) si tu veux ces colonnes pleines.

### L'admin

**E7 — La saisie par vainqueur seul.** `admin-saisie` ne fait choisir que le
vainqueur de chaque match. La note se calcule sur les performances (K/D/A,
champion, or) : la saisie à la main (ADR 0037) et l'import (ADR 0038, 0039)
les demandent. _Reco :_ garder la saisie et l'import actuels, en leur donnant
la nouvelle charte (P25). L'onglet « 1. Saisie des résultats » liste les
matchs en brouillon et mène à la saisie ou à l'import.

**E8 — Une édition « en brouillon ».** La maquette crée l'édition « en
brouillon » et lui donne un statut `draft`. Le brouillon est un état des
**matchs** (ADR 0012, 0028) et le statut d'une édition se déduit, jamais saisi
(ADR 0013, 0027). _Reco :_ garder le modèle ; le bouton devient « Créer
l'édition », et le badge « Brouillon » s'affiche quand l'édition a des matchs
non publiés.

**E9 — Qui voit la régie, le journal, la fiche.** `HANDOFF` §8 « Droits »
laisse ouverts : qui ouvre la régie, qui voit le journal des modifications, qui
commente. L'ADR 0030 ne connaît que `admin` et `member`. _Reco :_ spike P34,
rangé dans le lot 1 pour être fait bien avant le lot 3 ; d'ici là, tout ce qui est réservé l'est aux admins.

### Les pages publiques

**E10 — Trois listes de cartes.** La maquette a Joueurs (liste dense par
défaut, identique au Classement), Classement et Arrakis Dex. L'ADR 0016 a
justement réduit trois listes à une galerie (V6) et un album de saison (V8), et
retiré l'ArrakisDex. _Reco :_ Joueurs = la galerie V6 (cartes par défaut,
recherche, filtres) **sans** la vue liste ; Classement reste la seule liste ;
pas d'Arrakis Dex ni de « Ma collection » : l'album de saison (P53) en tient
lieu, et le lien « Arrakis Dex » de la barre devient « Album ».

**E11 — L'accueil sans bloc « Toi ».** La vision et V7/J5 prévoient, sur
l'accueil, « où en est » le joueur connecté. La maquette l'enlève et met une
pastille « ma carte » dans la barre du haut. _Reco :_ suivre la maquette (J5 est
« peut suivre ») et réécrire J5 : « sa carte en un clic depuis la barre, sa
soirée en tête du récap ».

**E12 — La citation du joueur.** « Main Vi depuis la saison 11 » sur le profil
est la bio, abandonnée (Q11, ADR 0016). _Reco :_ pas de citation ; le titre de
carte (personnalisation J2) joue ce rôle.

**E13 — Titres et thèmes traduits.** Le HANDOFF donne aux éditions un titre et
un thème FR/EN. L'ADR 0018 : les données saisies par les admins ne se
traduisent pas. _Reco :_ un seul texte, celui de l'admin.

**E14 — Les liens par pseudo.** `#joueur-theo`, `#comparer-vortex-theo`,
`#equipe-spi`. L'ADR 0004 identifie un joueur par un id stable ; le site a
`/player/:id` et `/event/:id`. _Reco :_ garder les id dans les adresses,
`/team/:id` pour les équipes.

**E15 — Des pages hors cas d'usage.** Comparateur (`comparer-vortex-theo`),
onglets Radar et Rivalités du profil, module « Duel à suivre » du hub, visite
guidée. Rien ne les contredit, mais aucun cas d'usage ne les porte (ADR 0016 :
ne construire que ce qui sert la vision). _Reco :_ les écrire en cas d'usage T3
si tu les veux, puis les planifier en lot 2 ; pas planifiés ici.

**E16 — Les instantanés de note stockés.** Le HANDOFF prévoit un
`RatingSnapshot` enregistré par édition. L'ADR 0003 et l'ADR 0012 refusent de
stocker une projection comme un fait. _Reco :_ l'historique se recalcule (déjà
le cas).

**E17 — Capacité et inscrits.** « 11 / 20 inscrits », « 40 places ». Le
glossaire a l'inscription, pas de capacité. _Reco :_ une capacité facultative
par édition ; une édition pleine **refuse** l'inscription, sans liste
d'attente.

**E18 — La fin de saison datée.** « Fin de la saison 1 dans 16 jours »,
« la saison se clôt le 4 janvier ». Une saison se clôt par une commande admin,
sans date prévue. _Reco :_ une date de fin **prévue**, affichée seulement ;
la clôture reste manuelle (P57).

**E19 — Le vocabulaire du HANDOFF.** `JUNGLE`/`SUPPORT`, `Event`, `Night
team`, `Signup`, `ligue_div1`, statut `draft`. _Reco :_ le code garde le
glossaire (`JGL`/`SUP`, `Edition`, `InhouseTeam`, `Registration`,
`league_div1`). Seuls les textes affichés suivent la maquette.

### Stream et Twitch

**E20 — Régie, overlays OBS, temps réel.** Trois non-objectifs de la vision
(habillage de stream, WebSocket). _Reco :_ ne pas les planifier ; la fiche de
match (V13) vient d'abord. À rouvrir par un ADR après le lot 3 si les
commentateurs la demandent.

**E21 — La fiche commentateur « depuis la régie seulement ».** V13 est un cas
d'usage du **visiteur**. _Reco :_ une page publique, liée depuis le match à venir.

**E22 — Le lecteur Twitch intégré.** Il fait charger un service tiers à chaque
visiteur du hub, ce que l'ADR 0017 a voulu éviter (polices), et pèse sur le
JavaScript initial (< 250 kB). _Reco :_ spike P48 ; par défaut, une vignette
« En direct » qui ne charge le lecteur qu'au clic.

### Décisions ouvertes du HANDOFF (§9), à toi, sans effet sur le plan

Domaine, logo en SVG, « ARRAKIS » ou « ARRAKARD » sur les cartes, tutoiement
(la maquette tutoie, le site actuel aussi), mise à jour des instructions du
projet Arrakis. P01 et P04 utilisent ce qui existe en attendant.

---

## Milestones

| Milestone                   | Objectif                                                                                                                                                                                                 | Critère de fin                                                                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Lot 1 — Core**            | Le site entier passe à la charte de la maquette, gagne l'accueil, la liste des événements, la galerie et « Comment ça marche », et termine les cas T2 : aperçu, publication, récap, inscriptions, carte. | Les issues du lot sont fermées ; chaque écran du lot correspond à sa capture à 1320 et 390 px ; les critères de bascule fonctionnels (use-cases) sont verts ; Lighthouse mobile ≥ celui d'avant. |
| **Lot 2 — League life**     | La ligue vit sur le site : pages d'équipe, classement de ligue, frise de note, trophées, modules de l'accueil, récaps partageables, notes de patch et simulateur.                                        | Les issues du lot sont fermées ; une note de patch a été simulée puis publiée sur le staging, avec son avant/après.                                                                              |
| **Lot 3 — Stream & season** | La saison se termine en album, et le direct Twitch se voit sur l'accueil ; les commentateurs ont leur fiche.                                                                                             | Les issues du lot sont fermées ; une saison d'essai a été clôturée sur le staging et son album, ses récompenses et les bilans s'affichent.                                                       |

---

## Lot 1 — Core

### P01 · Update the Arrakis charter with the mockup design system

- **Contexte** : la charte Arrakis (artefact « Arrakis », Design System) est en
  retard sur la maquette. Elle doit devenir la référence du site avant tout
  code de style. C'est un service hébergé : **à toi**, l'agent prépare le texte.
- **Écrans** : toutes les captures ; HANDOFF §6.
- **Critères** :
  - [ ] La charte décrit couleurs (nuit, violet, lavande d'accent ; l'or
        réservé au palier Or), polices (Kiona, DM Sans), fond « Flux », blocs à
        coins en équerre, deux niveaux de titre, chiffres clés, onglets, palier,
        avatar hexagonal, écu d'équipe, cartes collector, bannières, barre du
        haut, mouvement.
  - [ ] Chaque couleur a un contraste mesuré sur fond nuit et sur bloc
        translucide ; celles sous 4,5:1 pour du texte sont signalées.
  - [ ] Les décisions encore ouvertes (§9) sont listées comme telles.
- **Taille** : S · **Dépendances** : aucune · **Mode** : Ensemble (à toi)
- **Labels** : `lot:1` `area:design` `type:chore`

### P02 · Spike: choose and license the site fonts

- **Contexte** : l'ADR 0017 attend une décision de licence avant de charger une
  police (dépôt public, aucun service tiers appelé par le navigateur). La
  maquette impose Kiona et DM Sans.
- **Écrans** : `hub`, `classement` (titres et chiffres en Kiona).
- **Critères** :
  - [ ] La licence de Kiona et de DM Sans est citée : autorise-t-elle
        l'hébergement dans un dépôt public et sur le site ?
  - [ ] Le poids des fichiers WOFF2 nécessaires (graisses, sous-ensemble
        latin) est mesuré.
  - [ ] Une recommandation écrite, et une police de secours si Kiona est refusée.
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:1` `area:design` `type:spike`

### P03 · Spike: measure particles and animated cards on a low-end phone

- **Contexte** : le fond « Flux » et les cartes animées sont l'identité du site,
  mais HANDOFF §8 demande de les tester sur un téléphone d'entrée de gamme. La
  vision vise une page utilisable en moins de 2 s en 4G.
- **Écrans** : `hub` (mobile et desktop), `index.html` pour le comportement.
- **Critères** :
  - [ ] Un prototype du fond mesure images par seconde et CPU, avec Lighthouse
        en profil mobile lent, avec et sans particules.
  - [ ] Un seuil est proposé : nombre de particules, pause hors écran,
        désactivation sous `prefers-reduced-motion`.
  - [ ] Le coût en JavaScript est chiffré face au budget de 250 kB.
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:1` `area:front` `type:spike`

### P04 · Add the design tokens and self-hosted fonts

- **Contexte** : les couleurs et polices du site sont déclarées une fois, dans
  `frontend/src/styles.css` (ADR 0017). Cette issue les remplace par la charte,
  sans encore toucher aux pages.
- **Écrans** : HANDOFF §6.
- **Critères** :
  - [ ] Les variables de couleur et de police de la charte remplacent celles de
        la v1 ; aucune couleur en dur ne reste hors de ce fichier.
  - [ ] Kiona et DM Sans sont servies par le site (aucune requête vers un
        autre domaine), avec `font-display: swap`.
  - [ ] Le JavaScript initial reste sous 250 kB (`pnpm size`).
  - [ ] Un ADR « La charte de la maquette V2 » remplace les points couleurs et
        polices de l'ADR 0017 (écart E3).
- **Taille** : M · **Dépendances** : P01, P02
- **Labels** : `lot:1` `area:front` `area:design` `type:chore`

### P05 · Build the layout primitives: framed block, titles, key figures, tabs

- **Contexte** : chaque page de la maquette repose sur quatre briques : le bloc
  translucide à coins en équerre, deux niveaux de titre à trait lavande, les
  chiffres clés, les onglets soulignés. Les construire une fois évite de les
  réécrire sur trente écrans.
- **Écrans** : `joueur-theo` (chiffres clés, onglets), `hub` (blocs, titres de
  module), `evenements` (filtres).
- **Critères** :
  - [ ] Un bloc, un titre de section, un titre de module, une rangée de
        chiffres clés et des onglets existent comme composants, testés.
  - [ ] Les onglets se pilotent au clavier (flèches, Tab) et annoncent l'onglet
        actif aux lecteurs d'écran.
  - [ ] Une rangée de chiffres clés passe sur deux lignes à 390 px sans
        défilement horizontal.
  - [ ] Les en-têtes de page ne sont jamais dans un bloc.
- **Taille** : M · **Dépendances** : P04 · **Mode** : Ensemble (première famille
  de composants de la charte)
- **Labels** : `lot:1` `area:front` `type:feature`

### P06 · Build the identity primitives: tier label, player avatar, team crest

- **Contexte** : le palier s'écrit en texte coloré avec son losange, le joueur
  a un avatar hexagonal à initiales, l'équipe un écu. Le site a déjà
  `TierPill` et `initials` : ils passent à la charte.
- **Écrans** : `classement`, `admin-apercu` (avatars, paliers), `hub` (écus).
- **Critères** :
  - [ ] Le palier n'est jamais une pastille ; le seuil vient du domaine
        (`Tier`), pas du composant.
  - [ ] L'avatar est détouré de la couleur du palier ; un pseudo très long ou
        d'un seul caractère donne des initiales lisibles.
  - [ ] L'écu ne ressemble pas à l'avatar ; une équipe sans couleur ni logo a
        un écu neutre avec son tag.
  - [ ] Un pseudo très long est coupé avec une ellipse et lisible en entier au
        survol ou au focus.
- **Taille** : M · **Dépendances** : P04
- **Labels** : `lot:1` `area:front` `type:feature`

### P07 · Add the Flux particle background

- **Contexte** : le fond animé est l'identité du site, plein sur l'accueil et
  atténué ailleurs. Il suit les seuils mesurés par P03.
- **Écrans** : `hub`, `joueur-theo`.
- **Critères** :
  - [ ] Le fond est plein sur l'accueil, atténué sur les autres pages.
  - [ ] Il s'arrête sous `prefers-reduced-motion` et quand l'onglet est caché.
  - [ ] Les seuils de P03 sont respectés sur le profil mobile lent.
  - [ ] Le texte posé sur un bloc translucide garde un contraste ≥ 4,5:1.
- **Taille** : M · **Dépendances** : P03, P04
- **Labels** : `lot:1` `area:front` `type:feature`

### P08 · Rebuild the top bar, phone bottom bar and footer

- **Contexte** : la barre du haut porte les liens dès 600 px, une barre du bas
  les remplace sur téléphone. Le bouton de connexion est violet avec le logo
  Discord. La recherche (V9) est en T3 : pas de bouton tant qu'elle n'existe pas.
- **Écrans** : `hub`, `menu-compte` ; mobile `hub`.
- **Critères** :
  - [ ] Liens : Accueil, Événements, Joueurs, Classement, et Album quand il
        existe (écart E10) ; le lien actif est souligné.
  - [ ] Sous 600 px, une barre du bas fixe remplace les liens, sans masquer le
        bas des pages.
  - [ ] Le bouton FR/EN garde le comportement de l'ADR 0018.
  - [ ] Un échec de connexion Discord affiche un message et laisse réessayer.
  - [ ] Le pied de page reprend les liens et ceux d'Arrakis (Discord, Twitch).
- **Taille** : M · **Dépendances** : P05, P06
- **Labels** : `lot:1` `area:front` `type:feature`

### P09 · Restyle the collector card

- **Contexte** : les cartes collector sont celles de la v1
  (`PlayerCardHero`), reprises telles quelles. Le site a déjà `PlayerCard` :
  il passe aux couleurs de palier de la charte.
- **Écrans** : `hub` (top 3), `classement` (podium), `event-ih-5` (équipe
  championne).
- **Critères** :
  - [ ] Une carte par palier (Bronze, Argent, Or, Élite) a un test de rendu.
  - [ ] Un pseudo très long tient sur la carte ; un joueur sans partie montre
        une carte valide (note de départ, 0 partie).
  - [ ] Le survol (carte qui monte) disparaît sous `prefers-reduced-motion`.
- **Taille** : S · **Dépendances** : P04
- **Labels** : `lot:1` `area:front` `type:feature`

### P10 · Restyle the leaderboard with podium and role filters

- **Contexte** : la page Classement existe (V1). Elle gagne le podium des trois
  premières cartes, les filtres par rôle en onglets et les colonnes de la
  maquette. La colonne MVP attend l'écart E6.
- **Écrans** : `classement` (desktop et mobile).
- **Critères** :
  - [ ] Podium des trois premiers, tableau : rang, joueur (rôle, équipe), note,
        winrate, KDA, parties, forme, évolution.
  - [ ] Filtres Tous et un par rôle ; le podium suit le filtre.
  - [ ] Deux joueurs à égalité gardent l'ordre du départage du domaine
        (`Leaderboard`), et le même rang affiché.
  - [ ] Saison qui démarre, aucun match publié : un message à la place du
        tableau, et pas de podium vide.
  - [ ] Un rôle sans joueur affiche un état vide, pas un tableau vide.
  - [ ] À 390 px, le tableau garde rang, joueur et note, le reste défile dans
        son conteneur.
- **Taille** : M · **Dépendances** : P05, P06, P09
- **Labels** : `lot:1` `area:front` `type:feature`

### P11 · Restyle the player profile and its Note tab

- **Contexte** : le profil et l'explication de la note existent (V2, V10). Ils
  gagnent l'en-tête de la maquette et l'onglet « Note » en deux blocs : d'où
  vient la note (formule v1 réelle, écart E4) et où se situe le joueur.
- **Écrans** : `joueur-theo`, mobile `joueur-theo`.
- **Critères** :
  - [ ] En-tête : carte, pseudo, palier, écu et équipe, rôle dominant ;
        chiffres clés note (et sa variation depuis la dernière édition),
        winrate, KDA, parties.
  - [ ] « Encore N points pour passer X » vient de `NextTier` ; rien pour un
        joueur Élite.
  - [ ] « D'où vient la note » montre l'explication réelle (`RatingBreakdown`).
  - [ ] « Où se situe » : rang, voisins au-dessus et au-dessous, moyenne du
        palier ; premier et dernier du classement sans voisin manquant affiché.
  - [ ] Nouveau joueur sans partie : profil lisible, explication « pas encore
        de partie cette saison ».
  - [ ] Joueur qui a changé d'équipe en cours de saison : l'équipe affichée
        est celle de son passage en cours.
- **Taille** : M · **Dépendances** : P05, P06, P09
- **Labels** : `lot:1` `area:front` `type:feature`

### P12 · Add the Matches and Statistics tabs to the player profile

- **Contexte** : l'historique des matchs et les champions existent sur le
  profil (V2) ; ils passent dans deux onglets. Frise, Trophées viennent au lot
  2 ; Radar et Rivalités attendent l'écart E15.
- **Écrans** : `joueur-theo` (onglets).
- **Critères** :
  - [ ] Matchs : édition, date, champion, K/D/A, résultat, lien vers l'édition.
  - [ ] Statistiques : totaux de la saison et champions les plus joués.
  - [ ] Un match d'une édition archivée ou hors saison est marqué comme tel.
  - [ ] Aucun match : un état vide dans chaque onglet.
- **Taille** : M · **Dépendances** : P11
- **Labels** : `lot:1` `area:front` `type:feature`

### P13 · Build the players gallery

- **Contexte** : V6, la seule liste de cartes (ADR 0016). La maquette en fait la
  page Joueurs ; sans la vue liste, qui doublerait le Classement (écart E10).
- **Écrans** : `joueurs` (vue cartes), mobile `joueurs`.
- **Critères** :
  - [ ] Toutes les cartes de la saison active, recherche par pseudo et alias,
        filtres rôle et palier, tri par note ou pseudo.
  - [ ] Recherche sans résultat : un message et un bouton pour effacer.
  - [ ] Le compteur « N joueurs » suit les filtres.
  - [ ] Les joueurs archivés ou fusionnés n'apparaissent pas.
  - [ ] La page reste fluide avec 260 cartes (chargement par paquets ou
        différé, mesuré).
- **Taille** : M · **Dépendances** : P06, P09
- **Labels** : `lot:1` `area:front` `type:feature`

### P14 · Add display fields to editions

- **Contexte** : la maquette montre, pour chaque édition, un sous-titre (thème),
  un lieu, un motif de bannière et « diffusé sur Twitch ». Ce sont des faits
  saisis par l'admin, un seul texte (écart E13), plus la capacité (écart E17).
- **Écrans** : `evenements`, `event-noel`, `admin-events`.
- **Critères** :
  - [ ] Migration : sous-titre, lieu, motif (liste fermée : dunes, vagues,
        tempête, lune, neige, ville, hexagones, glace), diffusion et capacité
        (`capacity`, entier positif), tous facultatifs ; une édition migrée
        sans eux reste valide.
  - [ ] `createEdition` et `updateEdition` les acceptent (contrat, domaine,
        tests de contrat en mémoire et sur Postgres).
  - [ ] Le formulaire admin les saisit ; sans motif, un motif par défaut est
        déduit du type.
  - [ ] `edition_page_view` et les tests pgTAP les exposent au public.
- **Taille** : M · **Dépendances** : aucune
- **Labels** : `lot:1` `area:back` `area:data` `type:feature`

### P15 · Draw the event banners from their pattern

- **Contexte** : chaque édition a une bannière abstraite, générée à partir de
  son motif, en grand sur sa page et en vignette dans les listes.
- **Écrans** : `event-ih-5`, `event-noel`, `evenements` (vignettes).
- **Critères** :
  - [ ] Une bannière par motif, dessinée en SVG ou CSS, sans image téléchargée.
  - [ ] Même motif, même dessin d'une visite à l'autre (pas de hasard non
        déterminé).
  - [ ] Bannière et vignette respectent la charte en clair et sombre si le site
        a deux thèmes, sinon en sombre.
- **Taille** : M · **Dépendances** : P04, P14
- **Labels** : `lot:1` `area:front` `area:design` `type:feature`

### P16 · Build the Events list page

- **Contexte** : une page qui liste toutes les éditions en trois groupes, En
  cours, À venir et Terminées, selon le statut déduit (ADR 0013, 0027).
- **Écrans** : `evenements`, mobile `evenements`.
- **Critères** :
  - [ ] Trois groupes avec leur nombre ; filtres Tous, In House, Ligue Div 1,
        Ligue Div 2, Tournois, LAN.
  - [ ] Une ligne : vignette avec date, nom, sous-titre, type et diffusion ; pour
        une édition terminée, le vainqueur et le MVP quand ils existent.
  - [ ] Le statut vient de `editionStatus` au jour de Paris.
  - [ ] Un groupe vide disparaît ; aucun événement pour un filtre : un message.
  - [ ] Les éditions archivées et celles de l'organisation d'essai n'y sont pas.
- **Taille** : M · **Dépendances** : P05, P14, P15
- **Labels** : `lot:1` `area:front` `area:back` `type:feature`

### P17 · Restyle the edition page header and Matches tab

- **Contexte** : la page d'une édition existe (V4). Elle gagne la bannière, la
  ligne de méta (type, statut, diffusion), les chiffres clés et l'onglet Matchs
  de la maquette.
- **Écrans** : `event-ih-5`, `event-ih-1`, `event-noel`, `event-lan-ete`,
  `event-ga-2027` ; mobile `event-ih-5`, `event-noel`.
- **Critères** :
  - [ ] Terminée : vainqueur, finale, MVP, plus grosse progression.
  - [ ] À venir : compte à rebours (au jour et à l'heure de Paris) et bouton
        d'inscription (P19).
  - [ ] Matchs : deux écus, score, vainqueur en avant, phase et MVP ; regroupés
        par journée pour une ligue.
  - [ ] Événement externe sans match : participants seulement, pas d'onglet
        vide.
  - [ ] Match annulé ou forfait : marqué comme tel, sans score inventé
        (s'appuie sur ce que le modèle sait, sinon reporté au lot 2).
- **Taille** : M · **Dépendances** : P05, P06, P15
- **Labels** : `lot:1` `area:front` `type:feature`

### P18 · Add champion cards and the Standings, Teams and Format tabs

- **Contexte** : une édition terminée montre l'équipe championne en cartes ; ses
  onglets donnent le classement de soirée (`EventStandings`), les équipes du
  soir et le format (barème).
- **Écrans** : `event-ih-5`, `event-ligue-1`.
- **Critères** :
  - [ ] L'équipe championne en cinq cartes ; rien si l'édition n'a pas de
        vainqueur.
  - [ ] Classement de soirée en points, avec égalités au même rang.
  - [ ] Équipes du soir (In House) ou rosters (ligue, tournoi : `teamsAreRosters`).
  - [ ] Format : le barème de l'édition, lisible.
  - [ ] Édition sans inscrit ni match : onglets masqués, pas vides.
- **Taille** : M · **Dépendances** : P09, P17
- **Labels** : `lot:1` `area:front` `type:feature`

### P19 · Register for an upcoming edition

- **Contexte** : J3, déjà prévu par #53 (écart E2). Un joueur connecté s'inscrit
  depuis l'accueil ou la page d'une édition à venir, avec un rôle souhaité.
- **Écrans** : `hub-connecte`, `event-noel`.
- **Critères** :
  - [ ] Commande `register` / `unregister` (contrat, tests de contrat, Edge
        Function, droits : un joueur n'inscrit que lui-même).
  - [ ] Refusée pour une édition qui n'est pas à venir, ou d'une saison close.
  - [ ] Le bouton montre l'état : s'inscrire, inscrit (modifier, annuler).
  - [ ] Visiteur non connecté : le bouton mène à la connexion puis revient.
  - [ ] Joueur connecté sans carte liée : un message qui dit quoi faire.
  - [ ] Édition pleine (capacité atteinte) : l'inscription est refusée par le
        serveur, le bouton le dit ; une désinscription libère la place.
- **Taille** : M · **Dépendances** : P14, P17
- **Labels** : `lot:1` `area:back` `area:front` `type:feature`

### P20 · Let admins see and manage registrations

- **Contexte** : A9. L'admin voit les inscrits d'une édition et peut retirer
  une inscription.
- **Écrans** : `admin-events` (« 11 / 20 inscrits »).
- **Critères** :
  - [ ] Liste des inscrits par rôle souhaité, avec leur note.
  - [ ] Retirer un inscrit passe par une commande journalisée.
  - [ ] Aucune inscription : un état vide.
- **Taille** : M · **Dépendances** : P19
- **Labels** : `lot:1` `area:back` `area:front` `type:feature`

### P21 · Customize my card

- **Contexte** : J2, déjà prévu par #53. Le joueur choisit titre, badges
  affichés, fond et comptes Riot selon son palier (`comment` : Argent un titre,
  Or trois badges, Élite le fond).
- **Écrans** : `comment` (paliers), `joueur-ma-carte`.
- **Critères** :
  - [ ] Seul le joueur lié à la carte peut la modifier (droits et test pgTAP).
  - [ ] Une option au-dessus de son palier est refusée par le serveur, pas
        seulement masquée.
  - [ ] Un joueur qui redescend de palier garde ses choix, mais seuls ceux
        permis s'affichent.
- **Taille** : M · **Dépendances** : P09, P11
- **Labels** : `lot:1` `area:back` `area:front` `type:feature`

### P22 · Add the "my card" pill and account menu

- **Contexte** : connecté, le joueur voit dans la barre une pastille avec son
  avatar et sa note ; une flèche ouvre son menu (ma carte, admin, se
  déconnecter). La régie et « Ma collection » ne sont pas planifiées (E10, E20).
- **Écrans** : `hub-connecte`, `menu-compte`, `joueur-ma-carte`.
- **Critères** :
  - [ ] La pastille mène à sa carte ; « Admin » n'apparaît qu'aux admins.
  - [ ] Connecté sans carte liée : la pastille le dit, sans note.
  - [ ] Le menu se ferme avec Échap et au clic dehors, le focus revient au bouton.
- **Taille** : S · **Dépendances** : P08
- **Labels** : `lot:1` `area:front` `type:feature`

### P23 · Compute the publication preview

- **Contexte** : A11, issue #47 (écart E2). Le domaine calcule ce qu'une
  publication changera : notes avant et après, paliers, vainqueur, MVP. C'est la
  seule projection qui compte les brouillons (ADR 0012).
- **Écrans** : `admin-apercu`.
- **Critères** :
  - [ ] Une fonction pure du domaine rend, pour chaque joueur touché, note
        avant, note après, palier avant et après.
  - [ ] Une fonction réservée aux admins (ADR 0031) la sert au site.
  - [ ] Aucun brouillon : un aperçu vide, pas une erreur.
  - [ ] Couverture ≥ 95 % du domaine.
- **Taille** : M · **Dépendances** : aucune
- **Labels** : `lot:1` `area:back` `type:feature`

### P24 · Show the preview and publish from it

- **Contexte** : l'onglet « 2. Ce qui va changer » montre l'aperçu puis publie.
  La commande de publication existe déjà (`publish-edition`).
- **Écrans** : `admin-apercu`.
- **Critères** :
  - [ ] « Notes après publication » triées par variation ; « Changements de
        palier » à part ; résumé (N joueurs bougent, N changent de palier,
        vainqueur, MVP).
  - [ ] « Publier les résultats » appelle la commande ; un conflit de version
        (un autre admin a publié) est expliqué, sans rien écraser.
  - [ ] Une publication qui échoue laisse l'aperçu en place avec le message.
  - [ ] Après publication, le site mène au récap.
- **Taille** : M · **Dépendances** : P23, P25, P27
- **Labels** : `lot:1` `area:front` `type:feature`

### P25 · Restyle the admin space as tabs

- **Contexte** : l'espace admin existe (éditions, saisie, import, équipes,
  profils, saison). Il passe à la charte : trois cartes de résumé, puis les
  onglets Événements, 1. Saisie des résultats, 2. Ce qui va changer. La saisie
  reste celle des performances (écart E7).
- **Écrans** : `admin-events`, `admin-saisie`.
- **Critères** :
  - [ ] Résumé : édition à publier (avec badge « Brouillon » si elle a des
        matchs non publiés, écart E8), prochaine édition et ses inscrits,
        formule de note en vigueur.
  - [ ] Événements : la liste et le formulaire de création côte à côte.
  - [ ] Saisie : les matchs en brouillon de l'édition, et les liens vers la
        saisie à la main et l'import.
  - [ ] Équipes, profils et saison restent accessibles.
  - [ ] Un non-admin qui ouvre `/admin` voit un refus, pas une page vide.
- **Taille** : M · **Dépendances** : P05, P06
- **Labels** : `lot:1` `area:front` `type:feature`

### P26 · Warn an admin that someone else changed the draft

- **Contexte** : la vision veut qu'un second admin soit prévenu, jamais écrasé
  en silence. La maquette affiche « [un autre admin] a modifié ce brouillon il
  y a 2 min ».
- **Écrans** : `admin-saisie`.
- **Critères** :
  - [ ] Le bandeau lit la dernière commande sur l'édition dans le journal
        (qui, quand) ; il n'apparaît que si c'est un autre admin.
  - [ ] Un conflit de version à l'envoi recharge l'édition et le dit.
- **Taille** : S · **Dépendances** : P25
- **Labels** : `lot:1` `area:back` `area:front` `type:feature`

### P27 · Compute the recap of a publication

- **Contexte** : V11, issue #54. Le récap est la différence avant/après une
  publication, recalculée à chaque correction (ADR 0012).
- **Écrans** : `hub` (bloc « Dernière édition »), `event-ih-5`.
- **Critères** :
  - [ ] Une fonction pure rend qui monte, qui change de palier, le vainqueur et
        le MVP d'une publication, avec les mêmes calculs que l'aperçu.
  - [ ] Une correction de match après publication change le récap.
  - [ ] Une publication qui ne change aucune note donne un récap lisible.
- **Taille** : M · **Dépendances** : P23
- **Labels** : `lot:1` `area:back` `type:feature`

### P28 · Announce each publication on Discord

- **Contexte** : S3, issue #54. Après une publication, un message sur Discord
  avec le lien du récap. Discord est un service hébergé : la configuration du
  webhook est **à toi**.
- **Écrans** : aucun (le message renvoie à `hub`).
- **Critères** :
  - [ ] Le message part après la validation de la publication, jamais avant.
  - [ ] Discord indisponible : la publication reste faite, l'échec est
        journalisé et visible de l'admin.
  - [ ] Aucun secret dans le dépôt ; testé avec un faux Discord.
- **Taille** : M · **Dépendances** : P27
- **Labels** : `lot:1` `area:back` `area:infra` `type:feature`

### P29 · Build the hub: next edition, top 3 and agenda

- **Contexte** : V7. L'accueil devient la page d'entrée : le prochain événement
  et son compte à rebours, le top 3 en cartes, l'agenda. Sans bloc « Toi »
  (écart E11). Le direct Twitch vient au lot 3.
- **Écrans** : `hub`, `hub-connecte`, mobile `hub`.
- **Critères** :
  - [ ] `/` mène à l'accueil (plus au classement).
  - [ ] Prochain événement : nom, sous-titre, date, compte à rebours, bouton
        d'inscription (P19) et lien vers tous les événements.
  - [ ] Aucun événement à venir : le bloc le dit et mène aux événements.
  - [ ] Top 3 de la saison en cartes ; saison sans match : bloc masqué.
  - [ ] Agenda : en cours, puis les suivants, avec leur date.
  - [ ] « Fin de la saison dans N jours » si la saison a une fin prévue (P57) ;
        rien sinon, ni une fois la date passée sans clôture.
- **Taille** : M · **Dépendances** : P08, P09, P16, P19, P57
- **Labels** : `lot:1` `area:front` `type:feature`

### P30 · Show the last recap on the hub

- **Contexte** : le récap est le cœur du site (vision). L'accueil montre celui
  de la dernière publication, avec « Partager » (un lien à copier) et
  « Détails » (la page de l'édition).
- **Écrans** : `hub` (bloc « Dernière édition »).
- **Critères** :
  - [ ] Vainqueur, résumé, MVP, et « Qui monte » : cinq joueurs, palier et
        variation.
  - [ ] « Partager » copie le lien du récap ; si la copie est refusée, le lien
        s'affiche sélectionné.
  - [ ] Aucune publication encore : le bloc est masqué.
- **Taille** : M · **Dépendances** : P27, P29
- **Labels** : `lot:1` `area:front` `type:feature`

### P31 · Write the How it works page

- **Contexte** : une page qui explique la boucle : jouer, la note, les paliers,
  la fin de saison, la formule publique. Elle décrit la formule **réelle**
  (écart E4).
- **Écrans** : `comment`, mobile `comment`.
- **Critères** :
  - [ ] Cinq étapes ; les seuils de palier viennent du domaine, pas du texte.
  - [ ] Ce que chaque palier débloque correspond à P21.
  - [ ] Les liens vers l'album et les notes de patch n'apparaissent que quand
        ces pages existent.
- **Taille** : S · **Dépendances** : P05
- **Labels** : `lot:1` `area:front` `type:feature`

### P32 · Handle loading, error and empty states across lot 1 pages

- **Contexte** : HANDOFF §8 : la maquette ne montre ni chargement, ni erreur, ni
  la plupart des états vides. Cette issue les passe en revue page par page.
- **Écrans** : toutes celles du lot 1.
- **Critères** :
  - [ ] Chaque page a un état de chargement qui garde sa mise en page.
  - [ ] Base injoignable : un message et « Réessayer », jamais une page blanche.
  - [ ] Joueur, édition ou équipe introuvable, archivé ou fusionné : une page
        « introuvable », ou le renvoi vers le profil conservé.
  - [ ] Saison qui démarre, nouveau joueur, événement sans inscrit, recherche
        sans résultat : chacun a son test.
- **Taille** : M · **Dépendances** : P10, P11, P13, P16, P17, P29
- **Labels** : `lot:1` `area:front` `type:chore`

### P33 · Run the accessibility and mobile performance pass

- **Contexte** : HANDOFF §8 : contraste sur blocs translucides, navigation au
  clavier, performance sur téléphone d'entrée de gamme.
- **Écrans** : toutes celles du lot 1.
- **Critères** :
  - [ ] Contraste ≥ 4,5:1 pour tout texte, mesuré sur les blocs translucides.
  - [ ] Tout se fait au clavier, avec un focus visible ; Échap ferme menus et
        panneaux.
  - [ ] Lighthouse mobile : pas de recul face à la mesure d'avant (Q19) ;
        JavaScript initial < 250 kB.
  - [ ] Essai sur un vrai téléphone d'entrée de gamme, noté dans l'issue.
- **Taille** : M · **Dépendances** : P07, P32
- **Labels** : `lot:1` `area:front` `type:chore`

### P34 · Spike: admin, broadcast and commentator rights

- **Contexte** : HANDOFF §8 « Droits » et écart E9 : qui ouvre la régie, qui voit
  le journal des modifications, faut-il un rôle commentateur ? L'ADR 0030 ne
  connaît que `admin` et `member`.
- **Écrans** : `menu-compte`, `admin-saisie`.
- **Critères** :
  - [ ] Pour chaque action réservée de la maquette, qui doit pouvoir la faire.
  - [ ] Si un rôle nouveau est nécessaire, d'où il vient (rôle Discord ?) et le
        coût face à l'ADR 0030.
  - [ ] Une recommandation, et un projet d'ADR si elle change les rôles.
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:1` `area:back` `type:spike`

### P57 · Add the planned season end date

- **Contexte** : écart E18. L'accueil et l'album annoncent la fin de saison. La
  date est seulement affichée : la saison ne se clôt que par `closeSeason`.
- **Écrans** : `hub`, `saison`.
- **Critères** :
  - [ ] Migration : `plannedEndDate` facultative sur la saison ; une saison
        sans elle reste valide.
  - [ ] `openSeason` l'accepte, et une commande journalisée la modifie ; une
        date antérieure à l'ouverture est refusée.
  - [ ] La vue publique de la saison l'expose (test pgTAP).
  - [ ] Une date passée ne clôt rien (test).
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:1` `area:back` `area:data` `type:feature`

---

## Lot 2 — League life

### P35 · Spike: the v2 rating formula

- **Contexte** : la maquette propose une autre formule (écarts E4, E5, E6) ;
  Q2 bis, Q4 et Q5 attendent un questionnaire aux admins (ADR 0022). Les notes
  de patch et le simulateur en dépendent.
- **Écrans** : `joueur-theo` (onglet Note), `admin-formule`, `notes`.
- **Critères** :
  - [ ] Le questionnaire aux admins réunit Q2 bis, Q4, Q5, la place des LAN, du
        MVP et de la forme récente, et l'échelle (0–100 ou 60–99).
  - [ ] Pour chaque proposition, l'effet chiffré sur la sauvegarde de
        démonstration (aucune donnée réelle).
  - [ ] Une liste d'évolutions isolées, dans l'ordre, au sens de l'ADR 0007.
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:2` `area:back` `type:spike`

### P36 · Add team colors and crest data

- **Contexte** : l'écu d'une équipe porte sa couleur et son tag ; les logos
  restent hors de la base (ADR 0015).
- **Écrans** : `equipe-spi`, `equipe-ark`.
- **Critères** :
  - [ ] Une couleur facultative par équipe, saisie dans l'espace admin.
  - [ ] Une équipe sans couleur ni logo garde un écu neutre (P06).
  - [ ] La couleur est vérifiée (format, contraste minimal avec le fond).
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:2` `area:data` `area:back` `type:feature`

### P37 · Build the team page

- **Contexte** : V5. L'équipe a sa page : écu, nom, note moyenne, victoires,
  défaites, titres, titulaires en cartes, matchs.
- **Écrans** : `equipe-spi`, `equipe-ark` ; mobile `equipe-spi`, `equipe-ark`.
- **Critères** :
  - [ ] Adresse `/team/:id` (écart E14).
  - [ ] Titulaires en cartes, remplaçants et coach à part ; un roster de moins
        de cinq titulaires s'affiche sans trou.
  - [ ] Un joueur transféré en cours de saison apparaît dans sa nouvelle
        équipe, et ses anciens matchs restent dans l'ancienne.
  - [ ] Équipe archivée : la page reste, marquée archivée.
- **Taille** : M · **Dépendances** : P06, P09, P36
- **Labels** : `lot:2` `area:back` `area:front` `type:feature`

### P38 · Add the league standings to league edition pages

- **Contexte** : une ligue a un classement d'équipes (victoires, défaites) par
  journée, sur la page de l'édition et dans le module de l'accueil.
- **Écrans** : `event-ligue-1`, `event-ligue-d2`, mobile `event-ligue-d2`.
- **Critères** :
  - [ ] Classement des équipes avec départage écrit en tests du domaine.
  - [ ] Matchs à jouer d'une journée affichés à part des matchs joués.
  - [ ] Ligue sans match publié : classement à zéro, pas vide.
- **Taille** : M · **Dépendances** : P17, P37
- **Labels** : `lot:2` `area:back` `area:front` `type:feature`

### P39 · Add the rating timeline tab to the profile

- **Contexte** : V3, « une carte qui a une histoire ». La frise montre la note
  après chaque publication, et la carte de ce moment.
- **Écrans** : `joueur-theo` (onglet Frise).
- **Critères** :
  - [ ] Un point par publication où le joueur a joué, avec sa variation.
  - [ ] Choisir un point montre la carte de ce moment.
  - [ ] Un seul point ou aucun : un état lisible.
- **Taille** : M · **Dépendances** : P11, P27
- **Labels** : `lot:2` `area:back` `area:front` `type:feature`

### P40 · Add the trophies tab to the profile

- **Contexte** : les badges (« Bourreau ×3 », « Champion ») sont des projections ;
  l'onglet Trophées les montre, LAN comprises.
- **Écrans** : `joueur-theo` (onglet Trophées).
- **Critères** :
  - [ ] Chaque badge dit d'où il vient (édition, date).
  - [ ] Aucun badge : un état vide qui dit comment en gagner.
- **Taille** : M · **Dépendances** : P11
- **Labels** : `lot:2` `area:back` `area:front` `type:feature`

### P41 · Build the hub modules

- **Contexte** : une ligne de modules sous le récap : records de la saison,
  ligue Div 2, communauté. « Duel à suivre » attend l'écart E15.
- **Écrans** : `hub`.
- **Critères** :
  - [ ] Records : meilleur KDA, meilleur winrate, plus grosse hausse (et plus de
        MVP selon l'écart E6), avec un minimum de parties écrit en test.
  - [ ] Ligue : les quatre premières équipes et un lien vers la ligue.
  - [ ] Communauté : joueurs, éditions, matchs, répartition par palier.
  - [ ] Saison qui démarre : chaque module a son état vide.
- **Taille** : M · **Dépendances** : P29, P38
- **Labels** : `lot:2` `area:front` `type:feature`

### P42 · Spike: share a recap preview on Discord from a static site

- **Contexte** : un lien collé dans Discord montre un aperçu (titre, image) lu
  dans la page. Le site est statique (ADR 0017, 0020) : chaque récap n'a pas sa
  propre page côté serveur.
- **Écrans** : `hub` (Partager).
- **Critères** :
  - [ ] Options comparées : Edge Function qui sert les balises, image générée,
        page pré-rendue ; coût, poids, offres gratuites.
  - [ ] Une recommandation et un projet d'ADR.
- **Taille** : S · **Dépendances** : P30
- **Labels** : `lot:2` `area:infra` `type:spike`

### P43 · Share a recap with a rich preview

- **Contexte** : mise en œuvre de P42.
- **Écrans** : `hub`.
- **Critères** :
  - [ ] Un lien de récap collé dans Discord montre le nom de l'édition, le
        vainqueur et une image.
  - [ ] Une correction après publication change l'aperçu des nouveaux partages.
- **Taille** : M · **Dépendances** : P42
- **Labels** : `lot:2` `area:back` `area:front` `type:feature`

### P44 · Version the rating rules and publish patch notes

- **Contexte** : V14 et ADR 0007 : chaque évolution de la note est une étape
  isolée, avec un tableau avant/après publié. Le moteur prend déjà ses règles
  en paramètre (`RatingRules`).
- **Écrans** : `notes`, `joueur-theo` (« Formule v1.1 »).
- **Critères** :
  - [ ] Une version de règles est un fait daté ; la note se calcule avec la
        version en vigueur.
  - [ ] Une note de patch : ce qui change, pourquoi, note de chacun avant et
        après.
  - [ ] Le golden master v1 passe toujours sans les évolutions.
- **Taille** : M · **Dépendances** : P35
- **Labels** : `lot:2` `area:back` `type:feature`

### P45 · Build the patch notes page

- **Écrans** : `notes`.
- **Contexte** : l'historique des changements de formule, du plus récent au plus
  ancien, avec l'avant/après de chacun.
- **Critères** :
  - [ ] Une entrée par version : date, texte, tableau avant/après filtrable par
        joueur.
  - [ ] Aucune note de patch : la page dit que la formule est celle d'origine.
- **Taille** : M · **Dépendances** : P44
- **Labels** : `lot:2` `area:front` `type:feature`

### P46 · Simulate a rule change on the server

- **Contexte** : A13. L'admin essaie une règle avant de la publier ; le calcul se
  fait sur le serveur (le navigateur n'enregistre rien qu'il a calculé).
- **Écrans** : `admin-formule`.
- **Critères** :
  - [ ] Une fonction réservée aux admins rend l'avant/après de toute la saison
        pour une règle proposée, sans rien écrire.
  - [ ] Publier la règle simulée crée la version et la note de patch (P44).
- **Taille** : M · **Dépendances** : P44
- **Labels** : `lot:2` `area:back` `type:feature`

### P47 · Build the formula simulator tab

- **Écrans** : `admin-formule`.
- **Contexte** : l'onglet « Simuler la formule » de l'espace admin.
- **Critères** :
  - [ ] L'admin change un paramètre et voit qui monte, qui descend, qui change
        de palier.
  - [ ] « Publier » demande une confirmation dans la page et un texte de note
        de patch.
- **Taille** : M · **Dépendances** : P25, P46
- **Labels** : `lot:2` `area:front` `type:feature`

---

## Lot 3 — Stream & season

### P48 · Spike: Twitch live status and the embedded player

- **Contexte** : S4 et A10. Savoir si une chaîne est en direct demande l'API
  Twitch (clé, quotas) ; intégrer le lecteur charge un service tiers (écart E22).
- **Écrans** : `hub-live`.
- **Critères** :
  - [ ] Comment l'Edge Function interroge Twitch, à quelle fréquence, dans les
        offres gratuites.
  - [ ] Ce que charge le lecteur intégré (poids, cookies) et l'option « au clic ».
  - [ ] Une recommandation et un projet d'ADR.
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:3` `area:infra` `type:spike`

### P49 · Configure the followed Twitch channels

- **Écrans** : aucun dans la maquette (espace admin).
- **Contexte** : A10. L'admin choisit les chaînes suivies.
- **Critères** :
  - [ ] Commande journalisée, réservée aux admins ; aucune clé dans le dépôt.
  - [ ] Une chaîne inconnue de Twitch est refusée avec un message.
- **Taille** : M · **Dépendances** : P48
- **Labels** : `lot:3` `area:back` `area:front` `type:feature`

### P50 · Show the live stream on the hub

- **Contexte** : S4. Quand Arrakis est en direct, le top 3 de l'accueil laisse
  la place au direct.
- **Écrans** : `hub-live`.
- **Critères** :
  - [ ] En direct : le bloc direct remplace le top 3 ; sinon, le top 3.
  - [ ] API Twitch indisponible : l'accueil se comporte comme hors direct, sans
        erreur visible.
  - [ ] Le lecteur ne se charge qu'au clic, si P48 le recommande.
- **Taille** : M · **Dépendances** : P29, P49
- **Labels** : `lot:3` `area:back` `area:front` `type:feature`

### P51 · Spike: season rewards rules

- **Contexte** : V8, V12. La maquette montre champion, meilleure progression,
  révélation, roi des MVP, meilleur duo ; la vision en cite trois. Chaque
  récompense doit avoir une règle écrite et un départage.
- **Écrans** : `saison`.
- **Critères** :
  - [ ] Une règle par récompense (seuils, minimum de parties, égalités).
  - [ ] Identifiants de code fixés dans le glossaire (section « Prévu en
        tranche 3 »).
- **Taille** : S · **Dépendances** : aucune
- **Labels** : `lot:3` `area:back` `type:spike`

### P52 · Compute season rewards at closing

- **Contexte** : la clôture fige les notes (ADR 0032) ; les récompenses sont une
  projection de la saison close.
- **Écrans** : `saison`.
- **Critères** :
  - [ ] Une fonction pure rend les récompenses d'une saison close, testée cas
        par cas, égalités comprises.
  - [ ] Une saison sans assez de matchs ne donne pas de récompense vide.
- **Taille** : M · **Dépendances** : P51
- **Labels** : `lot:3` `area:back` `type:feature`

### P53 · Build the season album page

- **Contexte** : V8, l'album remplace l'ArrakisDex (ADR 0016, écart E10).
- **Écrans** : `saison`, mobile `saison`.
- **Critères** :
  - [ ] Cartes figées de chaque saison close, récompenses en tête.
  - [ ] Saison en cours : un aperçu marqué comme tel, ou rien (selon P51).
  - [ ] Aucune saison close : la page le dit.
- **Taille** : M · **Dépendances** : P09, P52
- **Labels** : `lot:3` `area:front` `type:feature`

### P54 · Share my season summary

- **Contexte** : V12. Le joueur connecté a son bilan : note de départ et de fin,
  éditions, meilleure édition, rang, et un bouton pour le partager.
- **Écrans** : `saison` (« Ton bilan de saison »).
- **Critères** :
  - [ ] Le bilan est calculé côté serveur, pour la saison close.
  - [ ] Un joueur qui n'a pas joué la saison n'a pas de bilan, et le voit dit.
  - [ ] Le partage suit la solution de P42.
- **Taille** : M · **Dépendances** : P43, P53
- **Labels** : `lot:3` `area:back` `area:front` `type:feature`

### P55 · Compute the commentator match sheet

- **Contexte** : V13. Pour un match à venir : les dix cartes, les duels par
  rôle, l'historique entre les deux équipes, deux anecdotes tirées des chiffres.
- **Écrans** : `fiche-ligue-d2-4`.
- **Critères** :
  - [ ] Une fonction pure rend les duels et l'historique ; les anecdotes sont
        des règles écrites et testées, jamais du texte libre inventé.
  - [ ] Deux équipes qui ne se sont jamais affrontées : historique vide et dit.
  - [ ] Un roster incomplet laisse le poste vide, sans erreur.
- **Taille** : M · **Dépendances** : P37
- **Labels** : `lot:3` `area:back` `type:feature`

### P56 · Build the commentator sheet page

- **Contexte** : une page publique, liée depuis le match à venir (écart E21).
  Le lien est sur chaque match à venir, dans la page de la ligue et celle de l'équipe.
  Adresse : `/event/:id/sheet/:teamA/:teamB`.
- **Écrans** : `fiche-ligue-d2-4`.
- **Critères** :
  - [ ] Duels poste par poste, phrases à dire, dans les deux langues pour le
        texte généré.
  - [ ] Lisible imprimée et sur téléphone.
- **Taille** : M · **Dépendances** : P55
- **Labels** : `lot:3` `area:front` `type:feature`

### Pas planifié (attend un écart)

Régie, overlays OBS, scènes (`regie-*`, `overlay`) : E20. Comparateur, radar,
rivalités, duel à suivre, visite guidée : E15. Arrakis Dex et « Ma collection » :
E10. Vue liste de la page Joueurs : E10.

---

## Totaux

S = ½ j ; M = 1 à 2 j.

| Lot                     | Issues | S   | M   | Estimation    | Dont spikes |
| ----------------------- | ------ | --- | --- | ------------- | ----------- |
| Lot 1 — Core            | 35     | 9   | 26  | 30,5 à 56,5 j | 3           |
| Lot 2 — League life     | 13     | 3   | 10  | 11,5 à 21,5 j | 2           |
| Lot 3 — Stream & season | 9      | 2   | 7   | 8 à 15 j      | 2           |
| **Total**               | **57** | 14  | 43  | **50 à 93 j** | 7           |

Le HANDOFF estimait 105 à 145 j. L'écart vient surtout de ce qui existe déjà
(classement, profil, édition, connexion, saisie, import, publication) et de ce
qui n'est pas planifié (régie, comparateur, Dex). Six issues du lot 1 (P19, P21,
P23, P24, P27, P28) recouvrent des issues ouvertes (écart E2).

## Chemin critique du lot 1

```
P01 charte (S)
 └─ P04 variables et polices (M)        ← aussi P02 polices (S)
     └─ P15 bannières (M)               ← aussi P14 champs d'édition (M), en parallèle
         └─ P17 en-tête d'édition (M)   ← aussi P05 briques (M), P06 identité (M)
             └─ P19 inscription (M)     ← aussi P14
                 └─ P29 accueil (M)     ← aussi P16 Événements, P08 barre, P09 carte, P57
                     └─ P32 états vides et erreurs (M)
                         └─ P33 accessibilité et performance (M)
```

Longueur : ½ j + 7 M, soit **7,5 à 14,5 jours** de travail en série. Le reste du
lot se fait à côté : la chaîne serveur P23 → P27 → P28 (aperçu, récap,
Discord) puis P24 et P30, les inscriptions côté admin P20, la carte P21, la fin de saison prévue
P57, et les spikes P02, P03, P34, qui n'attendent rien et peuvent commencer
tout de suite.

## Issues créées le 2026-12-20

57 entrées du plan, 56 issues : P27 et P28 partagent #54. #47, #53 et #54 sont
complétées par un commentaire. S'y ajoute #48 (corrections), qui rejoint le
lot 1 telle quelle, hors des totaux du plan.

| Plan | Issue |
| ---- | ----- |
| P01  | #77   |
| P02  | #78   |
| P03  | #79   |
| P04  | #87   |
| P05  | #91   |
| P06  | #92   |
| P07  | #93   |
| P08  | #98   |
| P09  | #94   |
| P10  | #99   |
| P11  | #100  |
| P12  | #108  |
| P13  | #101  |
| P14  | #80   |
| P15  | #95   |
| P16  | #102  |
| P17  | #103  |
| P18  | #109  |
| P19  | #53   |
| P20  | #120  |
| P21  | #110  |
| P22  | #111  |
| P23  | #47   |
| P24  | #112  |
| P25  | #104  |
| P26  | #113  |
| P27  | #54   |
| P28  | #54   |
| P29  | #114  |
| P30  | #121  |
| P31  | #105  |
| P32  | #122  |
| P33  | #126  |
| P34  | #81   |
| P35  | #82   |
| P36  | #83   |
| P37  | #106  |
| P38  | #115  |
| P39  | #116  |
| P40  | #117  |
| P41  | #123  |
| P42  | #127  |
| P43  | #128  |
| P44  | #88   |
| P45  | #96   |
| P46  | #97   |
| P47  | #118  |
| P48  | #84   |
| P49  | #89   |
| P50  | #124  |
| P51  | #85   |
| P52  | #90   |
| P53  | #107  |
| P54  | #129  |
| P55  | #119  |
| P56  | #125  |
| P57  | #86   |
