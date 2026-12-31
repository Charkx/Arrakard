# Plan des specs : maquette V2

> **Historique (2026-12-29).** Ce document décrit la **première** maquette, du 20 décembre 2026.
> La maquette officielle a changé (#280, ADR 0072) : voir [README.md](README.md). `index.html`
> est désormais la nouvelle maquette ; l'ancienne page reste dans l'historique git. Les captures des
> écrans que la nouvelle ne montre pas sont dans `screens/ancienne/`.

Plan tiré de la maquette du 20 décembre 2026 (`HANDOFF.md`, captures de
`screens/`), confronté à la [vision](../product/vision.md), aux
[cas d'usage](../product/use-cases.md), aux [ADR](../adr/README.md) et au code
de `main` (1bead19). Les issues sont créées : voir la fin du fichier.

Lecture :

1. Les **écarts** d'abord, tous tranchés. Ce qu'ils touchent n'est **pas**
   planifié dans les issues, ou l'est sous sa forme conforme aux ADR.
2. Puis les **milestones**. Le détail des issues, numérotées `P01`… dans ce plan,
   est sur GitHub : le tableau de fin de fichier donne leurs numéros.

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
E20, E21, E22. E23 à E27 sont venus après (2026-12-26). **Tous les écarts sont tranchés.**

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
_Complément du 2026-12-31 (#297) :_ le comparateur a son cas d'usage, V15.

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

**E23 — La carte d'abord, sur téléphone** (tranché par #229, le 2026-12-26). La maquette mobile du
profil montre les chiffres, puis la carte, sous le premier écran. Le ticket demande la carte
entière sans défiler : elle passe avant les chiffres sous 860 px. Sur l'accueil, la carte du
premier est plus petite que sur la maquette, pour laisser voir le début du récap.
_Complément du 2026-12-30 (#290) :_ la nouvelle maquette du profil ouvre sur une bannière. Sur
téléphone, elle passe donc avant la carte, dont seul le haut se voit sans défiler ; la carte reste
avant les chiffres. Pendant une montée de palier (E25), la bannière se réduit à l'identité et aux
saisons, pour que la carte et son message tiennent toujours à l'écran.

**E24 — Filtres repliés et album en haut** (tranché par #231, le 2026-12-26). La maquette mobile de
la page Joueurs montre le rôle, le palier et le tri dépliés, qui repoussent le premier joueur. Le
ticket demande de les replier derrière un bouton sur téléphone (sous 600 px). Il ajoute aussi, à
toutes les largeurs, un lien vers l'album à côté du titre des pages Joueurs et Classement.
_Remplacé par #294, le 2026-12-30, pour la page Joueurs : la nouvelle maquette n'a plus ni palier ni
tri, et montre le rôle et la période sans bouton._

**E25 — La montée de palier** (#233, le 2026-12-26). La maquette ne montre ni l'animation ni son
message. Charly a validé un aperçu avant le code : l'ancien palier reste 0,5 s sur la carte, le
nouveau la remplace de bas en haut en 1,1 s, sous un trait fin, puis un message apparaît en
glissant de 6 px et reste jusqu'à « Fermer ». Aucun autre effet. Sous 860 px, le message est
entre la carte et « Personnaliser » : carte et message se voient sans défiler (E23), et le bouton
descend jusqu'à « Fermer ».
_Complément du 2026-12-31 (#290) :_ « Personnaliser » et « Partager » sont dans la bannière, plus sous
la carte. Le message reste seul sous elle. Sur les plus petits téléphones (moins de 375 px), les liens
OP.GG et DPM s'effacent pendant la visite qui fête la montée, sur sa propre page.

**E26 — La feuille de match déjà à moitié remplie** (tranché par #256, le 2026-12-26). La maquette
de la saisie ne montre qu'un vainqueur à choisir (E7) ; le site garde la feuille complète, environ 64
champs. Le ticket demande qu'elle reprenne les équipes, les joueurs et leurs rôles du match
précédent, et ajoute un bouton « Tout vider », en bouton secondaire à côté d'« Enregistrer en
brouillon ».

**E27 — Les nouveaux nommés dans le récap** (tranché par #253, le 2026-12-26). La maquette ne montre
que « Qui monte ». Le ticket demande de nommer aussi les nouveaux : une seconde liste, à la même
présentation, avec leur première note à la place de la hausse. L'accueil en montre cinq et déplie les
autres.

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

## Pas planifié

Régie, overlays OBS, scènes (`regie-*`, `overlay`) : E20. Comparateur, radar,
rivalités, duel à suivre, visite guidée : E15. Arrakis Dex et « Ma collection » :
E10. Vue liste de la page Joueurs : E10.

---

## Issues créées le 2026-12-20

57 entrées du plan, 56 issues : P27 et P28 partagent #54. #47, #53 et #54 sont
complétées par un commentaire. S'y ajoute #48 (corrections), qui rejoint le
lot 1 telle quelle.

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
