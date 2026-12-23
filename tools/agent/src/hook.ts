import { readFileSync } from 'node:fs';

/** Ce que l'agent envoie à un hook, sur l'entrée standard. */
export interface HookInput {
  cwd?: string;
  tool_input?: { command?: string; file_path?: string };
}

export const readInput = () => JSON.parse(readFileSync(0, 'utf8')) as HookInput;

export const projectRoot = () => process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

/** Code 2 : l'action est bloquée, et l'agent lit la raison. */
export function refuse(reason: string): never {
  console.error(reason);
  process.exit(2);
}
