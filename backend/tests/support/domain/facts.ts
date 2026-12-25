import type { EditionFact, Facts, MatchFact, PerformanceFact } from '#domain/facts.ts';
import type { Drafts } from '#domain/projection/preview.ts';

/** Une performance : le joueur, et ce qui compte pour le test. */
export interface PerfSpec extends Partial<Omit<PerformanceFact, 'matchId' | 'line'>> {
  readonly playerId: string;
}

/** Une édition et ses matchs, à assembler avec `facts`. */
export type Part = Pick<Facts, 'editions' | 'matches' | 'performances'>;

/** Une édition de la saison s1, un match par liste de performances, numérotés à partir de 1. */
export function anEdition(
  id: string,
  overrides: Partial<EditionFact>,
  matches: PerfSpec[][],
): Part {
  const edition: EditionFact = {
    id,
    type: 'league_div1',
    date: '2026-01-01',
    seasonId: 's1',
    prestige: 'normal',
    ...overrides,
  };
  return {
    editions: [edition],
    ...matchesOf(id, matches, 0),
  };
}

/** Des matchs de l'édition, numérotés après `after`. */
export function matchesOf(
  editionId: string,
  matches: PerfSpec[][],
  after: number,
): Pick<Facts, 'matches' | 'performances'> {
  const id = (i: number) => `${editionId}-m${after + i + 1}`;
  return {
    matches: matches.map((_, i): MatchFact => ({
      id: id(i),
      editionId,
      matchNumber: after + i + 1,
      winnerTeam: 'ARK',
      durationSeconds: 1800,
    })),
    performances: matches.flatMap((perfs, i) =>
      perfs.map((p, line): PerformanceFact => ({
        matchId: id(i),
        line,
        side: 'A',
        team: 'ARK',
        role: 'MID',
        champion: 'Ahri',
        result: 'win',
        kills: 0,
        deaths: 0,
        assists: 0,
        gold: 0,
        ...p,
      })),
    ),
  };
}

/** Les faits d’une organisation à deux saisons, s1 et s2. */
export function facts(...parts: Part[]): Facts {
  const ids = new Set(parts.flatMap((p) => p.performances.map((x) => x.playerId)));
  return {
    seasons: [{ id: 's1' }, { id: 's2' }],
    editions: parts.flatMap((p) => p.editions),
    matches: parts.flatMap((p) => p.matches),
    performances: parts.flatMap((p) => p.performances),
    players: [...ids].map((id) => ({ id, nickname: id })),
    publications: [],
    patchNotes: [],
    teams: [],
    scheduledMatches: [],
  };
}

/** Des brouillons de l’édition, numérotés après `after`. */
export function drafts(editionId: string, matches: PerfSpec[][], after = 0): Drafts {
  return { editionId, ...matchesOf(editionId, matches, after) };
}
