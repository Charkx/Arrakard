# 0075 — Les photos Discord sont copiées, sous un nom au hasard

- **Statut** : Accepté
- **Date** : 2026-12-29
- **Complète** : [0030](0030-le-role-admin-vient-de-discord.md) (ce que fait la connexion), [0055](0055-personnaliser-sa-carte-par-une-commande.md) (ce qu'un joueur choisit) et [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (l'icône de rôle)

## Contexte

La maquette montre la photo Discord de chaque joueur (#283). Or l'adresse d'une photo chez Discord
contient l'identifiant du compte (`cdn.discordapp.com/avatars/<compte>/…`), et le lien entre un
joueur et son compte est privé ([ADR 0034](0034-fusionner-deux-profils.md)). Mettre cette
adresse sur le site le rendrait public.

Il y a environ 260 joueurs. Une image de 256 px pèse quelques dizaines de Kio au plus : le tout
tient très loin sous les limites gratuites de Supabase.

## Décision

**À la connexion, le serveur copie la photo dans Supabase Storage, sous un nom tiré au hasard.**
Le public ne voit que cette copie.

1. **Ce qui est enregistré.** Dans `discord_photos`, par compte Discord : le nom de l'image,
   l'empreinte que Discord donne à la photo (pour ne pas recopier la même), et « retirée ou non ».
   L'image est dans l'espace public `player-photos`. Aucune des deux tables ne se lit sans le serveur.
2. **Ce qui est public** : la fonction `player_photos(org)`, qui rend un joueur et un nom d'image.
   Ni compte, ni empreinte. Un profil fusionné ou archivé n'y est pas.
3. **La photo vient de Discord, jamais du navigateur.** Le serveur prend l'empreinte dans le compte
   que Supabase Auth tient à jour, et refait l'adresse lui-même. Il n'appelle que
   `cdn.discordapp.com`, refuse tout renvoi, attend 3 secondes au plus, prend 512 Kio au plus et
   vérifie dans les octets que c'est une image WebP.
4. **Une panne n'empêche jamais de se connecter.** La photo d'avant reste, ou les initiales.
5. **Retirer sa photo** est une commande, `changePhoto`, ouverte aux membres. L'image est supprimée
   du stockage, pas seulement cachée, et aucune connexion ne la ramène. Le même bouton la remet.
   Délier la carte ou archiver le joueur la fait disparaître du site aussitôt ; l'image est
   supprimée au passage suivant du ménage.
6. **Rien ne traîne.** Une image à supprimer est inscrite dans `photo_deletions` jusqu'à ce que le
   stockage ait confirmé. S'il ne répond pas, la prochaine connexion de n'importe qui réessaie.
7. **La photo suit le compte, pas le joueur.** Après une fusion ou un nouveau lien, elle est au bon
   endroit sans code en plus.
8. **Les icônes de rôle sont celles de League of Legends**, comme dans la maquette : décision de
   Charly du 2026-12-29, après deux essais d'icônes dessinées pour le site, peu lisibles. Les règles
   de Riot ([Legal Jibber Jabber](https://www.riotgames.com/en/legal)) permettent les projets de fans
   gratuits, sans parler des icônes de rôle. Le pied de page porte le texte qu'elles demandent. Riot
   peut demander de les retirer : elles sont dans un seul fichier, `RoleIcon.tsx`.
   En plus des exceptions de l'ADR 0072, l'icône manque sur la pastille du compte et dans les
   listes de hausses et de nouveaux d'un récap, dont les données n'ont pas le rôle, et chez les
   inscrits de l'espace admin, déjà rangés par rôle.

## Combien de temps survit une photo retirée

Le site cesse de la montrer au clic, et pour les autres visiteurs à leur prochain chargement. Mais
un navigateur ou le réseau de Supabase peut garder l'image **une heure** (`max-age=3600`) pour qui a
déjà son adresse. Une copie faite à la main par un visiteur, elle, ne se rattrape pas.

## Options écartées

- **Un relais** (une Edge Function qui va chercher l'image à chaque affichage) : rien à stocker,
  mais une page de 40 joueurs ferait 40 appels de fonction, plus lents, comptés dans le quota, et la
  photo dépendrait de Discord à chaque visite.
- **L'image dans la base** : elle grossirait la base et chaque sauvegarde
  ([ADR 0015](0015-logos-hors-de-la-base.md)).
- **L'adresse de Discord, derrière une vue** : quelle que soit la vue, le navigateur du visiteur la
  verrait.
- **Ne garder que « cachée »** : l'image resterait à son adresse après le retrait.
- **Un nom tiré du compte par un calcul** : quelqu'un qui connaît des comptes pourrait refaire le
  calcul et retrouver le joueur.

## Conséquences

- Coût : 0 €. Rien à créer à la main : la migration crée l'espace de stockage, et Supabase donne aux
  fonctions la clé qu'il faut (`SUPABASE_SERVICE_ROLE_KEY`).
- La migration part avant les fonctions. Sans elle, le site garde les initiales et cache le réglage.
- Si un admin lie une carte après la connexion du joueur, la photo arrive à la connexion suivante, ou
  par le bouton « Afficher ma photo Discord ».
- Il faut être membre du serveur Discord pour lancer la commande. Qui l'a quitté demande à un admin
  de délier sa carte.
- Une photo que Discord connaît est visible par tous dès la connexion, sans accord préalable : c'est
  le choix du ticket. Le bouton de retrait en est la contrepartie.
- La base locale et la CI n'ont pas le service de stockage : la copie et la suppression réelles se
  vérifient en ligne, à la main ([mise en ligne](../operations/mise-en-ligne.md#vérifier-les-photos-discord)).
