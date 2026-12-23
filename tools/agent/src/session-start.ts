// Au démarrage d'une session : `pnpm` dans le PATH, puis l'état du poste, que
// l'agent lit dans son contexte.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { projectRoot } from './hook.ts';

const root = projectRoot();

const run = (command: string, args: string[]) =>
  spawnSync(command, args, { cwd: root, encoding: 'utf8', timeout: 5_000 });

/** `pnpm` n'est installé que par Corepack : on lui crée une commande, ignorée par git. */
function preparePnpm(): string {
  if (run('pnpm', ['--version']).status === 0) return 'prêt';

  const environment = process.env.CLAUDE_ENV_FILE;
  const bin = join(root, 'node_modules/.agent-bin');
  mkdirSync(bin, { recursive: true });
  const enabled = run('corepack', ['enable', '--install-directory', bin, 'pnpm']).status === 0;
  if (!enabled || environment === undefined) return 'introuvable, passer par `corepack pnpm`';

  appendFileSync(environment, `export PATH='${bin.replaceAll("'", "'\\''")}':"$PATH"\n`);
  return 'prêt';
}

function lastHandoff(): string {
  const folder = join(root, '.handoff');
  const notes = existsSync(folder) ? readdirSync(folder).filter((n) => n.endsWith('.md')) : [];
  const modifiedAt = (note: string) => statSync(join(folder, note)).mtimeMs;
  const last = notes.sort((a, b) => modifiedAt(b) - modifiedAt(a))[0];
  return last === undefined ? 'aucune' : `.handoff/${last} (à lire avant de commencer)`;
}

const branch = run('git', ['branch', '--show-current']).stdout.trim();
const changes = run('git', ['status', '--porcelain']).stdout.split('\n').filter(Boolean).length;
const docker = run('docker', ['info']).status === 0;

console.log(
  [
    'État du poste :',
    `- branche : ${branch || 'aucune (HEAD détaché)'}, ${changes} fichier(s) non commité(s)`,
    `- pnpm : ${preparePnpm()}`,
    `- Docker : ${docker ? 'lancé' : 'arrêté, donc pas de `pnpm test:db` en local : le dire à Charly'}`,
    `- dernière passation : ${lastHandoff()}`,
  ].join('\n'),
);
