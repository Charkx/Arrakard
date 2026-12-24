import {
  analyzeImport,
  importNames,
  normalizeAlias,
  parseNumberedStatsSheet,
  recordedTeams,
  teamDecisionOf,
  teamsAreRosters,
  transfersToDecide,
  type EditionType,
  type ImportAnalysis,
  type ImportContext,
  type ImportDecisions,
  type ImportName,
  type ImportPlayer,
  type Matchup,
  type NumberedRow,
} from '@arrakis/backend/domain';

/** Un joueur connu, tel que l'admin le voit à l'import : avec son pseudo. */
export interface DirectoryEntry extends ImportPlayer {
  readonly nickname: string;
}

/** Les joueurs et les tags d'équipes connus, pour analyser un fichier. */
export interface ImportDirectoryView {
  readonly players: readonly DirectoryEntry[];
  readonly teamTags: readonly string[];
}

/** Un pseudo à décider, et sa clé dans les décisions. */
export interface NameToDecide extends ImportName {
  readonly key: string;
}

/** Un match du fichier : son numéro et ses deux équipes, A puis B. */
export interface MatchToImport {
  readonly matchNumber: number;
  readonly teams: Matchup;
}

/** Une revue d'import prête : ce que l'admin doit décider avant d'importer. */
export interface ReadyReview {
  readonly kind: 'ready';
  /** Les matchs du fichier, avec leur affiche, parmi lesquels désigner la finale. */
  readonly matches: readonly MatchToImport[];
  readonly unknownTeams: ImportAnalysis['unknownTeams'];
  /** L'analyse et son contexte, d'où se déduisent les pseudos et les transferts à trancher. */
  readonly analysis: ImportAnalysis;
  readonly context: ImportContext;
}

/** La revue d'import (ADR 0039) : ce que le fichier donnerait, montré avant d'importer. */
export type ImportReview =
  { readonly kind: 'refused'; readonly problems: readonly string[] } | ReadyReview;

/**
 * Lit les lignes comme le serveur les lira, et liste ce que l'admin doit
 * décider. Le serveur refait tout à l'import : ceci ne sert qu'à montrer.
 */
export function reviewImport(
  rows: readonly NumberedRow[],
  directory: ImportDirectoryView,
  type: EditionType,
): ImportReview {
  const parsed = parseNumberedStatsSheet(rows);
  if (!parsed.ok) return { kind: 'refused', problems: [parsed.error] };
  const { sheet } = parsed;
  if (sheet.warnings.length > 0) return { kind: 'refused', problems: sheet.warnings };
  const context = {
    players: directory.players,
    knownTeamTags: directory.teamTags,
    teamsAreRosters: teamsAreRosters(type),
  };
  const analysis = analyzeImport(sheet, context);
  return {
    kind: 'ready',
    matches: sheet.matches.map(({ matchNumber, lines }) => ({
      matchNumber,
      teams: [lines[0]?.sides[0].team ?? '', lines[0]?.sides[1].team ?? ''],
    })),
    unknownTeams: analysis.unknownTeams,
    analysis,
    context,
  };
}

/**
 * Les pseudos à décider, selon ce que l'admin a décidé des équipes (`importNames`). Un pseudo
 * déjà décidé reste dans la liste : l'admin voit toujours ce qu'il envoie.
 */
export const namesOf = (review: ReadyReview, decisions: ImportDecisions): readonly NameToDecide[] =>
  importNames(review.analysis, decisions, review.context)
    .map((name) => ({ ...name, key: normalizeAlias(name.nickname) }))
    .filter(
      ({ key, resolution }) => resolution.kind !== 'matched' || decisions.names[key] !== undefined,
    );

/** Les transferts à trancher, selon ce que l'admin a décidé des équipes (`transfersToDecide`). */
export const transfersOf = (review: ReadyReview, decisions: ImportDecisions) =>
  transfersToDecide(review.analysis, decisions, review.context);

/** Les matchs, chaque équipe sous le nom qui sera enregistré : celle à laquelle l'admin l'a reliée. */
export function linkedMatches(
  { matches, analysis, context }: ReadyReview,
  decisions: ImportDecisions,
): readonly MatchToImport[] {
  const linked = recordedTeams(analysis, decisions, context);
  return matches.map(({ matchNumber, teams: [a, b] }) => ({
    matchNumber,
    teams: [linked(a), linked(b)],
  }));
}

/** L'admin a-t-il décidé chaque cas de la revue d'import ? */
export function everythingDecided(review: ReadyReview, decisions: ImportDecisions): boolean {
  return (
    namesOf(review, decisions).every((n) => decisions.names[n.key] !== undefined) &&
    review.unknownTeams.every(
      ({ teamTag }) =>
        teamDecisionOf(teamTag, review.analysis, decisions, review.context) !== undefined,
    ) &&
    transfersOf(review, decisions).every((t) => decisions.transfers[t.playerId] !== undefined)
  );
}
