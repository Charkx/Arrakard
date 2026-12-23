// Avant un commit ou une PR : aucune mention de l'agent (règle absolue de CLAUDE.md).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { projectRoot, readInput, refuse } from './hook.ts';
import { mentionsAgent, publishes, textFiles } from './rules.ts';

const { cwd = projectRoot(), tool_input: { command = '' } = {} } = readInput();

if (publishes(command)) {
  const files = textFiles(command).map((file) => resolve(cwd, file));
  const texts = files.filter((file) => existsSync(file)).map((file) => readFileSync(file, 'utf8'));

  if ([command, ...texts].some(mentionsAgent)) {
    refuse(
      'Refusé : aucune mention de Claude dans un commit ou une PR (CLAUDE.md, règles absolues).',
    );
  }
}
