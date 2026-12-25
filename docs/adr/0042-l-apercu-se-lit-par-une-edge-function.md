# 0042 — L'aperçu d'une publication se lit par une Edge Function

- **Statut** : Accepté, complété par [0059](0059-le-direct-twitch-par-une-fonction.md) (une lecture qui a besoin d'une clé secrète)
- **Date** : 2026-12-22

## Contexte

Avant de publier une édition, l'admin lit l'aperçu : pour chaque joueur des
brouillons, sa note de saison et son palier avant et après la publication
(ADR 0012, issue #47). L'aperçu est une projection, la seule qui compte les
brouillons.

Deux ADR règlent les lectures. L'ADR 0023 fait des vues SQL le modèle de
lecture, séparé du chemin des écritures. Les lectures d'admin passent par des
fonctions SQL réservées (ADR 0031), qui
ont écarté l'Edge Function comme « une couche de plus, sans gain, pour une
lecture que la base sait déjà protéger ». Mais la note ne se calcule pas en
SQL : elle se calcule dans le domaine, en TypeScript (`project`), et le
recalcul tourne déjà côté serveur, dans les Edge Functions des commandes.

## Décision

**L'aperçu se lit par l'Edge Function `preview-publication`.** Elle suit la
chaîne HTTP des commandes (ADR 0026) : connexion, contrat, admin de
l'organisation, puis `readPublicationPreview`. Celle-ci lit les faits publiés
et les brouillons de l'édition, et rend `previewPublication(publiés,
brouillons, règles)`, la fonction pure du domaine, avec la version de
l'édition. C'est une lecture : ni journal ni recalcul.

L'aperçu emprunte donc le chemin des écritures (ADR 0023), transaction et
verrou compris, sans rien écrire. Les ADR 0023 et 0031 restent la règle pour
toute lecture que la base sait faire seule : une lecture ne passe par une Edge
Function que si elle a besoin d'un calcul du domaine.

## Options écartées

- **Une fonction SQL qui rend les brouillons, et le site qui calcule** : le
  site devrait charger tous les faits de l'organisation pour recalculer les
  notes. Le principe « le serveur décide » serait respecté à la lettre, puisque
  rien n'est enregistré, mais pas dans l'esprit : deux endroits feraient le même
  calcul.
- **Recopier la formule de la note en SQL** : la formule existerait deux fois,
  et la règle du domaine pur serait contournée.
- **Ranger l'aperçu comme une projection** : il change à chaque brouillon et
  se calcule en quelques millisecondes à ~400 matchs. Le stocker ne gagne rien.

## Conséquences

- L'aperçu et les notes publiées sortent du même `project` : ils ne peuvent
  pas diverger.
- Les droits de l'aperçu sont testés comme ceux d'une commande, en mémoire et
  sur Postgres, et de bout en bout par l'API locale (visiteur 401, membre 403).
  Il n'y a pas de test pgTAP : la base ne sait rien de l'aperçu.
- La lecture prend le verrou de l'organisation (ADR 0009). L'aperçu est donc
  cohérent avec une publication en cours, au prix d'une attente de quelques
  millisecondes.
- Les joueurs touchés sont ceux des brouillons : la note de saison d'un joueur
  ne dépend que de ses propres matchs.
- `previewPublication` rend pour l'instant les notes et les paliers, comme le
  demandent les critères de #47. Le reste attend l'écran (#112) :
  - le MVP est déjà un fait de l'édition, que le site lit sans l'aperçu ;
  - le vainqueur d'une édition n'a pas encore de définition au glossaire :
    l'équipe qui gagne le plus de matchs, ou celle qui gagne la finale ?
  - le classement et les badges (ADR 0012) viendront avec leurs écrans.
- Une édition hors saison ne donne aucune note de saison : ses joueurs sont
  listés sans note avant ni après. L'écran dira pourquoi.
- Une fonction de plus à déployer : `preview-publication`.

> **Précision (2026-12-23, #112).** L'aperçu rend aussi le vainqueur, défini
> depuis au glossaire, et le MVP de soirée : l'écran lit tout d'un coup, et le
> récap reprend ce même calcul. Il dit aussi le rôle dominant et l'équipe de
> chaque joueur dans les brouillons, que le public ne peut pas lire.

> **Précision (2026-12-25, #97).** La simulation d'une formule suit le même chemin, par
> l'Edge Function `simulate-rules` et `readRulesSimulation` : la note se calcule dans le
> domaine (`compareRules`). Elle compare la formule proposée à la dernière formule, sur la
> saison active, et n'écrit rien. Publier reste la commande `publishPatchNote`
> ([ADR 0060](0060-une-formule-par-note-de-patch.md)). C'est une fonction à part, et non une
> option de `publish-patch-note` : une commande écrit toujours au journal, et un essai ne doit
> pas pouvoir publier par erreur.
