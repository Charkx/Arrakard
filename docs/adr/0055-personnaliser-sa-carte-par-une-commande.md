# 0055 — Personnaliser sa carte par une commande, titres jugés par le domaine

- **Statut** : Accepté, précisé par [0077](0077-le-fond-choisi-passe-devant-la-photo.md), complété par [0078](0078-les-badges-affiches-sur-une-carte.md) (les badges) et le 2026-12-31 (la fenêtre, le lien DPM)
- **Date** : 2026-12-24
- **Amende** : [0005](0005-ecritures-par-commandes.md) (la personnalisation ne s'écrit plus directement)
- **Complète** : [0009](0009-serialiser-et-journaliser-les-commandes.md) (une commande peut taire une partie de son entrée au journal), [0053](0053-un-joueur-lit-sa-carte-par-une-fonction.md) (les lectures privées d'un joueur) et [0054](0054-s-inscrire-par-une-commande.md) (les commandes ouvertes aux membres)

## Contexte

Un joueur choisit le titre et le fond de sa carte, et déclare ses comptes Riot
(ticket #110, cas d'usage J2). L'ADR 0005 le laissait écrire directement dans la
base, comme en v1. Mais une option dépend du palier, et un titre de statistiques :
ces règles sont dans le domaine, et le serveur doit les vérifier.

Autre problème : `card_customizations` se lisait **en entier sans connexion**,
comptes secondaires compris. Un joueur ne veut pas forcément dire lesquels sont à lui.

## Décision

**Un joueur personnalise sa carte par la commande `customizeCard`**, ouverte aux
membres. Il n'y a plus aucune écriture directe dans la base.

- **L'entrée ne désigne personne** : le serveur trouve la carte par le compte
  Discord. Sans carte, ou si son profil est fusionné ou archivé, il répond
  `not_found`.
- **Seul ce qui change est envoyé.** Le reste ne bouge pas ; `null` retire un choix,
  et c'est toujours permis.
- **Le titre demande le palier Argent, le fond le palier Élite.** Sinon, le serveur
  répond `option_locked` (`409`).

**Les 30 titres de la v1 qui viennent des statistiques reviennent, avec les mêmes
seuils** (décision de Charly, 2026-12-24). Ils comptent tous les matchs publiés ; la
note et les sous-notes sont celles de la saison active.

- **La règle est à un seul endroit**, `unlockedTitles`, dans le domaine. La base ne
  donne que des totaux, par la vue `player_card_view`. Le site et le serveur lisent
  cette même vue : ils jugent sur les mêmes chiffres.

**Un choix enregistré ne s'efface jamais tout seul.** La carte montre seulement ce
qu'elle permet aujourd'hui (`shownCustomization`) :

- le joueur descend de palier, ou une correction lui fait perdre un titre : le choix
  est gardé, caché, et revient avec la condition ;
- un titre ou un fond de la v1 que la v2 ne connaît pas, dont les 6 titres de
  prestige liés aux badges : gardé, caché. Le lot 2 (#117) pourra les reprendre ;
- `selected_badges` : aucune commande n'y touche avant le lot 2.

**Seul le compte Riot principal est public** (décision de Charly, 2026-12-24), avec
un lien OP.GG sur le profil.

- La base calcule la colonne `main_riot_id`. Le public ne lit que cette colonne, le
  titre et le fond ; plus la liste, ni les badges. Rien d'un joueur archivé.
- `my_customization(org)` rend au joueur connecté ses propres choix, tous comptes
  compris. Elle reconnaît l'appelant elle-même, comme `my_card`.
- **Le journal ne retient que le nombre de comptes** (`loggedInput`) : les admins le
  lisent.
- **Le premier compte ajouté devient le principal, donc public**, même si le joueur
  l'écrit et enregistre sans cliquer « Ajouter ». Il ne voit alors pas « Principal,
  public » à côté du compte : c'est la phrase au-dessus de la liste qui le prévient,
  et dit comment le garder privé (« Aucun compte public »).
- Retirer le compte principal n'en désigne pas un autre : ce serait publier un compte
  privé sans le demander.

## Options écartées

- **Garder l'écriture directe, avec des règles en SQL** : les 30 conditions
  existeraient deux fois.
- **Écrire les titres débloqués dans une projection** : une table de plus à
  recalculer, alors que quelques totaux suffisent pour 260 joueurs.
- **Effacer un choix qui n'est plus permis** : une mauvaise soirée ferait perdre son
  réglage au joueur.
- **Une fonction publique qui trie les comptes** : la colonne calculée suffit, sans
  code qui passe outre les droits.

## Conséquences

- Ajouter un titre : une ligne dans le domaine, une dans le contrat (un test compare
  les deux listes), un libellé en français et en anglais. Pas de migration.
- Le compte principal choisi dans la v1 est public d'office : il l'était déjà.
- Le site mène toujours au serveur Europe de l'Ouest d'OP.GG, comme la v1.
- Les autres pages qui montrent des cartes gardent l'allure du palier. La vue permet
  de les suivre plus tard, sans changer la base.
- Le site se redéploie avant la base. Sans la vue, il ne montre ni choix ni bouton.
  La fonction se met donc en ligne **avant** la migration, comme pour l'ADR 0054
  ([mise en ligne](../operations/mise-en-ligne.md)).

> **Précision (2026-12-26, #223).** L'accueil, le podium, la page d'une équipe et l'équipe
> championne d'une édition montrent aussi les trois champions, le titre et le fond, sans
> migration. Une fois la page affichée, le site lit `player_profile_view` et
> `player_card_view` pour les seuls joueurs dont il montre la carte : les mêmes données et la
> même règle que le profil. Si une lecture échoue, la carte s'en passe. Même sur une édition
> d'une saison close, ce sont les champions et les choix **d'aujourd'hui** ; l'album suit
> sa propre règle (#225, plus bas).

> **Précision (2026-12-26, #224).** Les participants d'un événement externe suivent la règle
> de #223, avec leur note de la saison de l'événement. Hors saison, il n'y a pas de note à
> montrer : ils restent en tuiles, à leur nom.

> **Précision (2026-12-26, #225).** Les cartes de l'album, bilan compris, montrent les champions
> les plus joués **de la saison de l'album**, sans titre ni fond. Le site les compte à la lecture
> sur les matchs publiés de cette saison (`player_matches_view`), avec la règle du domaine
> (`cardChampions`), la même que la frise : rien n'est stocké, donc une correction se voit
> aussitôt. Comme sur le profil, tous les matchs publiés comptent, même ceux qu'une formule
> écarterait de la note ; la frise, elle, s'en tient aux matchs qui comptent dans la note.
> Si la lecture échoue, la carte s'en passe.

> **Précision (2026-12-29, #285).** Un Élite a sa photo en plein cadre (ADR 0072). S'il a choisi un
> fond, le fond passe devant : [ADR 0077](0077-le-fond-choisi-passe-devant-la-photo.md).

> **Complété le 2026-12-31** (#290) : le choix se fait dans une fenêtre, « Personnaliser ma page », à la
> place du panneau dans la page. La maquette n'y met que la photo et les badges ; Charly garde tout ce que
> le site permet : photo, badges, titre, fond et comptes Riot. Sur ordinateur, la carte est à côté des
> choix et les montre avant l'enregistrement ; sur téléphone, elle n'y est pas. La carte de la page, elle,
> ne montre que les choix enregistrés. Fermer la fenêtre abandonne les choix en cours, sauf la photo, qui
> part tout de suite ; pendant un envoi, elle ne se ferme pas.
>
> Le compte Riot principal mène aussi à DPM (`dpm.lol`). Son nom ne s'écrit plus dans la bannière : les
> boutons « OP.GG » et « DPM » le portent dans leur adresse, et le disent aux lecteurs d'écran.
