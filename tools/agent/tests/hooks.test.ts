import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

// Un dépôt vide, au chemin avec une espace comme celui de Charly.
const root = mkdtempSync(join(tmpdir(), 'depot agent-'));
after(() => {
  rmSync(root, { recursive: true });
});

/** Lance un hook comme le fait l'agent. `gh` et `pnpm` sont remplacés par de faux programmes. */
function runHook(name: string, command = '', gh = 'exit 1') {
  const bin = join(root, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\n${gh}\n`, { mode: 0o755 });
  writeFileSync(join(bin, 'pnpm'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });

  return spawnSync(process.execPath, [join(import.meta.dirname, `../src/${name}.ts`)], {
    input: JSON.stringify({ cwd: root, tool_input: { command } }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: root, PATH: `${bin}:${process.env.PATH ?? ''}` },
  });
}

const prWith = (body: string) => `cat <<'JSON'\n${JSON.stringify({ body, comments: [] })}\nJSON`;

test('une PR sans revue ne se fusionne pas, et l’agent lit pourquoi', () => {
  const { status, stderr } = runHook('before-merge', 'gh pr merge 12', prWith('Rien'));

  assert.equal(status, 2);
  assert.match(stderr, /deux rapports/);
});

test('une PR relue se fusionne', () => {
  const reviewed = 'Conventions : rien.\nDemande : rien.';

  assert.equal(runHook('before-merge', 'gh pr merge 12', prWith(reviewed)).status, 0);
});

test('si GitHub ne répond pas, la fusion est refusée', () => {
  assert.equal(runHook('before-merge', 'gh pr merge 12').status, 2);
});

test('un message signé, lu dans un fichier, est refusé', () => {
  writeFileSync(join(root, 'message.txt'), 'feat: x\n\nCo-Authored-By: Claude <a@b.fr>');

  assert.equal(runHook('before-commit', 'git commit -F message.txt').status, 2);
  assert.equal(runHook('before-commit', 'git commit -m "feat: x"').status, 0);
});

test('le démarrage montre la passation la plus récente', () => {
  const folder = join(root, '.handoff');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'z-ancienne.md'), '');
  writeFileSync(join(folder, 'a-recente.md'), '');
  utimesSync(join(folder, 'z-ancienne.md'), 1, 1);

  const { status, stdout } = runHook('session-start');

  assert.equal(status, 0);
  assert.match(stdout, /a-recente\.md/);
});
