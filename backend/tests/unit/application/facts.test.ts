import { describe, expect, it } from 'vitest';
import { toFacts } from '#application/facts.ts';
import { OFFICIAL_SCORING } from '#domain/index.ts';
import {
  FIXTURE_ROWS,
  LEAGUE_ID,
  MATCH_ID,
  OFF_SEASON_ID,
  SEASON_ID,
  ZEPHYR_ID,
} from '#support/application/fixture.ts';

describe('toFacts', () => {
  const facts = toFacts(FIXTURE_ROWS);

  it('traduit les lignes en faits du domaine, colonne par colonne', () => {
    expect(facts.seasons).toEqual([{ id: SEASON_ID }]);
    expect(facts.matches).toEqual([
      {
        id: MATCH_ID,
        editionId: LEAGUE_ID,
        matchNumber: 1,
        winnerTeam: 'ARK',
        durationSeconds: 1800,
      },
    ]);
    expect(facts.performances[0]).toEqual({
      matchId: MATCH_ID,
      line: 0,
      side: 'A',
      playerId: ZEPHYR_ID,
      team: 'ARK',
      role: 'TOP',
      champion: 'Ornn',
      result: 'win',
      kills: 3,
      deaths: 1,
      assists: 7,
      gold: 12000,
    });
    expect(facts.players).toContainEqual({ id: ZEPHYR_ID, nickname: 'Zéphyr' });
  });

  it('donne à un match sa série et la journée que la v1 a écrite, s’il en a', () => {
    const [match] = FIXTURE_ROWS.matches;
    if (!match) throw new Error('Le jeu d’essai a un match.');
    const series = { series_round: null, series_matchday: 4, best_of: 3 } as const;

    const { matches } = toFacts({
      ...FIXTURE_ROWS,
      matches: [
        { ...match, matchday: null, series_id: 's-1', ...series },
        { ...match, matchday: 2, series_id: null, best_of: null },
      ],
    });

    expect(matches[0]).toMatchObject({
      series: { id: 's-1', round: null, matchday: 4, bestOf: 3 },
    });
    expect(matches[0]).not.toHaveProperty('matchday');
    expect(matches[1]).toMatchObject({ matchday: 2 });
    expect(matches[1]).not.toHaveProperty('series');
  });

  it('dit d’une saison clôturée son heure et sa règle des récompenses, ou qu’on ne les connaît pas', () => {
    const season = { id: 's1', status: 'closed' as const };
    const closedAt = new Date('2026-06-30T18:00:00.000Z');

    const { seasons } = toFacts({
      ...FIXTURE_ROWS,
      seasons: [
        { ...season, closed_at: closedAt, reward_rules: 'onePerPlayer' },
        { ...season, closed_at: null, reward_rules: null },
      ],
    });

    expect(seasons).toEqual([
      { id: 's1', closedAt: '2026-06-30T18:00:00.000Z', rewardRules: 'onePerPlayer' },
      { id: 's1', closedAt: null },
    ]);
  });

  it('traduit une note de patch', () => {
    const { patchNotes } = toFacts({
      ...FIXTURE_ROWS,
      patch_notes: [
        {
          id: 'n1',
          published_at: new Date('2026-07-01T12:00:00.000Z'),
          rules: 'e1_e2',
          season_id: SEASON_ID,
        },
      ],
    });

    expect(patchNotes).toEqual([
      { id: 'n1', publishedAt: '2026-07-01T12:00:00.000Z', rules: 'e1_e2', seasonId: SEASON_ID },
    ]);
  });

  it('dit d’une publication si elle désigne le MVP, et seulement alors', () => {
    const row = {
      id: 'p1',
      edition_id: LEAGUE_ID,
      published_at: new Date('2026-02-01T12:00:00.000Z'),
      match_ids: [MATCH_ID],
      designates_event_mvp: false,
    };
    const fact = {
      id: 'p1',
      editionId: LEAGUE_ID,
      publishedAt: '2026-02-01T12:00:00.000Z',
      matchIds: [MATCH_ID],
    };

    const { publications } = toFacts({
      ...FIXTURE_ROWS,
      publications: [row, { ...row, designates_event_mvp: true }],
    });

    expect(publications).toEqual([fact, { ...fact, designatesEventMvp: true }]);
  });

  it('garde le MVP de soirée quand il existe, et l’omet sinon', () => {
    expect(facts.editions).toEqual([
      {
        id: LEAGUE_ID,
        type: 'league_div1',
        date: '2026-02-01',
        seasonId: SEASON_ID,
        prestige: 'championship',
        eventMvpPlayerId: ZEPHYR_ID,
      },
      {
        id: OFF_SEASON_ID,
        type: 'inhouse',
        date: '2026-03-01',
        seasonId: null,
        prestige: 'normal',
      },
    ]);
  });

  it('donne à un événement externe ses participants et la victoire déclarée', () => {
    const { editions } = toFacts({
      ...FIXTURE_ROWS,
      editions: FIXTURE_ROWS.editions.map((e) =>
        e.id === OFF_SEASON_ID ? { ...e, arrakis_won: true } : e,
      ),
      edition_participants: [{ edition_id: OFF_SEASON_ID, player_id: ZEPHYR_ID }],
    });

    expect(editions.map((e) => [e.id, e.participantIds, e.arrakisWon])).toEqual([
      [LEAGUE_ID, undefined, undefined],
      [OFF_SEASON_ID, [ZEPHYR_ID], true],
    ]);
  });

  describe('le barème d’une édition', () => {
    const scoringOf = (scoring: unknown) =>
      toFacts({
        ...FIXTURE_ROWS,
        editions: FIXTURE_ROWS.editions.slice(0, 1).map((e) => ({ ...e, scoring })),
      }).editions[0]?.scoring;

    it('est transmis au calcul', () => {
      const own = { ...OFFICIAL_SCORING, win: 7 };

      expect(scoringOf(own)).toEqual(own);
    });

    it('mal formé, est omis : le calcul garde l’officiel au lieu de donner NaN', () => {
      expect(scoringOf({ win: 1 })).toBeUndefined();
    });
  });

  it('transmet le MVP d’un match quand il existe', () => {
    const { matches } = toFacts({
      ...FIXTURE_ROWS,
      matches: FIXTURE_ROWS.matches.map((m) => ({ ...m, mvp_player_id: ZEPHYR_ID })),
    });

    expect(matches[0]?.mvpPlayerId).toBe(ZEPHYR_ID);
  });
});
