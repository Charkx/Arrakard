# 0072 — La nouvelle maquette précise la charte

- **Statut** : Accepté ; amende [0041](0041-charte-de-la-maquette-v2.md) ; complété par [0076](0076-le-blason-le-nom-et-les-violets.md) (logo, Kiona) ; précisé par [0077](0077-le-fond-choisi-passe-devant-la-photo.md)
- **Date** : 2026-12-29

## Contexte

L'ADR 0041 tire la charte de la maquette du 20 décembre 2026. Depuis, Charly a validé un
nouvel aperçu du site, qui raconte la vie de la communauté, et l'a choisi comme maquette du dépôt
(#280). Les couleurs, les blocs et les deux polices du site y sont les mêmes. Quatre points
changent, et l'ADR 0041 n'en dit rien ou dit autre chose : « les rôles s'écrivent », Kiona est
écartée, le logo n'est pas cité, la carte est passée aux surfaces de la charte.

L'aperçu reprenait les styles du vrai site à chaque construction. Une référence qui change avec le
site ne permet plus de le juger.

## Décision

La maquette officielle est [`docs/maquette/`](../maquette/README.md), figée : tout ce qu'elle
utilise est dans `src/`, sauf les images de Riot. La charte de l'ADR 0041 reste, avec quatre
précisions :

1. **Icônes de rôle.** L'icône du rôle accompagne chaque photo de profil. Deux exceptions : la
   très grande photo de la page d'un joueur, où le rôle est écrit à côté, et les très petites d'un
   tableau, où il a sa colonne. L'icône prend la couleur du texte voisin : un rôle n'a toujours pas
   de couleur. Elle a un nom, que lit un lecteur d'écran. L'avatar du glossaire (`PlayerAvatar`)
   montrera donc une photo quand le joueur en a une (#283), et ses initiales sinon.
2. **Kiona.** La maquette la montre à deux endroits : le nom « ARRAKARD » à côté du logo, et la
   carte (pseudo, note, sous-notes). Sa version gratuite n'autorise qu'un usage personnel : le site
   garde Bebas Neue partout tant que son autrice n'a pas donné son accord. La maquette la contient,
   comme la précédente : ce n'est pas le site, et l'ADR 0041 ne l'écartait que de lui. Si l'autrice
   refuse, elle en sort aussi.
3. **Logo.** L'en-tête et le pied de page montrent le vrai logo Arrakis. La maquette garde
   l'image de 70 px ; Charly en donnera une meilleure avant #284.
4. **Couleurs de la carte.** La carte reprend l'apparence de la v1 : un fond à la couleur de son
   palier, et la photo en plein cadre pour un Élite qui en a une, sous un voile sombre qui garde
   le texte lisible. Elle porte aussi l'icône du rôle, trois badges au plus, à contour de la
   couleur de leur rareté, le logo et le nom de l'équipe (Arrakis sans équipe) et la saison. Ces
   couleurs restent propres à la carte et aux badges : aucune page ne les reprend pour autre chose.

## Options écartées

- **Laisser la maquette lire les styles du site** : elle changerait à chaque ticket qui la suit.
- **Garder les deux maquettes navigables** : on ne saurait plus laquelle suivre. L'ancienne page
  reste dans l'historique git, et ses captures encore utiles à part.
- **Mettre Kiona sur le site dès maintenant** : sa licence ne le permet pas.
- **Attendre un logo en grande taille** : il ne bloque aucun ticket avant #284.

## Conséquences

- Les tickets #282 à #298 suivent les captures de `docs/maquette/screens/`. Le site actuel ne
  leur ressemble pas encore : la charte change ticket après ticket.
- Les pages que la nouvelle maquette ne montre pas (admin, « Comment ça marche », notes de patch…)
  gardent leurs captures dans `screens/ancienne/`.
- Dans la maquette, les quatre couleurs de rareté sont écrites en dur. Le ticket #286 en fera des
  jetons, comme le demande l'ADR 0041.
- Un style corrigé sur le site ne l'est pas dans la maquette : c'est voulu.
- Sans réseau, la maquette s'ouvre, mais sans les images des champions et des profils.
- Si Kiona est refusée, l'en-tête et la carte garderont une autre police que la maquette.
