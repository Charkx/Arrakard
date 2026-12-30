# Reprendre les logos de la v1

Les logos de la v1 sont déjà dans la base en ligne, mais rangés dans la table des équipes. Cette
commande les dépose dans le stockage de fichiers, où le site les lit
([ADR 0079](../adr/0079-le-logo-d-une-equipe-dans-le-stockage.md)). Elle se fait une fois, et se
rejoue sans doublon.

**Fais-la juste après l'envoi de la base et des fonctions.** Un logo déjà donné par un admin n'est pas
touché, et la commande oublie alors celui de la v1 : il ne reviendra pas si l'admin retire le sien.
Seul cas à éviter : un logo donné puis retiré **avant** la reprise. Elle remettrait celui de la v1.

**Commence par l'organisation d'essai**, `arrakis-essai` : fais les points 4 à 6 avec
`--organization=arrakis-essai` à la fin de chaque commande `logos`, sans fermer l'accès. Si tout va bien,
refais-les sans cette option, pour la vraie.

1. **Mets ton dossier à jour**, et garde ce terminal jusqu'à la fin :

   ```sh
   cd "$HOME/Cartes Arrakis/arrakis"
   git switch main
   git pull
   corepack pnpm install
   ```

2. **La base, puis les fonctions.** Suis
   [Brancher la connexion Discord](mise-en-ligne.md#brancher-la-connexion-discord), point 3. Puis
   fais la [vérification des logos](mise-en-ligne.md#vérifier-les-logos-déquipe).

3. **Fais une sauvegarde de la base en ligne** : la reprise vide l'ancienne place de chaque logo repris.
   Docker doit tourner. Le fichier contient des données réelles : il reste hors du dépôt.

   ```sh
   V2_BACKUP="$HOME/Cartes Arrakis/backups/v2-$(date +%F-%H%M).sql"
   supabase db dump --remote --data-only -f "$V2_BACKUP"
   ls -lh "$V2_BACKUP"
   ```

   S'il est absent ou vide, arrête-toi là. Restaurer cette sauvegarde n'a jamais été essayé : en cas de
   besoin, demande de l'aide avant de lancer quoi que ce soit.

4. **Fais un essai à blanc.** Il n'écrit rien. L'adresse est celle de
   l'[étape 4 de la mise en ligne](mise-en-ligne.md#4-charger-la-sauvegarde-dans-la-base-en-ligne),
   onglet **Session pooler**.

   ```sh
   read -rs "DATABASE_URL?Adresse de connexion de la base arrakard (elle ne s'affiche pas) : " && export DATABASE_URL && echo
   corepack pnpm --filter @arrakis/migrate-v1 logos
   ```

   - La première ligne nomme le serveur de Supabase (`….pooler.supabase.com`). `127.0.0.1` veut dire
     la base locale, donc que l'adresse n'a pas été donnée.
   - Puis viennent les tags des logos à reprendre, le nombre d'équipes sans logo, et les logos **à
     envoyer à la main**, avec la raison. Garde cette dernière liste.
   - Ne colle pas la sortie ailleurs (issue, PR, Discord) sans la relire.

5. **Écris.** Il faut la clé du stockage : tableau de bord Supabase, projet `arrakard`, **Project
   Settings** → **API Keys**, clé `service_role`. **C'est un secret qui ouvre toute la base** : ne la
   colle nulle part ailleurs.

   ```sh
   read -rs "SUPABASE_SERVICE_ROLE_KEY?Clé service_role (elle ne s'affiche pas) : " && export SUPABASE_SERVICE_ROLE_KEY && echo
   corepack pnpm --filter @arrakis/migrate-v1 logos --write --confirm-hosted
   ```

   Elle dit combien de logos sont repris, et finit par « C'est fait. » Si elle s'arrête en route,
   relance la même ligne : les logos déjà repris le restent.

6. **Vérifie.** Relance la ligne de l'essai à blanc : elle répond « Rien à reprendre. » Puis ferme
   l'accès :

   ```sh
   unset DATABASE_URL SUPABASE_SERVICE_ROLE_KEY
   ```

   Sur le site, la page d'une équipe montre son logo dans l'écu.

7. **Termine à la main**, dans l'espace admin, **Équipes et rosters** : envoie les logos de la liste du
   point 4, exportés en PNG, et ceux que l'écu coupe mal.
