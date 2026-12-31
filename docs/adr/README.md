# Architecture Decision Records

Un ADR consigne **une** décision structurante : son contexte, le choix fait,
les options écartées et les conséquences. Il ne se modifie pas après
acceptation. Si une décision change, on écrit un nouvel ADR qui _remplace_
l'ancien, et on met à jour le statut de l'ancien.

## Quand en écrire un

Dès qu'un choix est coûteux à défaire, ou qu'un nouveau contributeur se
demanderait « pourquoi c'est fait comme ça ? ».

## Comment

1. Copier [`template.md`](template.md) vers `NNNN-titre-court.md`.
2. Statut `Proposé`, puis ouvrir une PR.
3. Passer en `Accepté` une fois la décision prise.

## Index

| #                                                            | Décision                                                             | Statut                                                |
| ------------------------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------- |
| [0001](0001-monorepo-et-domaine-pur.md)                      | Monorepo TypeScript avec un domaine pur                              | Accepté                                               |
| [0002](0002-supabase-source-de-verite.md)                    | Supabase comme backend et source de vérité                           | Accepté, amendé par 0065                              |
| [0003](0003-faits-et-projections.md)                         | Séparer les faits des projections                                    | Accepté, amendé par 0060, précisé par 0081            |
| [0004](0004-identite-joueur-par-id.md)                       | Identifier les joueurs par un identifiant stable                     | Accepté, complété par 0068                            |
| [0005](0005-ecritures-par-commandes.md)                      | Écritures par commandes transactionnelles                            | Accepté, amendé par 0054 et 0055                      |
| [0006](0006-tdd-et-golden-master.md)                         | TDD et golden master avant toute réécriture                          | Accepté                                               |
| [0007](0007-evolution-de-la-note.md)                         | Faire évoluer la note par étapes isolées                             | Accepté, complété par 0060                            |
| [0008](0008-multi-tenant-et-portabilite.md)                  | Préparer le multi-tenant et la portabilité                           | Accepté, amendé par 0046 et 0060                      |
| [0009](0009-serialiser-et-journaliser-les-commandes.md)      | Sérialiser et journaliser les commandes                              | Accepté, précisé par 0046, complété par 0055          |
| [0010](0010-travailler-avec-un-agent.md)                     | Travailler avec un agent : trois portes, trois modes                 | Accepté, amendé par 0043 et 0066                      |
| [0011](0011-livrer-par-tranches.md)                          | Livrer par tranches, la lecture d'abord                              | Accepté, amendé par 0065                              |
| [0012](0012-publier-les-resultats.md)                        | Publier les résultats : brouillon, aperçu, récap                     | Accepté, précisé par 0044, complété par 0048          |
| [0013](0013-statut-d-edition-deduit.md)                      | Déduire le statut d'une édition                                      | Accepté, amendé par 0069                              |
| [0014](0014-une-seule-periode-la-saison.md)                  | Une seule période de compétition : la saison                         | Accepté                                               |
| [0015](0015-logos-hors-de-la-base.md)                        | Stocker les logos d'équipe hors de la base                           | Accepté, amendé par 0079                              |
| [0016](0016-perimetre-repris-de-la-v1.md)                    | Ne reprendre de la v1 que ce qui sert                                | Accepté                                               |
| [0017](0017-outils-du-site.md)                               | Les outils du site : React, Vite et Tailwind                         | Accepté, en partie remplacé par 0041, amendé par 0057 |
| [0018](0018-deux-langues-dictionnaire-maison.md)             | Deux langues, un dictionnaire maison                                 | Accepté, amendé par 0057                              |
| [0019](0019-lire-la-base-depuis-le-site.md)                  | Lire la base depuis le site                                          | Accepté                                               |
| [0020](0020-heberger-le-site-en-lecture.md)                  | Héberger le site en lecture                                          | Accepté, amendé par 0057 et 0065                      |
| [0021](0021-staging-jusqu-a-la-bascule.md)                   | Le projet v2 sert de staging jusqu'à la bascule                      | Accepté, amendé par 0065                              |
| [0022](0022-perimetre-de-la-tranche-2.md)                    | Le périmètre de la tranche 2                                         | Accepté                                               |
| [0023](0023-ecritures-en-trois-couches.md)                   | Les écritures en trois couches                                       | Accepté, complété par 0042, amendé par 0054           |
| [0024](0024-lire-avec-postgrest-js.md)                       | Lire la base avec postgrest-js                                       | Accepté                                               |
| [0025](0025-un-front-un-back.md)                             | Un front, un back                                                    | Accepté                                               |
| [0026](0026-la-chaine-http-des-commandes.md)                 | La chaîne HTTP des commandes                                         | Accepté, complété par 0059                            |
| [0027](0027-statut-calcule-a-l-affichage.md)                 | Le statut d'une édition se calcule à l'affichage                     | Accepté                                               |
| [0028](0028-brouillons-caches-par-les-droits.md)             | Les brouillons, cachés par les droits d'accès                        | Accepté, précisé par 0045, complété par 0048          |
| [0029](0029-le-site-par-fonctionnalite.md)                   | Le site rangé par fonctionnalité                                     | Accepté                                               |
| [0030](0030-le-role-admin-vient-de-discord.md)               | Le rôle admin vient de Discord, à chaque connexion                   | Accepté, amendé par 0053                              |
| [0031](0031-lectures-admin-par-fonctions.md)                 | L’espace admin lit par des fonctions réservées                       | Accepté, complété par 0042 et 0053                    |
| [0032](0032-une-saison-close-ne-recoit-plus-de-match.md)     | Une saison clôturée ne reçoit plus de match                          | Accepté, amendé par 0049 et 0060                      |
| [0033](0033-transferts-dates-du-jour.md)                     | Les transferts sont datés du jour, l'archivage libère les joueurs    | Accepté, précisé par 0068, complété par 0082          |
| [0034](0034-fusionner-deux-profils.md)                       | Fusionner deux profils, lier une carte à Discord                     | Accepté, amendé par 0036, complété par 0053 et 0054   |
| [0035](0035-editions-saisies-par-l-admin.md)                 | Les éditions saisies par l'admin, et leur archivage                  | Accepté                                               |
| [0036](0036-la-fusion-suit-le-plan-du-domaine.md)            | La fusion suit le plan du domaine                                    | Accepté                                               |
| [0037](0037-saisir-un-match-a-la-main.md)                    | Saisir un match à la main                                            | Accepté, précisé par 0047 et 0071                     |
| [0038](0038-importer-un-fichier-excel.md)                    | Importer le fichier Excel d'une édition                              | Accepté, complété par 0039, précisé par 0071          |
| [0039](0039-decider-a-l-import.md)                           | Décider à l'import, et ne jamais importer deux fois                  | Accepté, précisé par 0047, amendé par 0049            |
| [0040](0040-lots-de-la-maquette-et-tranches.md)              | Les lots de la maquette V2 et les tranches                           | Accepté, amendé par 0065                              |
| [0041](0041-charte-de-la-maquette-v2.md)                     | La charte de la maquette V2                                          | Accepté, amendé par 0072, 0076 et 0079                |
| [0042](0042-l-apercu-se-lit-par-une-edge-function.md)        | L'aperçu d'une publication se lit par une Edge Function              | Accepté, complété par 0059                            |
| [0043](0043-l-agent-seul-jusqu-a-la-bascule.md)              | L'agent seul jusqu'à la bascule, et le modèle selon le mode          | Accepté, amendé par 0051 et 0066                      |
| [0044](0044-le-recap-est-une-projection-publique.md)         | Le récap d'une publication est une projection publique               | Accepté, complété (0047, 0048), amendé (0070, 0080)   |
| [0045](0045-les-publications-des-editions-de-la-v1.md)       | Les publications des éditions de la v1                               | Accepté, complété par 0048 et le 2026-12-29           |
| [0046](0046-annoncer-apres-la-publication.md)                | L'annonce Discord part après la publication, par un webhook          | Accepté, amendé par 0080                              |
| [0047](0047-la-finale-se-marque-a-la-saisie.md)              | La finale se marque à la saisie                                      | Accepté, précisé par 0068 et 0074                     |
| [0048](0048-la-publication-designe-le-mvp.md)                | La publication désigne le MVP de soirée                              | Accepté, complété par 0049                            |
| [0049](0049-corriger-et-supprimer-un-match.md)               | Corriger ou supprimer un match                                       | Accepté, complété par 0050, amendé par 0052 et 0074   |
| [0050](0050-changer-le-mvp-sans-publier.md)                  | Changer ou retirer le MVP de soirée sans publier                     | Accepté, complété par 0052                            |
| [0051](0051-autonomie-sur-les-lots-de-la-maquette.md)        | L'autonomie couvre les lots de la maquette, avec une pause           | Accepté, amendé par 0066                              |
| [0052](0052-le-mvp-suit-les-matchs-publies.md)               | Après une correction, le MVP suit les matchs publiés                 | Accepté                                               |
| [0053](0053-un-joueur-lit-sa-carte-par-une-fonction.md)      | Un joueur connecté lit sa carte par une fonction                     | Accepté, complété par 0054 et 0055                    |
| [0054](0054-s-inscrire-par-une-commande.md)                  | S'inscrire à une édition par une commande                            | Accepté, complété par 0055                            |
| [0055](0055-personnaliser-sa-carte-par-une-commande.md)      | Personnaliser sa carte par une commande, titres jugés par le domaine | Accepté, précisé par 0077, complété par 0078          |
| [0056](0056-la-frise-est-une-projection-par-publication.md)  | La frise d'un joueur est une projection par publication              | Accepté, complété le 2026-12-31                       |
| [0057](0057-l-apercu-discord-vient-d-une-fonction-vercel.md) | L'aperçu de lien d'un récap vient d'une fonction Vercel              | Accepté, complété le 2026-12-28, amendé par 0080      |
| [0058](0058-les-recompenses-de-saison.md)                    | Les récompenses de saison : cinq règles, un seul gagnant chacune     | Accepté, amendé 0060, 0083, complété 0063, 2026-12-30 |
| [0059](0059-le-direct-twitch-par-une-fonction.md)            | Le direct Twitch : une fonction demande, le lecteur attend le clic   | Accepté                                               |
| [0060](0060-une-formule-par-note-de-patch.md)                | La note de patch met une formule en vigueur                          | Accepté                                               |
| [0061](0061-les-badges-sont-une-projection-par-edition.md)   | Les badges : les règles de la v1, une ligne par édition              | Accepté, amendé par 0073, complété 0078, précisé 0081 |
| [0062](0062-les-matchs-a-venir.md)                           | Les matchs à venir : un fait à part, joué par déduction              | Accepté, complété (0064, 0068, 0074), amendé (0080)   |
| [0063](0063-le-bilan-de-saison.md)                           | Le bilan de saison est une projection par joueur                     | Accepté, complété le 2026-12-30                       |
| [0064](0064-match-annule-et-forfait.md)                      | Un match annulé ou perdu par forfait se note sur le match à venir    | Accepté, précisé par 0074, amendé par 0080            |
| [0065](0065-la-v1-est-arretee-sans-bascule.md)               | La v1 est arrêtée, sans bascule                                      | Accepté, précisé le 2026-12-29, amendé par 0079       |
| [0066](0066-autonomie-par-milestone.md)                      | L'autonomie se donne milestone par milestone, sans mode Ensemble     | Accepté                                               |
| [0067](0067-l-heure-de-debut-est-une-heure-de-paris.md)      | L'heure de début est une heure de Paris, à côté de la date           | Accepté                                               |
| [0068](0068-renommer-une-equipe.md)                          | Une équipe renommée garde ses anciens noms, et ses matchs avec       | Accepté                                               |
| [0069](0069-une-saison-cloturee-termine-ses-editions.md)     | Une saison clôturée termine ses éditions                             | Accepté                                               |
| [0070](0070-le-recap-nomme-les-nouveaux.md)                  | Le récap nomme les nouveaux                                          | Accepté, amendé par 0080                              |
| [0071](0071-la-liste-des-champions-dans-le-domaine.md)       | La liste des champions est dans le domaine                           | Accepté, complété le 2026-12-28                       |
| [0072](0072-la-nouvelle-maquette-precise-la-charte.md)       | La nouvelle maquette précise la charte                               | Accepté, amendé par 0076, précisé par 0077            |
| [0073](0073-champion-pour-un-tournoi-gagne.md)               | « Champion » se gagne aussi dans un tournoi ou une LAN d'Arrakis     | Accepté                                               |
| [0074](0074-les-series-en-bo1-bo3-et-bo5.md)                 | Les matchs se jouent en séries, et la ligue compte des séries        | Accepté, complété le 2026-12-30                       |
| [0075](0075-les-photos-discord-sont-copiees.md)              | Les photos Discord sont copiées, sous un nom au hasard               | Accepté                                               |
| [0076](0076-le-blason-le-nom-et-les-violets.md)              | Le blason, le nom et les violets du logo                             | Accepté, amendé par 0084                              |
| [0077](0077-le-fond-choisi-passe-devant-la-photo.md)         | Le fond choisi passe devant la photo en plein cadre                  | Accepté                                               |
| [0078](0078-les-badges-affiches-sur-une-carte.md)            | Une carte porte trois badges, choisis ou les plus rares              | Accepté, complété le 2026-12-31                       |
| [0079](0079-le-logo-d-une-equipe-dans-le-stockage.md)        | Le logo d'une équipe, envoyé par un admin et vérifié par le serveur  | Accepté                                               |
| [0080](0080-le-recap-vit-dans-la-page-de-l-evenement.md)     | Le récap vit dans la page de l'événement                             | Accepté, complété le 2026-12-30                       |
| [0081](0081-l-histoire-d-un-joueur-a-la-lecture.md)          | L'histoire d'un joueur se calcule à la lecture                       | Accepté, amendé 0085, complété le 2026-12-31          |
| [0082](0082-les-anciens-joueurs-viennent-des-matchs.md)      | Les anciens joueurs d'une équipe se déduisent de ses matchs          | Accepté                                               |
| [0083](0083-une-seule-recompense-par-personne.md)            | Une seule récompense de saison par personne                          | Accepté                                               |
| [0084](0084-la-recherche-filtre-dans-le-navigateur.md)       | La recherche rapide filtre dans le navigateur                        | Accepté                                               |
| [0085](0085-comparer-deux-joueurs-a-la-lecture.md)           | Comparer deux joueurs se calcule à la lecture                        | Accepté, amende 0081                                  |
