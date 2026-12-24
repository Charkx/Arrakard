# 0053 — Un joueur connecté lit sa carte par une fonction

- **Statut** : Accepté
- **Date** : 2026-12-23
- **Amende** : [0030](0030-le-role-admin-vient-de-discord.md) (les pages publiques chargent la connexion si une session est enregistrée)
- **Complète** : [0031](0031-lectures-admin-par-fonctions.md) (les lectures réservées) et [0034](0034-fusionner-deux-profils.md) (le lien Discord est privé)
- **Complété par** : [0054](0054-s-inscrire-par-une-commande.md) (un joueur lit son inscription) et [0055](0055-personnaliser-sa-carte-par-une-commande.md) (il lit ses propres choix)

## Contexte

La barre du site montre au joueur connecté une pastille avec son pseudo et sa
note, qui mène à sa carte (ticket #111). Le site connaît le compte Discord qui
s'est connecté, mais pas la carte qui lui est liée : ce lien,
`players.discord_user_id`, est privé (ADR 0034). Seuls les admins le lisent, par
`admin_profiles` (ADR 0031).

## Décision

**Un joueur connecté lit sa carte par une fonction SQL, `my_card(org)`**, aux
droits de son propriétaire (`security definer`, `search_path` vide). Elle rend
l'identifiant du joueur, son pseudo, et sa note et son palier de la saison
active s'il en a. Elle ne rend rien si aucune carte n'est liée au compte, ou si
le profil est fusionné ou archivé.

Ce qui protège les autres joueurs :

- **elle ne reçoit que l'organisation.** Aucun argument ne désigne un joueur ni un
  compte : on ne peut pas demander la carte de quelqu'un d'autre ;
- **elle reconnaît l'appelant elle-même**, par `auth_discord_user_id()`, qui lit
  l'identité dans `auth.identities`. Ni le navigateur ni l'utilisateur ne peuvent
  la changer ;
- **elle ne rend jamais le compte Discord** ;
- un visiteur ne peut pas l'exécuter : `authenticated` seulement.

Ce filtre tient lieu de la vérification par laquelle l'ADR 0031 fait commencer
une lecture d'admin : il n'y a pas de rôle à vérifier, chacun lit la sienne.

Côté site, `myCard()` rejoint `AuthSource`. L'ADR 0030 ne chargeait la
bibliothèque de connexion que sur les pages qui servent à se connecter ou à
administrer. **La barre est sur toutes les pages : elles la chargent maintenant
aussi, mais seulement si une session est enregistrée dans le navigateur.** Un
visiteur ne télécharge rien de plus (ADR 0024), et la bibliothèque reste hors des
fichiers que cite `index.html`.

## Options écartées

- **Une vue** : les nôtres lisent avec les droits de l'appelant
  (`security_invoker`), qui n'a pas accès au lien. Une vue aux droits de son
  propriétaire marcherait, mais contournerait les droits des tables sans que rien
  dans son usage ne le signale. Une fonction le dit, et ses droits se testent.
- **Rendre la colonne publique** : n'importe qui saurait quel compte Discord est
  derrière chaque carte, ce que l'ADR 0034 a retiré.
- **Une politique qui montre sa propre ligne** : les politiques choisissent des
  lignes, pas des colonnes. Il faudrait rouvrir la colonne à tous les connectés,
  sur une table dont toutes les lignes sont publiques.
- **Une Edge Function** : une couche de plus pour une lecture que la base sait
  protéger (même choix que l'ADR 0031).

## Conséquences

- La personnalisation de la carte (#110) pourra s'appuyer sur la même réponse pour
  savoir si une carte est « la mienne ». L'écriture devra refaire sa propre
  vérification côté serveur.
- Le site se redéploie avant la base. Tant que la migration n'est pas en ligne, la
  lecture échoue : la barre garde le menu du compte et n'affirme pas qu'aucune
  carte n'est liée.
- Si aucune carte n'est liée à un compte, ou si ce n'est pas la bonne, seul un
  admin peut corriger le lien (`linkDiscordAccount`).
- Un joueur connecté télécharge la bibliothèque de connexion (26 kB compressés) dès
  sa première page, après l'affichage de celle-ci.
