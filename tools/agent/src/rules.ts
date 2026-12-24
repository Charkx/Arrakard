import { isAbsolute, relative } from 'node:path';

/** Ce que `gh pr view --json body,comments` rend d'une PR. */
export interface PullRequest {
  body: string;
  comments: { body: string; authorAssociation: string }[];
}

const QUOTED = /"(?:\\.|[^"\\])*"|'[^']*'/g;

const PUBLISHES =
  /\bgit\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)\s+)*commit\b|\bgh\s+pr\s+(?:create|edit|comment)\b/;
const SIGNATURE =
  /co-authored-by:.*claude|generated with|claude code|anthropic|\b(?:par|avec|by|with) claude\b/i;
const TEXT_FILE = /\s(?:-F|--file|--body-file)(?:\s+|=)("[^"]+"|'[^']+'|\S+)/g;

/** La commande écrit un commit ou une PR. */
export const publishes = (command: string) => PUBLISHES.test(command);

/** Le texte est signé par l'agent, ou le cite. Le nom du fichier CLAUDE.md est permis. */
export const mentionsAgent = (text: string) => SIGNATURE.test(text);

/** Les fichiers où la commande prend le texte du commit ou de la PR. */
export const textFiles = (command: string) =>
  [...command.matchAll(TEXT_FILE)].map(([, file = '']) => file.replace(/^["']|["']$/g, ''));

const MERGE = /\bgh\b([^;&|\n]*?)\s+pr\s+merge\b([^;&|\n]*)/g;
const OTHER_REPOSITORY = /\s(?:-R|--repo)|\bGH_REPO=/;

/**
 * La PR que la commande fusionne, `null` si elle n'en fusionne pas, `unclear`
 * si on ne peut pas dire laquelle. Le texte entre guillemets ne compte pas : un
 * message de commit peut parler de fusion.
 */
export function pullRequestToMerge(command: string): { number: string } | 'unclear' | null {
  const bare = command.replace(QUOTED, '""');
  const merges = [...bare.matchAll(MERGE)];
  if (merges.length === 0) return null;

  const number = /^\s+(\d+)(?=\s|\)|$)/.exec(merges[0]?.[2] ?? '')?.[1];
  if (merges.length > 1 || number === undefined || OTHER_REPOSITORY.test(bare)) return 'unclear';
  return { number };
}

const REPORTS = [/^[\s#*\d.-]*Conventions\b/m, /^[\s#*\d.-]*Demande\b/m];

/** Les deux rapports de `revue` sont sur la PR. Le dépôt est public : un inconnu ne compte pas. */
export function hasReviewReports({ body, comments }: PullRequest): boolean {
  const ours = comments.filter((comment) => comment.authorAssociation === 'OWNER');
  const text = [body, ...ours.map((comment) => comment.body)].join('\n');
  return REPORTS.every((report) => report.test(text));
}

/**
 * Le chemin du fichier depuis la racine, ou `null` s'il ne nous regarde pas :
 * hors du dépôt, ou dans une copie de travail, où `.prettierignore` ne vaut pas.
 */
export function fileToFormat(file: string, root: string): string | null {
  const path = relative(root, file);
  const outside = path === '' || path.startsWith('..') || isAbsolute(path);
  return outside || path.startsWith('.claude/worktrees/') ? null : path;
}
