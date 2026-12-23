# 0046 — L'annonce Discord part après la publication, par un webhook

- **Statut** : Accepté
- **Date** : 2026-12-23

## Contexte

Chaque publication s'annonce sur Discord, avec le lien de son récap (cas d'usage
S3). Discord peut être en panne, et un message envoyé ne s'annule pas, alors
qu'une commande s'exécute dans une transaction qui, elle, peut s'annuler
([ADR 0023](0023-ecritures-en-trois-couches.md)). Deux organisations partagent
la même base : `arrakis` et `arrakis-essai`, qui ne doit rien annoncer.

## Décision

1. **Publier, puis annoncer.** `publishAndAnnounce` exécute la commande
   `publishEdition`, attend que sa transaction soit validée, puis poste le
   message. Un échec ne défait pas la publication.
2. **La réponse dit ce qu'est devenue l'annonce** (`announcement`) : `sent`,
   `failed` ou `not_configured`. Un envoi ou un échec laisse aussi une ligne
   `announcePublication` au journal des commandes.
3. **Un webhook par organisation**, dans un secret des Edge Functions nommé
   d'après elle : `DISCORD_WEBHOOK_URL_ARRAKIS`. Sans ce secret, l'organisation
   publie sans annoncer. L'adresse du site vient de `SITE_URL`.
4. **Le message est court**, en français puis en anglais, avec un seul lien. Il ne
   prévient personne, même si une édition s'appelle « @everyone ».

## Options écartées

- **Poster dans la transaction** : un message pourrait annoncer une publication
  annulée, et une panne de Discord bloquerait la publication.
- **Une file d'attente avec de nouveaux essais** : plus sûre, mais une table et
  une tâche planifiée pour quelques messages par mois. L'admin peut poster le
  lien à la main.
- **Un bot Discord** : à héberger et à surveiller, pour un seul message.
- **Le webhook dans la table `organizations`** : cette adresse suffit pour écrire
  dans le salon. C'est un secret, il ne va pas dans une table.

## Conséquences

- Si le serveur s'arrête entre la publication et le message, rien n'est annoncé
  et rien ne le dit. On l'accepte.
- L'admin attend Discord cinq secondes au plus.
- Une erreur n'écrit jamais l'adresse du webhook dans le journal.
- Le message ne change pas si un match est corrigé ensuite ; le récap, si
  ([ADR 0012](0012-publier-les-resultats.md)).
- L'écran de publication (#112) affichera le sort de l'annonce.
