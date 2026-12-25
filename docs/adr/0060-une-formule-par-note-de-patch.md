# 0060 — La note de patch met une formule en vigueur

- **Statut** : Accepté ; complète [0007](0007-evolution-de-la-note.md) ; amende [0003](0003-faits-et-projections.md) (changer de formule), [0008](0008-multi-tenant-et-portabilite.md), [0032](0032-une-saison-close-ne-recoit-plus-de-match.md) et [0058](0058-les-recompenses-de-saison.md)
- **Date** : 2026-12-25

## Contexte

L'[ADR 0007](0007-evolution-de-la-note.md) veut qu'une règle de calcul change par étapes
isolées, avec un avant/après publié. Aujourd'hui, la formule est un nom dans
`organizations.rating_rules` : la changer recalculerait toutes les saisons, sans date, sans
raison et sans trace.

L'[ADR 0032](0032-une-saison-close-ne-recoit-plus-de-match.md) acceptait qu'un changement de
formule touche aussi les saisons clôturées. Or le glossaire dit que leurs notes sont figées,
et l'album de saison montre à présent ces notes et leurs gagnants.

## Décision

1. **La note de patch est le seul fait** (`patch_notes`) : quelle formule entre en vigueur,
   quand, par qui, dans quelle saison, avec un titre, un pourquoi et la règle avant et après,
   en un seul texte non traduit ([ADR 0018](0018-deux-langues-dictionnaire-maison.md)). La
   commande `publishPatchNote` l'écrit ; rien ne la modifie. Revenir en arrière est une
   nouvelle note de patch. Publier la formule déjà en vigueur est refusé.
2. **La formule en vigueur est celle de la dernière note de patch**, sinon la formule
   d'origine, `organizations.rating_rules`. Sans note de patch, rien ne change.
3. **Une saison clôturée garde la formule en vigueur à sa clôture.** `seasons.closed_at` en
   note l'instant. Une saison close avant cette colonne garde la formule d'origine.
4. **La saison active est recalculée en entier** : ses récaps, sa frise et ses récompenses
   suivent la nouvelle formule, comme si elle avait toujours valu. Le saut ne se lit que dans
   l'avant/après de la note de patch.
5. **Une édition hors saison suit la dernière formule.** Elle ne compte dans aucune note de
   saison : seul l'historique de carrière, qu'aucune page ne montre, en dépend.
6. **L'avant/après est une projection** (`patch_note_shifts`) : une ligne par joueur que l'une
   des deux formules note, dans la saison alors active, sur les matchs déjà publics à cet
   instant et ceux sans publication. Entre deux saisons, il est vide.
7. **Le numéro se déduit du rang** : l'origine est « v1.0 », la première note de patch
   « v1.1 ». Personne ne le saisit.

Les formules restent du code testé dans le domaine (`RATING_RULES`) : une note de patch en
choisit une, elle n'en règle pas.

## Options écartées

- **Recalculer aussi les saisons clôturées**, comme le prévoyait l'ADR 0032 : le champion
  d'une saison finie pourrait changer après coup.
- **Une table des formules et une des notes de patch** : deux faits à garder d'accord, pour une
  seule action.
- **Une formule par publication**, sans recalcul du passé : dans une même saison, deux joueurs
  seraient notés avec deux règles, et le classement ne comparerait plus rien.
- **Enregistrer l'avant/après à la publication** : une correction de match ou une fusion de
  profils le ferait mentir ([ADR 0003](0003-faits-et-projections.md)).
- **Départager par `seasons.end_date`** : ce n'est qu'un jour, et on peut clôturer une saison
  puis changer de formule le même jour.
- **Appeler cela une « version »** : le mot désigne déjà le compteur d'un agrégat.

## Conséquences

- `rulesInForce` compose une seule `RatingRules`, qui choisit selon la saison de l'édition : le
  moteur ne change pas, et le golden master passe sans les évolutions.
- `compareRules` compare deux formules sans rien écrire : la simulation (#97) s'en servira.
- Les cartes, récaps et annonces Discord déjà partagés pendant la saison peuvent montrer une
  autre note que le site. Entre deux saisons, un changement ne surprend personne,
  mais sa note de patch n'a pas d'avant/après : aucune saison n'est à recalculer.
- Après la première note de patch, `organizations.rating_rules` ne se change plus à la main :
  cela réécrirait les saisons closes.
- La migration part **avant** les fonctions : sans ses tables, tout recalcul échouerait. Et
  **toutes** les fonctions qui recalculent partent avant la première note de patch : une
  ancienne remettrait les notes de la formule d'origine.
- Recharger la sauvegarde de la v1 (`load --replace`) efface les notes de patch, comme les
  autres faits saisis dans la v2.
