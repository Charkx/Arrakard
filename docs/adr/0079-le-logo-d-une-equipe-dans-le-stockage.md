# 0079 — Le logo d'une équipe, envoyé par un admin et vérifié par le serveur

- **Statut** : Accepté
- **Date** : 2026-12-30
- **Amende** : [0015](0015-logos-hors-de-la-base.md) (la colonne qui désigne le logo, et le moment de sa reprise), [0041](0041-charte-de-la-maquette-v2.md) (les couleurs des emblèmes de région) et [0065](0065-la-v1-est-arretee-sans-bascule.md) (une troisième commande de l'outil de migration en ligne)
- **Complète** : [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (l'écu d'une équipe)

## Contexte

La maquette montre un logo dans l'écu de chaque équipe (#288). L'[ADR 0015](0015-logos-hors-de-la-base.md)
prévoit le stockage de fichiers, avec l'adresse dans `teams.logo_url`. Mais la migration de la v1 a
recopié les images elles-mêmes dans cette colonne : environ 2,5 Mo pour 32 équipes. Un site qui la
lirait avant la reprise chargerait tout cela à chaque page.

Il faut aussi un écran pour envoyer un logo, et un emblème pour les équipes d'un soir, qui n'en ont
jamais.

## Décision

**Un admin envoie une image déjà cadrée ; le serveur la vérifie, la range dans Supabase Storage sous
un nom tiré de son contenu, et l'équipe ne garde que ce nom.**

1. **Une colonne neuve, `logo_file`.** Elle contient `<équipe>/<empreinte>.<type>`. L'espace public
   `team-logos` contient l'image. `logo_url` ne sert plus qu'à la reprise, qui la vide.
2. **La même image a toujours le même nom.** L'empreinte est un SHA-256, coupé à 32 caractères. Une
   autre image a donc un autre nom : les navigateurs peuvent garder un logo un an, et rejouer la
   reprise ne crée pas de doublon.
3. **Le serveur juge les octets**, pas le nom du fichier ni le type annoncé (`readLogo`) : PNG, JPEG ou
   WebP, 512 Kio au plus. **Pas de SVG** : il peut contenir du code.
4. **Le cadrage se fait dans le navigateur**, qui envoie une image de 300 × 336, la forme de l'écu.
   Le principe « le navigateur ne calcule jamais une valeur qu'il enregistre » vise ce qui se déduit
   des faits, comme une note. Ici, l'image cadrée est ce que l'admin a choisi : c'est l'entrée de la
   commande, et le serveur la vérifie comme toute entrée.
5. **Une commande, `changeTeamLogo`**, pour donner, remplacer ou retirer. L'image est déposée pendant
   la transaction, 3 secondes au plus : une équipe ne désigne jamais une image absente. L'ancienne est
   supprimée après, sous un second verrou, si aucun admin ne l'a remise entre-temps.
6. **Sans logo, ou s'il ne charge pas, l'écu montre le tag** sur la couleur de l'équipe.
7. **Demacia, Noxus, Ionia et Zaun ont un emblème dessiné pour le site**, dans un seul fichier
   (`region-emblems.tsx`). Il se reconnaît au nom d'une équipe qui n'est pas permanente. Les autres
   régions gardent un écu neutre.
8. **Les logos de la v1 se reprennent depuis la base de la v2**, par une commande que Charly lance
   ([procédure](../operations/reprendre-les-logos.md)).

## Options écartées

- **Garder `logo_url`** : tant que la reprise n'est pas faite, elle contient des images entières.
- **Cadrer sur le serveur** : il faudrait une bibliothèque d'images, donc une dépendance.
- **Garder l'original et le cadrage** : un fichier et des réglages de plus, pour éviter de choisir de
  nouveau un fichier quand on veut recadrer.
- **Un nom au hasard**, comme les photos ([ADR 0075](0075-les-photos-discord-sont-copiees.md)) : une
  photo cache un compte privé, un logo n'a rien à cacher. Rejouer la reprise ferait des doublons.
- **Une liste des images à supprimer**, comme les photos : un logo oublié n'est pas une donnée privée.
  Une suppression manquée est notée dans les journaux, pas réessayée.
- **Reprendre les logos depuis une sauvegarde de la v1** : la base de la v2 les a déjà.

## Conséquences

- Coût : 0 €, aucune dépendance, aucune clé à créer pour le site.
- La migration part avant les fonctions, puis vient la reprise. Sans la migration, le site montre les
  écus au tag et cache le formulaire.
- Les couleurs des quatre emblèmes sont écrites en dur dans `region-emblems.tsx`. C'est une exception de
  plus à l'ADR 0041 : ce sont les teintes d'un dessin, pas celles du site, et aucun jeton ne les porte.
- Recadrer demande d'envoyer de nouveau le fichier.
- Un logo de la v1 est un carré : l'écu en rogne les bords. S'il est coupé, on l'envoie de nouveau.
- Les logos de la v1 en SVG ne sont pas repris. La commande les liste ; un admin les envoie en PNG.
- La reprise vide `logo_url` pour chaque équipe qui a son logo, repris ou donné par un admin : une fois
  passée, celui de la v1 ne revient plus.
- Dans l'espace admin, les brouillons d'une ligue ou d'un tournoi ne connaissent l'équipe que par son
  nom : leur écu garde le tag.
- Une équipe de tournoi non permanente qui porterait le nom d'une région en aurait l'emblème.
- La base locale et la CI n'ont pas de stockage : le dépôt et la suppression réels se vérifient en
  ligne ([mise en ligne](../operations/mise-en-ligne.md#vérifier-les-logos-déquipe)).
