# 0054 — S'inscrire à une édition par une commande

- **Statut** : Accepté
- **Date** : 2026-12-24
- **Amende** : [0005](0005-ecritures-par-commandes.md) (les inscriptions ne s'écrivent plus directement) et [0023](0023-ecritures-en-trois-couches.md) (`executeCommand` n'exige plus toujours un admin, ni ne recalcule toujours)
- **Complète** : [0053](0053-un-joueur-lit-sa-carte-par-une-fonction.md) (les lectures privées d'un joueur) et [0034](0034-fusionner-deux-profils.md) (le lien Discord est privé)
- **Complété par** : [0055](0055-personnaliser-sa-carte-par-une-commande.md) (une troisième commande ouverte aux membres)

## Contexte

Un joueur s'inscrit à une In House à venir sur la page de la soirée (ticket #53,
cas d'usage J3). L'ADR 0005 laissait le navigateur écrire l'inscription dans la
table, limitée par la base à la ligne du joueur. Cela ne suffit pas : il faut
refuser une édition commencée, une saison close, une édition pleine, et deux
joueurs qui visent la dernière place au même instant. Ces règles sont dans le
domaine, pas en SQL.

## Décision

**Un membre s'inscrit et se désinscrit par deux commandes, `register` et
`unregister`.** Elles suivent la chaîne commune : transaction, verrou de
l'organisation, journal. S'inscrire de nouveau change le rôle.

- **Une commande dit elle-même si elle est ouverte aux membres**
  (`openToMembers`). Sans cette mention, il faut être admin : un oubli ferme la
  porte au lieu de l'ouvrir. Un test vérifie que ces deux commandes sont les
  seules ouvertes.
- **L'entrée ne désigne personne.** Le serveur lit le compte Discord et son nom
  dans Supabase Auth. On n'inscrit donc que soi-même, sous son vrai nom.
- **Pas de recalcul** (`leavesProjections`) : aucune note ne dépend d'une
  inscription.
- **La règle d'ouverture est à un seul endroit**, `registrationsOpen` : une In
  House à venir, dont la saison n'est pas close. Le site l'utilise pour montrer le
  bouton, le serveur pour accepter. « À venir » se juge au jour de Paris.
- **La liste reste après la fermeture** (`registrationsListed`, décision de
  Charly, 2026-12-24). Le jour de la soirée, le bouton disparaît, mais on voit
  encore qui est attendu, jusqu'aux premiers résultats publiés.
- **La capacité se compte sous le verrou.** Une édition pleine répond
  `edition_full` (`409`). Un inscrit y change encore de rôle.
- L'inscription n'avance pas la version de l'édition : un admin qui la modifie au
  même moment n'est pas gêné. Pour la même raison, elle ne paraît pas dans
  « dernière modification par un autre admin ».

**Un membre sans carte liée s'inscrit avec son nom Discord** (décision de Charly,
2026-12-24). Le nom Discord est **toujours** enregistré, même avec une carte ; la
liste publique montre alors la carte à sa place. Si un admin délie ou archive la
carte plus tard, il ne reste que le nom Discord : l'ancien pseudo n'est écrit
nulle part dans l'inscription.

**La table ne se lit plus directement.** Deux lectures la remplacent :

- `edition_registrations_view`, publique : le nom, le rôle, et pour une carte sa
  note et son équipe. Elle s'appuie sur la fonction `public_registrations()`, qui
  lit le lien privé et rend soit la carte, soit le nom Discord, **jamais les
  deux**. Ni compte Discord, ni identifiant d'inscription, ni date ;
- `my_registration(edition)`, pour un joueur connecté : son rôle, s'il est
  inscrit. Elle reconnaît l'appelant elle-même, comme `my_card`.

## Options écartées

- **Garder l'écriture directe, avec des règles en SQL** : la règle « à venir »
  existerait deux fois, dans le domaine et dans la base.
- **Une seconde fonction d'exécution pour les membres** : le verrou et le journal
  existeraient deux fois.
- **Montrer le nom Discord à côté de la carte** : ce serait publier le lien que
  l'ADR 0034 a rendu privé.

## Conséquences

- Ouvrir un autre type d'édition : l'ajouter à la liste du domaine.
- S'inscrire est un geste public : un nom Discord sans carte devient visible. Qui
  regarde la liste avant et après qu'un admin lie ou délie une carte peut deviner
  le lien.
  On l'accepte : c'est le joueur qui a choisi de paraître.
- Les droits d'un membre viennent de la dernière synchronisation (ADR 0030).
  Quelqu'un qui quitte le Discord garde son inscription ; son adhésion retirée, il
  ne peut plus l'annuler lui-même. Un admin le fera (#120).
- **Limite : l'API publique rend encore les inscrits des éditions passées.** La
  page ne les montre plus après les premiers résultats, mais la vue ne filtre pas
  par date : la règle « à venir » serait alors écrite une seconde fois, en SQL.
- Les champs de la v1 (second rôle, rang, OP.GG) restent dans la table, mais
  aucune page ne les lit.
- Le site se redéploie avant la base. Sans la vue, il ne montre ni bouton ni
  liste. Les fonctions se mettent donc en ligne **avant** la migration, à
  l'inverse de l'ordre habituel ([mise en ligne](../operations/mise-en-ligne.md)).

> **Précision (2026-12-24, #120).** Un admin retire un inscrit par la commande
> `removeRegistration`, réservée aux admins, jusqu'aux premiers résultats publiés
> (`registrationsRemovable`), donc aussi le jour de la soirée, si la saison n'est
> pas clôturée. Le type de l'édition ne compte pas : une In House devenue un
> tournoi n'a plus de liste publique, mais garde ses inscrits, à retirer. Rien
> n'est retenu contre le joueur, qui peut se réinscrire (décisions de Charly).
>
> - L'admin lit la liste par `admin_registrations(org, edition)` (ADR 0031) :
>   la même que le public, avec l'identifiant de chaque inscription. Elle montre
>   aussi la carte ou le nom Discord, jamais les deux.
> - Le journal ne retient que l'édition et cet identifiant, ni nom ni compte
>   Discord. Une fois l'inscription retirée, il dit donc quel admin a retiré une
>   inscription, et quand, mais pas de qui elle était.
> - Le retrait ne paraît pas dans « dernière modification par un autre admin ».
>   Cette lecture ne rend que la dernière commande : le retrait cacherait la
>   saisie d'un autre admin, que le bandeau doit signaler.
