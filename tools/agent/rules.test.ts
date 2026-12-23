import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fileToFormat, hasReviewReports, mentionsAgent, pullRequestToMerge } from './rules.ts';

const REPORTS = '## Revue\n\n**Conventions** : rien.\n\n- Demande : une ligne corrigée.';

test('un commit signé par l’agent est refusé', () => {
  assert.equal(
    mentionsAgent('git commit -m "feat: x\n\nCo-Authored-By: Claude <noreply@x.fr>"'),
    true,
  );
  assert.equal(mentionsAgent('git add a && git commit -m "x, Generated with Y"'), true);
});

test('une PR signée par l’agent est refusée', () => {
  assert.equal(mentionsAgent('gh pr create --body "Generated with Claude Code"'), true);
});

test('un commit normal passe, même s’il cite CLAUDE.md', () => {
  assert.equal(mentionsAgent('git commit -m "docs: préciser CLAUDE.md"'), false);
});

test('une commande qui ne publie rien n’est pas concernée', () => {
  assert.equal(mentionsAgent('grep -r "Claude Code" docs'), false);
});

test('la PR à fusionner se lit dans la commande', () => {
  assert.deepEqual(pullRequestToMerge('gh pr merge 154 --merge'), { number: '154' });
  assert.deepEqual(pullRequestToMerge('export PATH=/x:$PATH; gh pr merge 154'), { number: '154' });
});

test('une fusion sans numéro, ou de plusieurs PR, est refusée', () => {
  assert.equal(pullRequestToMerge('gh pr merge --squash'), 'unclear');
  assert.equal(pullRequestToMerge('gh pr merge 1 && gh pr merge 2'), 'unclear');
});

test('une fusion dans un autre dépôt est refusée', () => {
  assert.equal(pullRequestToMerge('gh pr merge 1 -R autre/depot'), 'unclear');
  assert.equal(pullRequestToMerge('gh pr merge 1 --repo=autre/depot'), 'unclear');
});

test('une commande qui parle de fusion sans fusionner passe', () => {
  assert.equal(pullRequestToMerge('git commit -m "docs: gh pr merge 12 est contrôlé"'), null);
});

test('les deux rapports comptent dans la description ou dans un commentaire de Charly', () => {
  assert.equal(hasReviewReports({ body: REPORTS, comments: [] }), true);
  assert.equal(
    hasReviewReports({ body: '', comments: [{ body: REPORTS, authorAssociation: 'OWNER' }] }),
    true,
  );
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
