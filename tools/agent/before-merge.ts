// Avant `gh pr merge` : les deux rapports de `revue` sont sur la PR.
import { execFileSync } from 'node:child_process';

import { projectRoot, readInput, refuse } from './hook.ts';
import { hasReviewReports, pullRequestToMerge, type PullRequest } from './rules.ts';

function readPullRequest(number: string): PullRequest {
  try {
    const json = execFileSync('gh', ['pr', 'view', number, '--json', 'body,comments'], {
      cwd: projectRoot(),
      encoding: 'utf8',
      timeout: 20_000,
    });
    return JSON.parse(json) as PullRequest;
  } catch {
    return refuse(`Fusion refusée : impossible de lire la PR ${number} sur GitHub. Réessaie.`);
  }
}

const target = pullRequestToMerge(readInput().tool_input?.command ?? '');

if (target === 'unclear') {
  refuse('Fusion refusée : une seule PR à la fois, avec son numéro (`gh pr merge 12 --merge`).');
}
if (target !== null && !hasReviewReports(readPullRequest(target.number))) {
  refuse(
    `Fusion refusée : la PR ${target.number} n’a pas ses deux rapports de revue. Lance le skill ` +
      '`revue`, puis mets « Conventions » et « Demande » dans la description ou un commentaire.',
  );
}
