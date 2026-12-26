import { describe, expect, it } from 'vitest';
import type { EditionType, Facts, ScheduledMatchFact } from '#domain/facts.ts';
import { previewPublication } from '#domain/projection/preview.ts';
import { project } from '#domain/projection/project.ts';
import { V1_RATING_RULES } from '#domain/rating/rules.ts';
import { anEdition, facts, matchesOf, type PerfSpec } from '#support/domain/facts.ts';
import { aTeam } from '#support/domain/team-texts.ts';

const SAL = aTeam({ id: 't-sal', tag: 'SAL', name: 'Salusa' });
const BEFORE = [aTeam({ id: 't-ark', tag: 'ARK', name: 'Arrakeen' }), SAL];
const AFTER = [
  aTeam({
    id: 't-ark',
    tag: 'NOV',
    name: 'Nova',
    formerTags: ['ARK'],
    formerNames: ['Arrakeen'],
  }),
  SAL,
];

/** Zéphyr (ARK) bat Sirocco (Salusa) : une équipe par son tag, l'autre par son nom. */
const GAME: PerfSpec[] = [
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

/** Une finale publiée, avant que l'équipe ne change de nom. */
function published(teams: Facts['teams'], type: EditionType = 'league_div1'): Facts {
  const all = facts(anEdition('e1', { type }, [GAME]));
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

const teamsIn = (all: Facts) =>
  project(all, V1_RATING_RULES).editionStandings.flatMap(({ rows }) => rows.map((r) => r.team));

describe('les projections, après le renommage d’une équipe', () => {
  it('ne changent que le nom affiché : ni les notes, ni les rangs, ni les matchs à venir joués', () => {
    const before = project(published(BEFORE), V1_RATING_RULES);
    const after = project(published(AFTER), V1_RATING_RULES);

    expect(after.scheduledMatchResults).toEqual([
      { matchId: 'e1-m1', scheduledMatchId: 'annonce' },
    ]);
    expect(after).toEqual({
      ...before,
      editionStandings: before.editionStandings.map((standings) => ({
        ...standings,
        rows: standings.rows.map((row) => (row.team === 'ARK' ? { ...row, team: 'NOV' } : row)),
      })),
      recaps: before.recaps.map((recap) => ({ ...recap, winnerTeam: 'NOV' })),
    });
  });

  it('laissent son nom à une équipe d’un soir qui portait le même', () => {
    expect(teamsIn(published(AFTER, 'league_div1'))).toEqual(['NOV', 'Salusa']);
    expect(teamsIn(published(AFTER, 'inhouse'))).toEqual(['ARK', 'Salusa']);
  });
});

describe('l’aperçu, après le renommage d’une équipe', () => {
  it('donne le nom actuel d’une équipe dont les brouillons portent l’ancien', () => {
    const pending = matchesOf('e1', [GAME], 1);
    const drafts = {
      editionId: 'e1',
      ...pending,
      matches: pending.matches.map((m) => ({ ...m, isFinal: true })),
    };

    const preview = previewPublication(published(AFTER), drafts, V1_RATING_RULES);

    expect(preview.winnerTeam).toBe('NOV');
    expect(preview.players.map(({ team }) => team)).toEqual(['Salusa', 'NOV']);
  });
});
