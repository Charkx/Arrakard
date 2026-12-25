# 0059 — Le direct Twitch : une fonction demande, le lecteur attend le clic

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Complète** : [0042](0042-l-apercu-se-lit-par-une-edge-function.md) (une lecture passe aussi par une Edge Function quand elle a besoin d'une clé secrète) et [0026](0026-la-chaine-http-des-commandes.md) (une fonction sans connexion)

## Contexte

Quand la chaîne d'Arrakis est en direct, l'accueil doit le montrer à la place du
top 3 (cas d'usage S4, écran `hub-live`). Deux questions se posent (#84) :

1. **Savoir si la chaîne est en direct.** L'API de Twitch demande une clé secrète.
   Elle ne peut donc pas être appelée par le navigateur.
2. **Montrer la vidéo.** Le lecteur de Twitch vient de ses serveurs, avec ce que
   cela entraîne pour le visiteur.

**Ce que coûte la question.** Un appel à [Get Streams][streams] accepte jusqu'à 100
chaînes et ne rend que celles qui diffusent. Le jeton d'application s'obtient avec
la clé, sans compte utilisateur ([doc][jeton]). Un appel coûte un point par défaut,
sur un quota par minute donné dans l'en-tête `Ratelimit-Limit` ([doc][guide]). Côté
Supabase, l'offre gratuite donne 500 000 appels de fonctions ([doc][appels]).

**Ce que coûte le lecteur**, mesuré le 2026-12-25 dans un navigateur vierge, sans
cliquer :

| Mesure               | Valeur                                                                           |
| -------------------- | -------------------------------------------------------------------------------- |
| Poids, à l'ouverture | 3,5 Mo en 181 requêtes ; le JavaScript de départ du site pèse 168,5 ko compressé |
| Cookies de Twitch    | six, dont quatre gardés plus d'un an                                             |
| Autres sites appelés | mesure d'audience, et une régie publicitaire (`amazon-adsystem.com`)             |

C'est une seule mesure, sur une seule chaîne. L'[ADR 0017](0017-outils-du-site.md)
évite déjà de faire charger un service tiers à chaque visiteur.

## Décision

**Une fonction publique `live-status` interroge Twitch à la demande du site, et le
lecteur ne se charge qu'au clic.**

1. La fonction garde en mémoire la réponse **60 secondes**, et le jeton. C'est au mieux :
   cette mémoire disparaît avec l'instance de la fonction, qui redemande alors les deux.
   Elle répond sans connexion, car elle ne dit rien que Twitch ne montre déjà.
2. L'accueil pose la question une fois en s'ouvrant. Si la chaîne est en direct, ou
   si une édition diffusée (`streamed`) a lieu ce jour-là, il la repose toutes les
   **deux minutes**, seulement tant que l'onglet est visible.
3. En direct, le bloc montre « En direct », une image fixe du site (pas la vignette de
   Twitch, qui l'appellerait avant le clic), le titre de la diffusion et un bouton
   **« Lancer la vidéo »** ; le lien « Regarder sur Twitch » est toujours là. Le clic
   charge le lecteur, coupé du son, avec un mot qui dit que Twitch pose des cookies.
4. Twitch en panne, clé absente ou réponse trop lente (3 secondes) : l'accueil se
   comporte **comme hors direct**, sans erreur. Twitch reste optionnel
   ([ADR 0008](0008-multi-tenant-et-portabilite.md)).
5. La clé est un secret des fonctions Supabase, jamais dans le dépôt. Les chaînes
   suivies sont une donnée de l'organisation (#89).

**Ordre de grandeur** : 50 visiteurs pendant une soirée de trois heures font 4 500
appels, soit moins de 1 % des 500 000.

## Options écartées

- **Une tâche planifiée qui range l'état en base** (`pg_cron`) : elle interroge
  Twitch chaque minute, même quand personne ne regarde, et ajoute deux extensions et
  une clé dans la base. À revoir si l'état doit servir ailleurs qu'à l'accueil.
- **Être prévenu par Twitch** (EventSub) : immédiat, mais il faut une adresse
  publique, vérifier chaque signature, garder l'état et réparer un abonnement
  révoqué. Beaucoup pour gagner une minute.
- **Charger le lecteur dès l'ouverture**, comme la maquette : 3,5 Mo et des cookies
  pour chaque visiteur, même celui qui vient voir sa note.
- **Un bouton « en direct » que l'admin active** : ni clé ni quota, mais un oubli
  laisse un faux direct toute la nuit. Reste un bon repli si la clé pose problème.
- **Un simple lien, sans état** : rien à construire, mais S4 n'est pas rempli.

## Conséquences

- La page garde son poids et ne pose aucun cookie tiers sans un geste du visiteur.
- Une page qui repose la question montre le direct avec trois minutes de retard au plus.
  Un direct imprévu, un jour sans édition diffusée, n'apparaît qu'à la prochaine ouverture
  de l'accueil.
- Un écart avec la maquette : une image fixe et un bouton, au lieu de la vidéo.
- Le lecteur demande au moins 400 × 300 pixels ([doc][lecteur]). Sur un téléphone de
  390 px, il ne tient pas : on y garde seulement « Regarder sur Twitch ».
- Il faut une application Twitch, créée par Charly, et sa clé à renouveler s'il la
  perd.

## À vérifier avant de construire

- Le nombre de fonctions permis par l'offre gratuite : le projet en a déjà 27. La
  [page des limites][limites] dit 100, une source plus ancienne disait 25.
- La période de ces 500 000 appels, que la page ne précise pas, et leur partage avec les
  autres fonctions.
- Combien de temps une instance de la fonction garde sa mémoire, donc le nombre réel
  d'appels à Twitch.
- Les mots « direct » et « chaîne suivie », à définir au glossaire avec #89, et la chaîne
  que montre l'accueil s'il y en a plusieurs.
- La réponse exacte pour une chaîne hors ligne (la documentation laisse entendre une
  liste vide) et la valeur réelle du quota par minute : aucun appel n'a été fait.
- Si un simple avertissement suffit pour ces cookies, ou s'il faut un vrai
  consentement : ce n'est pas un avis juridique.

> **Précision (2026-12-25, #124).** Ce qui a été tranché en construisant le direct :
>
> - **La chaîne montrée** est la première en direct dans l'ordre des chaînes suivies, pas dans
>   celui de Twitch. Aucune chaîne suivie : Twitch n'est pas appelé. Une vidéo **lancée** reste
>   sur sa chaîne tant que celle-ci diffuse, même si une chaîne mieux placée démarre : la fonction
>   rend donc toutes les chaînes en direct, dans l'ordre.
> - **La question** est un `GET ?organization=<nom court>`, sans corps ni en-tête : le navigateur
>   n'envoie pas d'abord une demande de permission (CORS). Des demandes simultanées n'en font
>   qu'une chez Twitch.
> - **Un échec** répond `503` sans dire pourquoi ; la raison va au journal de la fonction. Un échec
>   de Twitch est gardé 30 secondes. Sur l'accueil, il équivaut à « hors direct », sauf pendant un
>   direct : un échec isolé ne coupe pas la vidéo ouverte, un second de suite (deux minutes plus
>   tard) retire le bloc, et la question continue jusqu'à la fin de la panne.
>   La base a 1,5 seconde pour donner les chaînes, en plus des 3 de Twitch.
> - **« A lieu ce jour-là »** compare la date de l'édition au jour de Paris. Pour une ligue, les jours
>   de ses matchs à venir comptent aussi ([ADR 0062](0062-les-matchs-a-venir.md)). Un soir de ligue
>   sans match annoncé, le direct se voit en ouvrant l'accueil.
> - **Sous 448 px de large** (400 px, les marges et une barre de défilement), ni image ni lecteur. Un
>   lecteur ouvert s'arrête si l'écran devient plus étroit, au lieu de jouer caché.
> - **« Le match »** mène à l'édition diffusée de ce jour-là, s'il n'y en a qu'une ; sinon il manque. La
>   prochaine édition, qui laisse l'en-tête, passe dans l'agenda.
>
> **Reste à vérifier avec la vraie clé** : la réponse de Twitch pour une chaîne en direct et hors
> ligne, son quota, la durée de vie d'une instance, et le vrai lecteur sur l'adresse du site
> (`parent`). Les essais se font sur un faux Twitch.

[streams]: https://dev.twitch.tv/docs/api/reference/streams
[jeton]: https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/
[guide]: https://dev.twitch.tv/docs/api/guide/
[lecteur]: https://dev.twitch.tv/docs/embed/video-and-clips/
[appels]: https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations
[limites]: https://supabase.com/docs/guides/functions/limits
