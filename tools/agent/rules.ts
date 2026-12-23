import { isAbsolute, relative } from 'node:path';

/** Ce que `gh pr view --json body,comments` rend d'une PR. */
export interface PullRequest {
  body: string;
  comments: { body: string; authorAssociation: string }[];
}

const PUBLISHES = /\bgit\b[^\n;&|]*\bcommit\b|\bgh pr (create|edit|comment)\b/;
const SIGNATURE = /co-authored-by:.*claude|generated with|claude code|anthropic/i;

/** La commande écrit un commit ou une PR qui mentionne l'agent. */
export function mentionsAgent(command: string): boolean {
  return PUBLISHES.test(command) && SIGNATURE.test(command);
}

// En début de commande seulement : un message de commit peut en parler.
const MERGE = /(?:^|[;&|(\n])\s*(?:\w+=\S+\s+)*gh pr merge\b([^;&|\n]*)/g;
const OTHER_REPOSITORY = /\s(-R|--repo)\b/;

/**
 * La PR que la commande fusionne, `null` si elle n'en fusionne pas, `unclear`
 * si on ne peut pas dire laquelle.
 */
export function pullRequestToMerge(command: string): { number: string } | 'unclear' | null {
  const merges = [...command.matchAll(MERGE)];
  if (merges.length === 0) return null;

  const args = merges[0]?.[1] ?? '';
  const number = /^\s+(\d+)(?=\s|$)/.exec(args)?.[1];
  if (merges.length > 1 || number === undefined || OTHER_REPOSITORY.test(args)) return 'unclear';
  return { number };
}

const hasBothReports = (text: string) =>
  ['Conventions', 'Demande'].every((axis) => new RegExp(`^[\\s#*-]*${axis}\\b`, 'm').test(text));

/** Les deux rapports de `revue` sont sur la PR. Le dépôt est public : un inconnu ne compte pas. */
export function hasReviewReports({ body, comments }: PullRequest): boolean {
  const ours = comments.filter((comment) => comment.authorAssociation === 'OWNER');
  return [body, ...ours.map((comment) => comment.body)].some(hasBothReports);
}

/** Le chemin du fichier depuis la racine, ou `null` s'il est hors du dépôt. */
export function fileToFormat(file: string, root: string): string | null {
  const path = relative(root, file);
  return path === '' || path.startsWith('..') || isAbsolute(path) ? null : path;
}
