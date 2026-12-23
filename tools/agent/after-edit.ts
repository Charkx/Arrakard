// Après chaque fichier modifié : Prettier, toujours depuis la racine, pour
// respecter `.prettierignore` (le golden master ne se reformate pas).
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { projectRoot, readInput } from './hook.ts';
import { fileToFormat } from './rules.ts';

const root = projectRoot();
const file = fileToFormat(readInput().tool_input?.file_path ?? root, root);

if (file !== null) {
  const prettier = join(root, 'node_modules/.bin/prettier');
  spawnSync(prettier, ['--write', '--ignore-unknown', '--', file], { cwd: root });
}
