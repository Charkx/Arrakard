# 0071 — La liste des champions est dans le domaine

- **Statut** : Accepté ; complété le 2026-12-28 (les anciens noms) ; précise [0037](0037-saisir-un-match-a-la-main.md) et [0038](0038-importer-un-fichier-excel.md)
- **Date** : 2026-12-28

> **Complété le 2026-12-28** (#303) : les écritures d'un même champion comptent maintenant
> **ensemble**, sans toucher aux faits. `project()` lit chaque champion sous son nom officiel
> (`championName`), et le site l'affiche ainsi. Les champions de la carte sont rangés avec la note
> de saison (`player_season_ratings.top_champions`), car une vue SQL ne connaît pas la liste ; ils
> comptent tous les matchs de la saison, même ceux que la note ignore. Il n'y a donc **rien à
> refaire à la main** pour un ancien nom reconnu (« KSante »), contrairement à ce que disent les
> conséquences ci-dessous. Réécrire ces noms en base est écarté : ce serait une écriture en masse
> sur les faits, alors que le calcul suffit. En contrepartie, toutes les fonctions qui recalculent
> contiennent la liste. Un nom inconnu compte toujours à part. Le reste de la décision ne change
> pas.

## Contexte

Le champion d'une place était un texte libre. « Garenn » était accepté, à la saisie comme à
l'import : il comptait à part de Garen dans les champions les plus joués, et n'avait pas d'icône
(#257). Le site avait bien une table de noms, mais partielle, et pour les images seulement.

Le jeu a 173 champions en décembre 2026. Riot en sort quelques-uns par an.

## Décision

1. **Le domaine contient la liste des champions du jeu**, `CHAMPIONS` : le nom officiel, celui du
   jeu en anglais (« K'Sante », « Wukong »), et l'identifiant de son image. C'est la seule liste :
   le site s'en sert pour ses propositions et ses icônes.
2. **Un champion hors de la liste est un problème de la feuille** (`unknownChampion`, dans
   `matchEntryProblems`), qui dit lequel et à quelle place. Le formulaire l'explique, le serveur le
   refuse, à la saisie comme à la correction. La lecture d'un fichier Excel le signale avec sa
   ligne : la revue le montre avant d'importer.
3. **Les écritures courantes sont acceptées** (`findChampion`) : sans majuscule, accent, espace,
   apostrophe, point, tiret ni « & », en français (« Maître Yi »), par l'identifiant d'image, et
   sous quelques graphies connues (« Jarvan », « Zaheen »). Rien n'est deviné : « Garenn » est
   refusé.
4. **Le serveur enregistre le nom officiel** (`matchEntryFacts`), pour les trois écritures. Le
   navigateur envoie ce que l'admin a écrit.
5. **Les champions déjà en base ne changent pas.** Une commande en lecture seule liste ceux que la
   règle refuserait
   ([Contrôler les champions en base](../operations/mise-en-ligne.md#contrôler-les-champions-en-base)).
   Corriger un tel match demande de corriger aussi son champion. La commande est rangée dans
   `tools/migrate-v1`, qui sait déjà lire la base : elle ne fait pas partie du serveur.

## Options écartées

- **Lire la liste chez Data Dragon à chaque saisie** : le domaine ne lit pas le réseau, et une
  panne de Riot empêcherait de saisir un match.
- **Une table en base** : une migration, des droits et un écran d'administration, pour quelques
  ajouts par an.
- **Un simple avertissement** : la faute entrerait quand même dans les faits, et fausserait les
  champions les plus joués.
- **Corriger la faute la plus proche** (« Garenn » devient Garen) : le serveur devinerait un fait à
  la place de l'admin.

## Conséquences

- Une faute de frappe n'entre plus dans les faits.
- **Un nouveau champion demande une PR et le renvoi de trois fonctions**
  ([Ajouter un champion](../operations/ajouter-un-champion.md)). D'ici là, un match où il est joué
  ne s'enregistre pas.
- Un ancien nom reconnu mais écrit autrement (« KSante ») reste tel quel en base, et compte à part
  de « K'Sante » dans les statistiques, sauf sur la fiche de match, qui les réunit déjà. Enregistrer
  la correction de son match, même sans rien y changer, l'écrit sous son nom officiel. Le contrôle
  dit où ils sont.
- Un ancien nom inconnu s'affiche toujours, tel qu'il est écrit.
