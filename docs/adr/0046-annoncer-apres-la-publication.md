# 0046 — L'annonce Discord part après la publication, par un webhook

- **Statut** : Accepté ; amendé par [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md) (le lien mène à la page de l'événement)
- **Date** : 2026-12-23
- **Amende** : [0008](0008-multi-tenant-et-portabilite.md) (point 4) ; **précise** [0009](0009-serialiser-et-journaliser-les-commandes.md)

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
   `announcePublication` au journal des commandes. L'ADR 0009 garde les échecs
   de commandes hors du journal ; ici la commande a réussi, et les admins, qui
   lisent le journal, doivent savoir que le message n'est pas parti.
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
  dans le salon. L'ADR 0008 range la configuration d'une structure dans cette
  table, mais un secret n'y a pas sa place.

## Conséquences

- Si le serveur s'arrête entre la publication et le message, rien n'est annoncé
  et rien ne le dit. On l'accepte.
- L'admin attend Discord cinq secondes au plus. Au-delà, `failed` veut dire « non
  confirmé » : regarder le salon avant de poster le lien à la main.
- Une erreur n'écrit jamais l'adresse du webhook dans le journal.
- Le message ne change pas si un match est corrigé ensuite ; le récap, si
  ([ADR 0012](0012-publier-les-resultats.md)).
- L'écran de publication (#112) affichera le sort de l'annonce.
