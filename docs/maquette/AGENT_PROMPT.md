# Prompt à donner à l'agent (Claude Code dans le dépôt)

Copier ce dossier dans le dépôt sous `docs/maquette/`, puis donner ce message à l'agent :

---

Tu vas planifier les specs du site Arrakard à partir de la maquette V2.

1. Lis, dans cet ordre : `CLAUDE.md`, `docs/product/vision.md`, les ADR dans `docs/`, puis `docs/maquette/HANDOFF.md`.
2. Parcours les captures de `docs/maquette/screens/desktop/` et `docs/maquette/screens/mobile/`. Ouvre `docs/maquette/index.html` seulement pour vérifier un comportement précis (le fichier est lourd : police et logo intégrés).
3. Respecte les règles de sécurité de `CLAUDE.md` : ne lis aucun fichier `.env*`, export ou sauvegarde, n'utilise aucune donnée réelle de joueur.

Produis d'abord **un seul fichier** `docs/maquette/PLAN.md`, sans rien créer sur GitHub :

- **Écarts** : la liste des points où la maquette contredit la vision, un ADR ou le code existant, avec ta recommandation. Ne les planifie pas tant que je n'ai pas tranché.
- **Milestones** : un par lot (`Lot 1 — Core`, `Lot 2 — League life`, `Lot 3 — Stream & season`), avec l'objectif et le critère de fin.
- **Issues**, pour chaque lot :
  - titre court en anglais à l'impératif ;
  - contexte (2–3 phrases), écran(s) de référence (nom de la capture) ;
  - critères d'acceptation vérifiables, y compris les états vides et les cas limites de la section 8 du HANDOFF ;
  - taille estimée (S = ½ j, M = 1–2 j, L = 3 j ; découper tout ce qui dépasse) ;
  - dépendances (numéros d'issues du plan) ;
  - labels : `lot:1|2|3`, `area:front|back|data|design|infra`, `type:feature|chore|spike`.
- Une issue `design` pour mettre la charte Arrakis à jour avec la section 6 du HANDOFF, en tête du lot 1.
- Des issues `spike` pour chaque question ouverte qui bloque (formule de note, droits admin, etc.).
- En fin de fichier : le total par lot et le chemin critique du lot 1.

**Arrête-toi après `PLAN.md` et attends ma validation.**
Ensuite seulement : crée les labels, les milestones puis les issues avec `gh`, dans l'ordre des dépendances, et ajoute dans chaque issue le lien vers sa capture dans `docs/maquette/screens/`. Termine par la liste des issues créées.
