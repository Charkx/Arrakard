import type { EditionType, Facts, ScheduledMatchFact } from '#domain/facts.ts';
import { anEdition, facts, type PerfSpec } from './facts.ts';
import { aTeam } from './team-texts.ts';

const SALUSA = aTeam({ id: 't-sal', tag: 'SAL', name: 'Salusa' });
/** ARK « Arrakeen » et SAL « Salusa », avant tout renommage. */
export const TEAMS_BEFORE = [aTeam({ id: 't-ark', tag: 'ARK', name: 'Arrakeen' }), SALUSA];
/** Les mêmes, une fois ARK devenue NOV « Nova ». */
export const TEAMS_AFTER = [
  aTeam({
    id: 't-ark',
    tag: 'NOV',
    name: 'Nova',
    formerTags: ['ARK'],
    formerNames: ['Arrakeen'],
  }),
  SALUSA,
];

/** Zéphyr (ARK) bat Sirocco (Salusa) : une équipe par son tag, l'autre par son nom. */
export const RENAMED_GAME: PerfSpec[] = [
  { playerId: 'zephyr', team: 'ARK', kills: 9 },
  { playerId: 'sirocco', team: 'Salusa', side: 'B', result: 'loss', deaths: 9 },
];

const ANNOUNCED: ScheduledMatchFact = {
  id: 'annonce',
  editionId: 'e1',
  matchday: 1,
  teamIds: ['t-sal', 't-ark'],
  startsAt: '2026-01-01T19:00:00.000Z',
  enteredAt: '2025-12-20T10:00:00.000Z',
};

/** Une finale publiée sous l'ancien tag, annoncée comme match à venir, et ces équipes. */
export function finalUnderFormerTag(
  teams: Facts['teams'],
  type: EditionType = 'league_div1',
): Facts {
  const all = facts(anEdition('e1', { type }, [RENAMED_GAME]));
  return {
    ...all,
    matches: all.matches.map((m) => ({ ...m, isFinal: true })),
    publications: [
      { id: 'p1', editionId: 'e1', publishedAt: '2026-01-01T22:00:00.000Z', matchIds: ['e1-m1'] },
    ],
    teams,
    scheduledMatches: [ANNOUNCED],
  };
}
