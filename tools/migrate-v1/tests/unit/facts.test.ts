import { describe, expect, it } from 'vitest';
import { planFacts } from '#src/facts.ts';
import { planMigration } from '#src/plan.ts';
import { aV1Dump, aV1Edition } from '#support/v1-builders.ts';

const { rows } = planMigration(aV1Dump({ editions: [aV1Edition({ mvp_player_name: 'Zéphyr' })] }));

describe('planFacts', () => {
  it('traduit les lignes v2 en faits du domaine', () => {
    const facts = planFacts(rows);

    expect(facts.seasons).toEqual([{ id: 'season-1' }]);
    expect(facts.editions).toEqual([
      {
        id: 'edition-1',
        type: 'league_div1',
        date: '2026-02-01',
        seasonId: 'season-1',
        prestige: 'championship',
        eventMvpPlayerId: 'player-zephyr',
      },
    ]);
    expect(facts.matches).toEqual([
      {
        id: 'match-1',
        editionId: 'edition-1',
        matchNumber: 1,
        winnerTeam: 'ARK',
        durationSeconds: 1800,
      },
    ]);
    expect(facts.performances[0]).toEqual({
      matchId: 'match-1',
      line: 0,
      side: 'A',
      playerId: 'player-zephyr',
      team: 'ARK',
      role: 'TOP',
      champion: 'Ornn',
      result: 'win',
      kills: 3,
      deaths: 1,
      assists: 7,
      gold: 12000,
    });
    expect(facts.players).toContainEqual({ id: 'player-zephyr', nickname: 'Zéphyr' });
    expect(facts.publications).toMatchObject([{ editionId: 'edition-1', matchIds: ['match-1'] }]);
  });

  it('omet le MVP de soirée quand il n’y en a pas', () => {
    const facts = planFacts(planMigration(aV1Dump()).rows);

    expect(facts.editions[0]).not.toHaveProperty('eventMvpPlayerId');
  });
});
