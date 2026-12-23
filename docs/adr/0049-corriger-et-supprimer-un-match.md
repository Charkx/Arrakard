# 0049 — Corriger ou supprimer un match, même dans une saison clôturée

- **Statut** : Accepté ; amende [0032](0032-une-saison-close-ne-recoit-plus-de-match.md) et [0039](0039-decider-a-l-import.md) ; complète [0048](0048-la-publication-designe-le-mvp.md)
- **Date** : 2026-12-23

## Contexte

Une erreur publiée ne se rattrape pas depuis le site. La v1 laisse aussi trois
matchs contradictoires (M3, [migration](../domain/migration-spec.md)), dont deux
identiques. L'ADR 0032 refuse tout changement dans une saison clôturée, et
rouvrir une saison n'existe pas : une seule peut être ouverte à la fois. Charly a
tranché le 2026-12-23.

## Décision

1. **Un admin corrige un match entier** (`correctMatch`), en brouillon ou publié,
   avec les règles de la saisie. Le match garde son identifiant, son numéro et sa
   publication. L'effet est immédiat
   ([ADR 0012](0012-publier-les-resultats.md)).
2. **Un admin supprime un match** (`deleteMatch`), en brouillon ou publié, après
   confirmation. Les autres matchs gardent leur numéro.
3. **Les deux passent dans une saison clôturée**, et l'écran avertit que ses notes
   vont bouger. Y ajouter ou y publier un match reste refusé.
4. **Un MVP de soirée qui n'a plus aucun match dans l'édition perd son titre**, et
   l'écran le dit.
5. **L'empreinte du fichier importé s'efface avec le dernier match** de
   l'édition : le même fichier peut alors être réimporté.
6. **Une publication dont tous les matchs sont supprimés reste**, et la page de son
   récap dit qu'ils ont été retirés.

## Options écartées

- **Rouvrir la saison pour corriger** : il faudrait clôturer celle en cours, ou en
  accepter deux ouvertes.
- **Refuser la correction qui retire le MVP** : elle resterait bloquée tant qu'on
  ne peut pas changer de MVP sans publier.
- **Supprimer le récap vide** : le lien déjà posté sur Discord ne mènerait à rien.
- **Renuméroter après une suppression** : « match 3 » désignerait un autre match.

## Conséquences

- Les notes d'une saison clôturée peuvent bouger, par un acte volontaire et
  journalisé. Les récompenses de fin de saison (#90) devront en tenir compte.
- Supprimer ou décocher la finale retire le vainqueur, et l'édition peut ne plus
  être terminée ([ADR 0013](0013-statut-d-edition-deduit.md)).
- Après la suppression du dernier match, son numéro sert au match suivant.
- L'annonce Discord déjà envoyée ne change pas.
