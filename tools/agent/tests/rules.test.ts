import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  fileToFormat,
  hasReviewReports,
  mentionsAgent,
  publishes,
  pullRequestToMerge,
  textFiles,
} from '../src/rules.ts';

const REPORTS = '## Revue\n\n**Conventions** : rien.\n\n- Demande : une ligne corrigée.';

test('une signature de l’agent est reconnue', () => {
  assert.equal(mentionsAgent('feat: x\n\nCo-Authored-By: Claude <noreply@x.fr>'), true);
  assert.equal(mentionsAgent('Generated with un outil'), true);
  assert.equal(mentionsAgent('écrit par Claude'), true);
});

test('citer le fichier CLAUDE.md est permis', () => {
  assert.equal(mentionsAgent('docs: préciser CLAUDE.md'), false);
});

test('un commit et une PR publient, une recherche non', () => {
  assert.equal(publishes('git add a && git commit -m x'), true);
  assert.equal(publishes('git -C "/a b" commit -m x'), true);
  assert.equal(publishes('gh  pr create --fill'), true);
  assert.equal(publishes('git log --grep commit | grep anthropic'), false);
});

test('les fichiers de texte d’un commit ou d’une PR sont trouvés', () => {
  assert.deepEqual(textFiles('git commit -F msg.txt'), ['msg.txt']);
  assert.deepEqual(textFiles('gh pr edit 1 --body-file="a b.md"'), ['a b.md']);
});

test('la PR à fusionner se lit dans la commande', () => {
  assert.deepEqual(pullRequestToMerge('gh pr merge 154 --merge'), { number: '154' });
  for (const command of [
    'export PATH=/x:$PATH; gh pr merge 154',
    'PATH="/a b:$PATH" gh  pr merge 154',
    'timeout 60 gh pr merge 154',
    'if true; then /opt/homebrew/bin/gh pr merge 154; fi',
  ]) {
    assert.deepEqual(pullRequestToMerge(command), { number: '154' }, command);
  }
});

test('une fusion sans numéro, ou de plusieurs PR, est refusée', () => {
  assert.equal(pullRequestToMerge('gh pr merge --squash'), 'unclear');
  assert.equal(pullRequestToMerge('gh pr merge 1 && gh pr merge 2'), 'unclear');
});

test('une fusion dans un autre dépôt est refusée', () => {
  assert.equal(pullRequestToMerge('gh pr merge 1 -R autre/depot'), 'unclear');
  assert.equal(pullRequestToMerge('gh pr merge 1 --repo=autre/depot'), 'unclear');
  assert.equal(pullRequestToMerge('gh pr merge 1 -Rautre/depot'), 'unclear');
  assert.equal(pullRequestToMerge('gh -R autre/depot pr merge 1'), 'unclear');
  assert.equal(pullRequestToMerge('GH_REPO=autre/depot gh pr merge 1'), 'unclear');
});

test('une commande qui parle de fusion sans fusionner passe', () => {
  assert.equal(pullRequestToMerge('git commit -m "docs: x\n\ngh pr merge 12 est contrôlé"'), null);
});

test('les deux rapports comptent dans la description ou dans un commentaire de Charly', () => {
  assert.equal(hasReviewReports({ body: REPORTS, comments: [] }), true);
  assert.equal(
    hasReviewReports({ body: '', comments: [{ body: REPORTS, authorAssociation: 'OWNER' }] }),
    true,
  );
});

test('chaque rapport peut avoir son commentaire', () => {
  const comments = ['## 1. Conventions\nRien.', '## 2. Demande\nRien.'].map((body) => ({
    body,
    authorAssociation: 'OWNER',
  }));

  assert.equal(hasReviewReports({ body: '', comments }), true);
});

test('le commentaire d’un inconnu ne compte pas', () => {
  assert.equal(
    hasReviewReports({ body: '', comments: [{ body: REPORTS, authorAssociation: 'NONE' }] }),
    false,
  );
});

test('un seul rapport, ou le mot « demande » dans une phrase, ne suffit pas', () => {
  const body = '**Conventions** : rien.\n\nLa page demande une session admin.';

  assert.equal(hasReviewReports({ body, comments: [] }), false);
});

test('seuls les fichiers du dépôt sont mis en forme', () => {
  assert.equal(fileToFormat('/depot/docs/a.md', '/depot'), 'docs/a.md');
  assert.equal(fileToFormat('/ailleurs/memory/a.md', '/depot'), null);
  assert.equal(fileToFormat('/depot-bis/a.md', '/depot'), null);
});

test('une copie de travail placée dans le dépôt n’est pas mise en forme', () => {
  assert.equal(fileToFormat('/depot/.claude/worktrees/x/v1.json', '/depot'), null);
});
