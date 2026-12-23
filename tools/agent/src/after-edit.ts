// Après chaque fichier modifié : Prettier, toujours depuis la racine, pour
// respecter `.prettierignore` (le golden master ne se reformate pas).
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

import { projectRoot, readInput } from './hook.ts';
import { fileToFormat } from './rules.ts';

// Les vrais chemins : la racine ou le fichier peuvent passer par un lien.
const root = realpathSync(projectRoot());
const file = fileToFormat(realpathSync(readInput().tool_input?.file_path ?? root), root);

if (file !== null) {
  const prettier = join(root, 'node_modules/.bin/prettier');
  spawnSync(prettier, ['--write', '--ignore-unknown', '--', file], { cwd: root });
}
