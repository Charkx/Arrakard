# 0057 — L'aperçu de lien d'un récap vient d'une fonction Vercel

- **Statut** : Accepté ; complété le 2026-12-28 (les fiches de joueur) ; amendé par [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md)
  (la page de l'événement a son aperçu, l'ancienne adresse d'un récap garde le sien)
- **Date** : 2026-12-24
- **Amende** : [0017](0017-outils-du-site.md) (« n'importe quel hébergeur convient »), [0020](0020-heberger-le-site-en-lecture.md) (« toutes les adresses servent `index.html` ») et [0018](0018-deux-langues-dictionnaire-maison.md) (l'aperçu d'un lien n'est qu'en français)

> **Complété le 2026-12-28** (#250) : l'aperçu couvre aussi les **fiches de joueur**,
> `/player/:id`. La même fonction, devenue `frontend/api/link-preview.ts`, sert les deux
> pages, chacune par sa règle de `vercel.json`. Pour une fiche, le titre est le pseudo et le
> texte la note et le palier du moment (« Note 83 · Or ») ; sans note de saison, le texte le
> dit. L'aperçu suit la page : l'ancien lien d'un joueur fusionné montre le joueur conservé,
> un joueur archivé ou inconnu n'a pas d'aperçu. L'image est celle du site,
> `link-preview.png`, sans le mot « Récap ». Le reste de la décision ne change pas.

## Contexte

Quand on colle un lien dans Discord, son robot lit la page et montre un titre, un texte et
une image : c'est l'**aperçu de lien** (glossaire), à ne pas confondre avec l'aperçu d'une
publication. Le robot cherche ces trois choses dans des balises de l'en-tête (`og:title`,
`og:description`, `og:image`), sans exécuter le code du site.

Le site est statique : toutes les adresses rendent le même `index.html`. Un lien vers un
récap n'a donc aucun aperçu, alors que l'accueil propose de le partager.

Trois contraintes : rester dans les offres gratuites, montrer le récap **corrigé** après une
correction ([0044](0044-le-recap-est-une-projection-publique.md)), et ne pas ralentir le
site pour les visiteurs.

## Décision

1. **Une fonction Vercel** lit le récap dans les vues publiques et rend une petite page qui
   ne contient que les balises. Elle n'écrit rien et ne détient aucun secret : elle relit
   les variables `VITE_*` du site, dont la clé publique. Comme le site, elle ne lit que son
   organisation ([0019](0019-lire-la-base-depuis-le-site.md)).
2. **Seul le robot de Discord y est envoyé**, par une règle de `vercel.json` sur
   `/recap/:id` qui regarde l'en-tête `user-agent`. Cette règle passe avant celle qui rend
   `index.html`. Un visiteur reçoit le site comme aujourd'hui.
3. **Le titre** est le nom de l'édition ; **le texte**, son vainqueur, ou seulement
   « Récap » s'il n'y en a pas. Un récap vidé ou inconnu n'a pas d'aperçu. Le texte est en
   français : un robot ne choisit pas de langue.
4. **L'image est fixe pour commencer** : un PNG de 1200 × 630 aux couleurs du site, dans
   `frontend/public`, donné par son adresse complète.

## Options écartées

| Option                          | À jour après une correction    | Coût                                                         |
| ------------------------------- | ------------------------------ | ------------------------------------------------------------ |
| **Fonction Vercel** (retenue)   | Oui                            | Gratuit, 1 000 000 d'appels par mois                         |
| Edge Function Supabase          | Oui                            | Payant : il faut un domaine personnalisé                     |
| Page pré-rendue par récap       | Non, sans reconstruire le site | Gratuit                                                      |
| Middleware Vercel               | Oui                            | Gratuit                                                      |
| Image générée pour chaque récap | Oui                            | Gratuit, une dépendance de plus (fonction de 500 kB au plus) |

Aucune n'alourdit le site des visiteurs.

- **Edge Function Supabase** : nos commandes y vivent déjà, mais sans domaine personnalisé
  Supabase transforme le HTML en texte brut
  ([limites](https://supabase.com/docs/guides/functions/limits)).
- **Page pré-rendue** : chaque publication et chaque correction devraient relancer la
  construction du site, donc donner à la base un accès à Vercel.
- **Middleware Vercel** : du code qui passe avant les pages, pour un tri qu'une ligne de
  `vercel.json` sait faire.
- **Image générée** (`@vercel/og`,
  [documentation](https://vercel.com/docs/og-image-generation)) : plus belle, mais elle
  s'ajoute à la fonction et ne la remplace pas. À décider plus tard, sans rien refaire.

## Conséquences

- Le site n'est plus seulement des fichiers. Changer d'hébergeur demanderait de réécrire
  cette fonction, pas le site.
- Les noms viennent de la base : la fonction les échappe avant de les écrire dans la page.
- Discord garde un aperçu environ 30 minutes et n'accepte pas le SVG
  ([documentation](https://docs.discord.com/developers/link-previews/overview)). Une
  correction change les partages suivants, pas les messages déjà envoyés.
- Les autres messageries (WhatsApp, X, Slack) n'ont pas d'aperçu : la règle ne vise que
  Discord. En ajouter une, c'est ajouter son nom à la règle.
- L'offre gratuite de Vercel est réservée à un usage personnel et non commercial
  ([conditions](https://vercel.com/legal/terms)). C'est déjà vrai du site.

**À vérifier avant de fusionner #128**, sur une adresse d'essai : le code est écrit et
testé, mais rien n'a encore été vu en ligne. Le 2026-12-25, ces adresses
demandent une connexion Vercel : Discord n'y lira rien tant que Charly n'a pas ouvert
celle de l'essai.

- une fonction du dossier `frontend/api/` marche avec Vite sans autre outil : la page de
  Vercel sur `vercel.json` le dit, celle sur Vite conseille un outil de plus ;
- la règle reconnaît le robot. Son nom, `Discordbot`, vient de sources tierces : la
  documentation de Discord ne le donne pas.

**Vu en ligne le 2026-12-28** : la fonction est servie à côté du site et lit la base, et la
règle reconnaît l'en-tête `Discordbot`. Les deux points ci-dessus sont donc réglés. Reste à
voir le rendu dans Discord : celui d'une fiche dès la mise en ligne de #250, celui d'un récap à
la prochaine publication, car aucun n'existait en ligne ce jour-là.
