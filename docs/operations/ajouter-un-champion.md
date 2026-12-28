# Ajouter un champion

Quand Riot sort un champion, il faut l'ajouter à la liste du domaine
([ADR 0071](../adr/0071-la-liste-des-champions-dans-le-domaine.md)). Sans cela, un match où il est
joué est refusé.

1. **Son nom et son image.** Ces commandes donnent la version des images, puis chaque champion avec
   son identifiant d'image. Remplace `locke` par le nom cherché :

   ```sh
   VERSION="$(curl -s https://ddragon.leagueoflegends.com/api/versions.json | jq -r '.[0]')"
   echo "$VERSION"
   curl -s "https://ddragon.leagueoflegends.com/cdn/$VERSION/data/en_US/champion.json" | jq -r '.data[] | "\(.name) → \(.id)"' | grep -i locke
   ```

   Rien ne s'affiche ? Riot n'a pas encore publié son image : réessaie plus tard.

2. **La liste.** Dans `backend/src/domain/champion/champions.ts` :
   - ajoute son nom à `NAMES`, à sa place alphabétique, et change la version dans le commentaire ;
   - si son identifiant n'est pas son nom sans espaces ni ponctuation (« Kai'Sa » → `Kaisa`),
     ajoute-le à `IMAGE_IDS` ;
   - si son nom français est différent, accents mis à part (« Maître Yi »), ajoute-le à
     `OTHER_SPELLINGS`.
3. **La version des images.** Dans `frontend/src/shared/champions.ts`, `DDRAGON_VERSION` prend la
   version affichée au point 1.
4. **Le test.** Dans `backend/tests/unit/domain/champion/champions.test.ts`, augmente le nombre de
   champions attendu. Puis `corepack pnpm check`, une PR, et la fusion : le site se met à jour tout
   seul.
5. **Le serveur.** Les trois fonctions qui écrivent des matchs contiennent la liste. Depuis `main`
   à jour :

   ```sh
   cd "$HOME/Cartes Arrakis/arrakis"
   git switch main
   git pull
   supabase functions deploy record-match correct-match import-edition
   ```

   Si autre chose attend aussi d'être envoyé, ou si tu as ajouté une autre écriture d'un champion
   déjà joué (toutes les fonctions qui recalculent en ont besoin), fais plutôt l'envoi complet :
   [la base, puis les fonctions](mise-en-ligne.md#brancher-la-connexion-discord), point 3.

Entre 4 et 5, le site propose déjà le champion, mais le serveur le refuse encore, sans rien abîmer.
