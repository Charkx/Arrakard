// Avant un commit ou une PR : aucune mention de l'agent (règle absolue de CLAUDE.md).
import { readInput, refuse } from './hook.ts';
import { mentionsAgent } from './rules.ts';

if (mentionsAgent(readInput().tool_input?.command ?? '')) {
  refuse(
    'Refusé : aucune mention de Claude dans un commit ou une PR (CLAUDE.md, règles absolues).',
  );
}
