# 0076 — Le blason, le nom et les violets du logo

- **Statut** : Accepté ; amende [0041](0041-charte-de-la-maquette-v2.md) (couleurs) et
  [0072](0072-la-nouvelle-maquette-precise-la-charte.md) (logo, Kiona, police de la carte) ;
  amendé par [0084](0084-la-recherche-filtre-dans-le-navigateur.md) (le blason seul sous 360 px)
- **Date** : 2026-12-30

## Contexte

L'ADR 0072 attendait un meilleur logo avant #284. Charly a choisi la marque du site le
30 décembre 2026, d'après la charte graphique d'Arrakis. Ses choix remplacent la maquette là où
elle dit autre chose.

Le logo Arrakis s'écrit dans des lettres proches de Kiona, dont la version gratuite n'autorise
qu'un usage personnel. Et son violet est plus sombre que celui des boutons du site.

## Décision

1. **Blason.** Le « A » officiel, blanc, sur un ciel violet nuit, dans l'hexagone des photos de
   profil. Il est redessiné en SVG, sans photo. C'est aussi l'icône de l'onglet.
2. **Nom.** ARRAKARD dans les lettres du logo ARRAKIS : des A sans barre, et les deux premiers R en
   miroir. ARRA en violet clair, KARD en blanc. Ce sont des tracés, pas une police. L'onglet dit
   « Arrakard » lui aussi : Arrakis reste le nom de la communauté.
3. **Couleurs.** `--brand-violet-button` devient `#3c2492`, sous un texte blanc ; au survol,
   `#4d33ad`. `--surface-raised` devient `#1b1442`, pour les boutons secondaires et les fonds
   surélevés. Les violets clairs restent pour les textes et les accents.
4. **Polices.** Bebas Neue et DM Sans, partout. Ni Kiona ni Quicksand sur le site. La maquette
   quitte Kiona aussi, carte comprise.
5. **Menu.** Quatre liens pour l'instant : Hub, Événements, Joueurs, Saisons. « Équipes » arrivera
   avec sa page (#291). « Saisons » mène au classement tant que la page des saisons (#293)
   n'existe pas.

## Options écartées

- **Le blason avec la photo du ciel** : 600 Ko, pour un dessin de 38 px.
- **Écrire les SVG dans le code React** : l'onglet a besoin d'un fichier. Le dessin existerait deux
  fois.
- **Le nom en plus petit sur tablette** : à 768 px, à côté d'un long pseudo, il ne se lirait plus.
- **Garder la page « Classement » dans le menu** : le lien changerait de nom une seconde fois avec
  #293.

## Conséquences

- Le blason et le nom sont deux fichiers de `frontend/public/brand/`, de moins de 5 Ko chacun.
  L'en-tête, le pied de page et l'onglet lisent les mêmes.
- Un fichier SVG ne lit pas les jetons du site : ses couleurs y sont recopiées. C'est une exception
  de plus à l'ADR 0041. Un test vérifie que chacune est celle d'un jeton.
- `#3c2492` se détache peu du fond de page (1,8:1). Un filet `--line-strong` entoure donc les
  boutons violets.
- Entre 600 et 1023 px, l'en-tête ne montre que le blason : à 768 px, le pseudo du compte a autant
  de place que sur ordinateur. Sur téléphone, le nom rétrécit s'il manque de place.
- Un seul bouton pour tout le site, `Button`, dans `frontend/src/shared/components/`, à la forme de
  la maquette. Trois variantes : principal (violet), discret (fond surélevé), texte. « S'inscrire »,
  lavande jusque-là, est violet. Restent à part les boutons Twitch, à la couleur de Twitch, et
  « Aller au contenu », en lavande pour se voir par-dessus l'en-tête.
- Le ciel étoilé derrière les bannières viendra avec leurs pages (#290, #291, #292 et #295), sur le
  site comme dans la maquette.
- Dans la maquette, l'écu de la carte d'un joueur sans équipe montre le « A » sur un bleu nuit,
  `#11125c`. Cette couleur reste propre à la carte.
- Les lettres sont redessinées, mais elles ressemblent beaucoup à celles de Kiona. Charly a choisi,
  le 30 décembre 2026, de les mettre en ligne sans attendre l'accord de son autrice, qui reste à
  demander. Si elle refuse, le nom repasse en Bebas Neue ; le blason ne change pas.
