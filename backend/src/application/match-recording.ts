import {
  currentTeamText,
  isExternal,
  isSameTeam,
  matchEntryProblems,
  matchupConflict,
  teamsAreRosters,
  type EditionType,
  type MatchEntry,
  type MatchEntryProblem,
  type Matchup,
} from '../domain/index.ts';
import { CommandRejected, type Repositories } from './command.ts';
import { checkVersion } from './edition-checks.ts';
import type { EditionState } from './editions.ts';

/** Une feuille de match, et comment la nommer si elle est refusée (« La feuille du match 3 »). */
export interface NamedEntry {
  readonly name: string;
  readonly entry: MatchEntry;
}

/**
 * L'édition, si elle reçoit encore des matchs à cette version : elle existe,
 * n'est ni archivée, ni un événement externe, ni dans une saison clôturée
 * (ADR 0032).
 */
export async function editionTakingMatches(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
  version: number,
): Promise<EditionState> {
  const edition = await editions.find(organizationId, editionId);
  if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
  checkVersion(edition.version, version);
  if (edition.archived) {
    throw new CommandRejected(
      'conflict',
      'Cette édition est archivée : elle ne reçoit plus de match.',
    );
  }
  if (isExternal(edition.type)) {
    throw new CommandRejected('conflict', 'Un événement externe n’a pas de match.');
  }
  if (edition.seasonClosed) {
    throw new CommandRejected('season_closed', 'La saison de cette édition est clôturée.');
  }
  return edition;
}

/** Un problème de la feuille, dans le refus : un champion inconnu dit lequel, et à quelle place. */
const describeProblem = (problem: MatchEntryProblem): string =>
  problem.kind === 'unknownChampion'
    ? `champion inconnu : « ${problem.champion} » au ${problem.role} du côté ${problem.side}`
    : problem.kind;

/**
 * Vérifie ces feuilles avant toute écriture : chacune est cohérente
 * (`matchEntryProblems`), n'oppose pas une équipe permanente à elle-même, même
 * sous un ancien nom (ADR 0068), et ne cite que des joueurs non fusionnés de
 * l'organisation. La saisie à la main et l'import y passent tous deux, puis
 * écrivent chaque match par la même écriture (`recordDraftMatch`) : ils
 * produisent les mêmes faits (ADR 0022, ADR 0038).
 */
export async function checkEntries(
  { players, teams }: Repositories,
  organizationId: string,
  type: EditionType,
  entries: readonly NamedEntry[],
): Promise<void> {
  for (const { name, entry } of entries) {
    const problems = matchEntryProblems(entry);
    if (problems.length > 0) {
      throw new CommandRejected(
        'conflict',
        `${name} est incomplète ou incohérente (${problems.map(describeProblem).join(', ')}).`,
      );
    }
  }
  const known = teamsAreRosters(type) ? await teams.all(organizationId) : [];
  for (const { name, entry } of entries) {
    if (isSameTeam(known, type, entry.teams)) {
      const [a, b] = entry.teams.map((team) => `« ${team} »`);
      throw new CommandRejected(
        'conflict',
        `${name} oppose une équipe à elle-même : ${a} et ${b}.`,
      );
    }
  }
  const playerIds = new Set(
    entries.flatMap(({ entry }) =>
      entry.lines.flatMap(({ sides }) => sides.map((s) => s.playerId)),
    ),
  );
  for (const playerId of playerIds) {
    if (!(await players.find(organizationId, playerId))) {
      throw new CommandRejected('not_found', `Joueur ${playerId} introuvable.`);
    }
  }
}

/**
 * Refuse une finale qui n'oppose pas toujours les deux mêmes équipes
 * (ADR 0047), en comptant les matchs déjà marqués parmi `games`. Une
 * équipe renommée entre deux manches reste la même (ADR 0068).
 * `advice` dit à l'admin comment s'en sortir.
 */
export async function checkFinal(
  { teams }: Repositories,
  organizationId: string,
  { type, games }: Pick<EditionState, 'type' | 'games'>,
  entries: readonly Pick<MatchEntry, 'teams' | 'isFinal'>[],
  advice?: string,
): Promise<void> {
  const added = entries.filter((entry) => entry.isFinal === true).map((entry) => entry.teams);
  // Rien de neuf à vérifier : les matchs déjà marqués ne bloquent pas les autres.
  if (added.length === 0) return;
  const known = await teams.all(organizationId);
  const current = ([a, b]: Matchup): Matchup => [
    currentTeamText(known, type, a),
    currentTeamText(known, type, b),
  ];
  const marked = games.filter((game) => game.isFinal).map((game) => game.teams);
  const conflict = matchupConflict([...marked, ...added].map(current));
  if (conflict === null) return;
  const matchups = conflictText(conflict);
  throw new CommandRejected(
    'conflict',
    [`La finale oppose toujours les deux mêmes équipes : ${matchups}.`, advice]
      .filter(Boolean)
      .join(' '),
  );
}

/** « Noxus – Ionia, mais aussi Noxus – Zaun » : deux affiches là où il n'en faut qu'une. */
export const conflictText = (conflict: readonly [Matchup, Matchup]): string =>
  conflict.map((teams) => teams.join(' – ')).join(', mais aussi ');
