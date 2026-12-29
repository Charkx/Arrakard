# Arrakard — passation de la maquette V2

> **Historique (2026-12-29).** Ce document décrit la **première** maquette, du 20 décembre 2026.
> La maquette officielle a changé (#280, ADR 0072) : voir [README.md](README.md). `index.html`
> est désormais la nouvelle maquette ; l'ancienne page reste dans l'historique git. Les captures des
> écrans que la nouvelle ne montre pas sont dans `screens/ancienne/`.

Document de référence pour transformer la maquette en specs (milestones, issues) puis en code.
Version de la maquette : 20 décembre 2026.

> **À lire avant tout**
> - La maquette est une **référence visuelle et fonctionnelle**, pas du code à reprendre. Elle a été construite par couches successives de styles ; le vrai site repart de la charte Arrakis et du code existant de la V2.
> - **Toutes les données sont fictives** (joueurs, équipes, scores, dates). Aucune donnée réelle de joueur ne doit être utilisée ni commitée (voir `CLAUDE.md` du dépôt).
> - En cas de contradiction entre la maquette et `docs/product/vision.md` ou un ADR, **ce sont la vision et les ADR qui font foi** : signaler l'écart, ne pas trancher seul.

---

## 1. Ouvrir et lire la maquette

- Ouvrir `index.html` dans un navigateur (fichier autonome, sans réseau).
- Navigation par ancre : `index.html#classement`, `#joueur-theo`, etc. (liste complète section 3).
- **Visite guidée** : pastille « ? » en bas à gauche → 16 étapes qui couvrent tout le site.
- **Connexion simulée** : bouton « Se connecter » → connecté en tant que *Théo* (joueur Or, équipe Sietch Tabr). Le menu du compte (flèche à côté de la note) donne Admin, Régie stream, Ma collection, Se déconnecter.
- **Live simulé** : disponible pendant la visite guidée (étape 2). Le vrai site utilise le lecteur Twitch intégré + l'API Twitch pour savoir si la chaîne est en direct (comme `useTwitchLive` de la V1).
- **Langue** : bouton FR/EN dans la barre du haut. Tout le contenu existe dans les deux langues.
- Captures : `screens/desktop/` (1320 px) et `screens/mobile/` (390 px).

## 2. Objectif du site

Arrakard est le site de cartes et de résultats de la communauté Arrakis Esport (League of Legends, EUW, ~70 % FR / 30 % EN).
La boucle à servir :

```
S'inscrire à un événement → jouer → l'admin publie les résultats
→ la note et la carte du joueur évoluent → récap partagé sur Discord
→ d'autres joueurs veulent leur carte → inscription au prochain événement
```

Le hub est **communautaire** : il met en avant le prochain événement (ou le live), puis la dernière édition. Pas de bloc « Toi » sur le hub ; la carte personnelle est accessible en un clic depuis la barre du haut.

## 3. Inventaire des écrans

| Route | Écran | Rôle | Lot | Capture |
|---|---|---|---|---|
| `#hub` | Hub | Prochain événement + compte à rebours + inscription, top 3 en cartes (remplacé par le stream quand Arrakis est en live), récap de la dernière édition, agenda, ligne de 4 modules (duel à suivre, records, ligue Div 2, communauté) | 1 (modules : 2) | hub, hub-live, hub-connecte |
| `#evenements` | Événements | Liste En cours / À venir / Terminés, filtres par type, vignette de bannière, résultat (vainqueur + MVP) | 1 | evenements |
| `#event-<id>` | Page d'événement | En-tête (bannière de thème, méta, titre, chiffres clés), compte à rebours + inscription si à venir, équipe championne en cartes si terminé, onglets (matchs, classement, équipes, format, infos pratiques) | 1 (ligue : 2) | event-noel, event-ih-5, event-ih-1, event-ligue-1, event-ligue-d2, event-lan-ete, event-ga-2027 |
| `#joueurs` | Joueurs | Liste dense (défaut) ou cartes, recherche, filtres rôle/palier, tri | 1 | joueurs |
| `#joueur-<id>` | Profil joueur | Carte collector, écu + nom d'équipe, rôle, MVP, chiffres clés, progression vers le palier suivant, attributs ; onglets Note, Frise, Matchs, Statistiques, Radar, Trophées, Rivalités | 1 (frise, radar, rivalités : 2) | joueur-theo, joueur-ma-carte |
| `#classement` | Classement | Podium des 3 premières cartes, tableau triable (note, WR, KDA, parties, forme, évolution), filtres rôle, colonne MVP | 1 | classement |
| `#equipe-<tag>` | Équipe | Écu, nom, note moyenne, victoires/défaites/titres, titulaires en cartes, matchs, classement de la ligue | 2 | equipe-spi, equipe-ark |
| `#comparer-<a>-<b>` | Comparer | Deux joueurs côte à côte, stats, radars superposés | 2 | comparer-vortex-theo |
| `#dex` | Arrakis Dex | Collection de cartes par palier (« Ma collection » quand connecté) | 2 | dex |
| `#comment` | Comment ça marche | Note, paliers, inscription, formule publique | 1 | comment |
| `#notes` | Notes de patch | Historique des changements de formule, avant/après | 2 | notes |
| `#saison` | Fin de saison / album | Cartes figées, récompenses | 3 | saison |
| `#admin` | Admin | Onglets : Événements (créer/éditer, brouillon), 1. Saisie des résultats, 2. Ce qui va changer (aperçu avant publication), Simuler la formule | 1 (formule : 2) | admin-events, admin-saisie, admin-apercu, admin-formule |
| `#regie` | Régie stream | 7 scènes (versus, bandeau, joueur en vedette, lower third, attente, score, le saviez-vous), aperçu 1920×1080, URL d'overlay pour OBS | 3 | regie-* |
| `#overlay` | Overlay OBS | Scène seule, plein cadre, synchronisée avec la régie | 3 | overlay |
| `#fiche-<event>-<match>` | Fiche commentateur | Duels poste par poste, phrases à dire à l'antenne (accès depuis la régie uniquement) | 3 | fiche-ligue-d2-4 |

## 4. Modèle de données (déduit de la maquette, à valider)

- **Player** : id, pseudo, rôle (TOP/JUNGLE/MID/ADC/SUPPORT), équipe de ligue (optionnelle), division, note (0–99), palier dérivé, attributs (impact, consistance, clutch), stats agrégées (parties, V/D, winrate, KDA, MVP), citation, historique de note par édition.
- **Team** (ligue) : tag 3 lettres, nom, couleur, division, roster (5 titulaires), V/D, titres.
- **Edition / Event** : id, type (`inhouse`, `ligue_div1`, `ligue_div2`, `tournament`, `lan`, `external_lan`, `external_event` — voir `eventUtils.ts` de la V1), titre FR/EN, thème FR/EN, motif de bannière, dates, lieu, statut (`draft`, `upcoming`, `ongoing`, `completed`), diffusé ou non, capacité, inscrits.
- **Night team** (ArrakIn House) : équipes d'un soir aux noms de régions Runeterra (Demacia, Noxus, Freljord, Piltover, Zaun, Ionia, Bilgewater, Shadow Isles, Shurima, Targon).
- **Match** : édition, phase (journée, quart, demi, finale), équipe A/B, score, vainqueur, MVP, statut joué/à jouer.
- **Signup** : joueur, édition, rôle souhaité, statut.
- **RatingSnapshot** : joueur, édition, note avant/après, détail par critère (sert à la frise, aux récaps, à l'aperçu admin).
- **FormulaVersion / PatchNote** : version, date, règles, texte FR/EN, impact avant/après par joueur.
- **Season** : dates, statut, date de gel des cartes, récompenses.
- **StreamState** (lot 3) : scène active, match courant, contenu des bandeaux.

## 5. Règles métier visibles dans la maquette

- **Paliers** : Élite ≥ 90, Or ≥ 80, Argent ≥ 70, Bronze < 70. Le profil montre les points manquants pour le palier suivant.
- **Note** : base commune + critères qui ajoutent/retirent des points. Formule de la maquette **fictive** (à définir) : winrate `(wr − 50) × 0,35`, KDA `(kda − 3) × 3`, MVP `+2` par titre plafonné à `+8`, régularité `(consistance − 70) / 4`. La formule est publique et versionnée (v1.1), chaque changement donne une note de patch.
- **Les LAN ne comptent pas dans la note** (elles apparaissent dans les événements et les trophées).
- **Publication** : l'admin saisit les vainqueurs → voit ce qui va changer (notes, paliers, MVP) → publie → le récap apparaît sur le hub et peut être partagé sur Discord.
- **Fin de saison** : les cartes sont figées à la clôture, l'album et les récompenses sont générés.
- **Live** : quand la chaîne Twitch Arrakis est en direct, le top 3 du hub est remplacé par le lecteur ; sinon le hub affiche le prochain événement.
- **Bilingue** : tout texte visible existe en FR et EN, y compris les textes générés (récaps, résumés de match).

## 6. Système de design (état validé de la maquette)

À reporter dans la charte Arrakis (artefact « Arrakis », Design System) qui est **en retard** sur ces points.

- **Couleurs** : nuit `#060310`, violet `#7F77DD`, accent **lavande `#B7B1F0`** (remplace l'or comme couleur d'accent ; décision du 19/12/2026 : la marque Arrakis est en teintes de violet). L'or ne reste que pour le **palier Or** et les couleurs d'équipe dorées. Teal / corail : sémantique (victoire, live, défaite) et illustrations.
- **Polices** : Kiona (titres de page en majuscules, notes, chiffres, noms de joueurs et d'équipes en grand) + DM Sans (texte, titres de section). Arial n'est plus utilisé.
- **Fond** : particules animées (« Flux ») — identité du site, à garder. Atténué hors du hub.
- **Blocs** : fond translucide (~40 %) qui laisse voir les particules, angles droits, **coins en équerre** lavande en haut à gauche et violet en bas à droite, fine ombre portée. Les en-têtes de page ne sont jamais dans un bloc.
- **Titres** : deux niveaux avec un trait lavande à gauche — section (grand, DM Sans) et module (petites capitales).
- **Chiffres clés** : libellé au-dessus, valeur dessous, séparés par des filets ; nombres en Kiona.
- **Onglets et filtres** : un seul style, texte souligné lavande.
- **Palier** : texte coloré avec son losange, jamais en pastille.
- **Avatars joueurs** : hexagone détouré de la couleur du palier, initiales.
- **Blasons d'équipe** : **écu** (bouclier) détouré de la couleur d'équipe, fond teinté, sigle. Ne doit pas ressembler à l'avatar joueur.
- **Cartes collector** : celles de la V1 (`PlayerCardHero.tsx/.css`), reprises telles quelles. Présentes sur le hub, le podium, les titulaires d'équipe, l'équipe championne, le profil.
- **Bannières d'événement** : illustrations abstraites générées par motif (dunes, vagues, tempête, lune, neige, ville, grille d'hexagones, glace).
- **Barre du haut** : liens en haut dès 600 px de large (barre du bas seulement sur téléphone), éléments arrondis (bouton de connexion violet avec logo Discord, recherche, pastille « ma carte » avec avatar + note).
- **Mouvement** : survols légers (lignes qui s'éclairent, cartes qui montent) ; tout est désactivé si l'appareil demande moins d'animations.

## 7. Découpage proposé

| Lot | Contenu | Estimation |
|---|---|---|
| **1. Le cœur** | Connexion Discord, cartes et profil, classement, joueurs, événements + inscription, admin (événements, saisie, aperçu, publication) + calcul des notes, page « Comment ça marche », FR/EN | 45–60 j |
| **2. La vie de la ligue** | Ligue Div 1/Div 2 et pages d'équipe, comparateur, Arrakis Dex, notes de patch + simulateur de formule, récaps partageables, modules du hub, frise/radar/rivalités du profil | 30–40 j |
| **3. Stream et saison** | Régie, overlays OBS en temps réel, fiches commentateur, détection du live Twitch sur le hub, fin de saison et album, visite guidée | 30–45 j |

Estimations pour un développeur seul, à affiner pendant la planification.

### Points en tension avec la vision V2 (à arbitrer, ne pas planifier d'office)
- Régie, overlays OBS et synchronisation temps réel : listés comme **non-objectifs** de la V2 (`vision.md`, ADR 0016).
- Boosters / ouverture de cartes : non décidé.
- Arrakis League : format et fréquence non définis.

## 8. Ce que la maquette ne montre pas (à spécifier)

- **États vides** : nouveau joueur sans partie, événement sans inscrit, saison qui démarre, recherche sans résultat.
- **Cas limites** : pseudo très long, équipe sans couleur/logo, égalités au classement, match annulé ou forfait, joueur qui change d'équipe en cours de saison.
- **Erreurs et chargements** : échec de connexion Discord, API Twitch indisponible, publication qui échoue.
- **Droits** : qui est admin, qui accède à la régie, journal des modifications.
- **Accessibilité** : contraste du texte sur blocs translucides à vérifier sur écrans réels ; navigation clavier (la maquette a des focus visibles et Échap pour fermer).
- **Performances mobile** : particules + cartes animées à tester sur téléphone d'entrée de gamme.

## 9. Décisions ouvertes

- Domaine (`arrakard.gg` ou autre).
- Logo en haute définition / SVG (la maquette utilise un PNG de 70 px).
- Mettre à jour les instructions du projet Arrakis : police (Kiona + DM Sans au lieu d'Arial) et palette (violets, plus d'or de marque).
- Inscrire « ARRAKIS » ou « ARRAKARD » sur les cartes.
- Tutoiement (la maquette tutoie).
