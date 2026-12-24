# 0057 — L'aperçu d'un récap sur Discord vient d'une fonction Vercel

- **Statut** : Proposé
- **Date** : 2026-12-24

## Contexte

Quand on colle un lien dans Discord, son robot lit la page et montre un titre, un
texte et une image. Il les cherche dans des balises de l'en-tête (`og:title`,
`og:description`, `og:image`), sans exécuter le code du site.

Le site est statique ([0017](0017-outils-du-site.md),
[0020](0020-heberger-le-site-en-lecture.md)) : toutes les adresses rendent le même
`index.html`. Un lien vers un récap n'a donc aucun aperçu, alors que le partage sur
Discord est ce qui fait venir les joueurs.

Trois contraintes : rester dans les offres gratuites, montrer le récap **corrigé**
après une correction ([0044](0044-le-recap-est-une-projection-publique.md)), et ne pas
ralentir le site pour les visiteurs.

## Décision

1. **Une fonction Vercel** lit le récap dans les vues publiques, avec la clé publique, et
   rend une petite page qui ne contient que les balises. Elle n'écrit rien et ne détient
   aucun secret.
2. **Seul le robot de Discord y est envoyé**, par une règle de `vercel.json` sur
   `/recap/:id` qui regarde l'en-tête `user-agent`. Un visiteur reçoit le site comme
   aujourd'hui.
3. **L'image est fixe pour commencer** : un PNG aux couleurs du site, dans
   `frontend/public`. Le titre porte l'édition ; le texte, le vainqueur et le nombre de
   joueurs qui montent.

## Options comparées

| Option                          | Aperçu à jour après correction | Coût                                                            | Poids pour le site |
| ------------------------------- | ------------------------------ | --------------------------------------------------------------- | ------------------ |
| **Fonction Vercel** (retenue)   | Oui                            | Gratuit : 1 000 000 d'appels par mois dans l'offre Hobby        | Aucun              |
| Edge Function Supabase          | Oui                            | Payant : il faut un domaine personnalisé                        | Aucun              |
| Page pré-rendue par récap       | Non, sans reconstruire le site | Gratuit, mais une reconstruction par publication                | Aucun              |
| Image générée pour chaque récap | Oui                            | Gratuit ; une dépendance de plus (`@vercel/og`, 500 kB au plus) | Aucun              |

- **Edge Function Supabase** : nos commandes y vivent déjà, mais Supabase transforme le
  HTML en texte brut sans domaine personnalisé
  ([limites](https://supabase.com/docs/guides/functions/limits)).
- **Page pré-rendue** : chaque publication et chaque correction devraient relancer la
  construction du site, donc confier à la base un accès à Vercel.
- **Image générée** : plus belle, mais elle s'ajoute à la fonction et ne la remplace pas.
  Elle demande une dépendance : à décider plus tard, sans rien refaire du reste.

## Conséquences

- Le site n'est plus seulement des fichiers : il dépend un peu de Vercel. Changer
  d'hébergeur demanderait de réécrire cette fonction, pas le site.
- Les noms viennent de la base : la fonction doit les échapper avant de les écrire dans
  la page.
- Discord garde un aperçu environ 30 minutes
  ([documentation](https://docs.discord.com/developers/link-previews/overview)). Une
  correction change les partages suivants, pas les messages déjà envoyés.
- Discord n'accepte pas le SVG : l'image est un PNG.
- L'offre Hobby de Vercel est réservée à un usage personnel et non commercial
  ([conditions](https://vercel.com/docs/plans/hobby)). C'est déjà vrai du site.

**À vérifier au début de #128**, sur une adresse d'essai :

- une fonction du dossier `api/` fonctionne avec notre projet Vite sans autre outil : la
  documentation de Vercel ne le dit pas clairement ;
- la règle sur `user-agent` reconnaît le robot. Son nom, `Discordbot`, vient de sources
  tierces : la documentation de Discord ne le donne pas.
