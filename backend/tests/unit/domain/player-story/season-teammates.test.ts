import { describe, expect, it } from 'vitest';
import { seasonTeammates, type SeasonTeammates } from '#domain/player-story/season-teammates.ts';
import { aGame, aLineup, MAREES, PHARES } from '#support/domain/player-story.ts';

const TEAMS = [PHARES, MAREES];

const idsOf = ({ teammates }: SeasonTeammates) => teammates.map(({ playerId }) => playerId);

describe('les coéquipiers d’une saison', () => {
  it('sont ceux des matchs joués pour son équipe, pas ceux d’un soir', () => {
    const games = [
      aGame({ matchId: 'm1', team: 'Les Phares' }),
      aGame({ matchId: 'm2', editionType: 'inhouse', team: 'Demacia' }),
      aGame({ matchId: 'm3', team: 'MAR' }),
    ];
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], ['mousse']),
      ...aLineup('m2', ['vigie', 'grappin'], ['mousse']),
      ...aLineup('m3', ['vigie', 'balise'], ['mousse']),
    ];

    const found = seasonTeammates({ playerId: 'vigie', team: PHARES, games, lines }, TEAMS);

    expect(found.playedFor).toBe('team');
    expect(idsOf(found)).toEqual(['hauban']);
  });

  it('sont, sans équipe, ceux avec qui il a joué', () => {
    const games = [aGame({ matchId: 'm1', editionType: 'inhouse', team: 'Demacia' })];
    const lines = aLineup('m1', ['vigie', 'grappin', 'misaine'], ['mousse']);

    const found = seasonTeammates({ playerId: 'vigie', team: null, games, lines }, TEAMS);

    expect(found.playedFor).toBe('anyTeam');
    expect(idsOf(found)).toEqual(['grappin', 'misaine']);
  });

  it('sont les quatre qui ont le plus joué avec lui, de TOP à SUP', () => {
    const games = [aGame({ matchId: 'm1' }), aGame({ matchId: 'm2', matchNumber: 2 })];
    const lines = [
      ...aLineup('m1', ['hauban', 'vigie', 'misaine', 'cabestan', 'remplacant'], []),
      ...aLineup('m2', ['hauban', 'vigie', 'misaine', 'cabestan', 'boussole'], []),
      ...aLineup('m3', ['hauban', 'vigie', 'misaine', 'cabestan', 'boussole'], []),
    ];
    const season = {
      playerId: 'vigie',
      team: PHARES,
      games: [...games, aGame({ matchId: 'm3', matchNumber: 3 })],
      lines: lines.toReversed(),
    };

    expect(idsOf(seasonTeammates(season, TEAMS))).toEqual([
      'hauban',
      'misaine',
      'cabestan',
      'boussole',
    ]);
  });

  it('sont, sans match pour son équipe, ceux avec qui il a le plus joué, et le résultat le dit', () => {
    const games = [
      aGame({ matchId: 'm1', team: 'PHA' }),
      aGame({ matchId: 'm2', editionType: 'inhouse', team: 'Demacia' }),
    ];
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], []),
      ...aLineup('m2', ['vigie', 'grappin'], []),
    ];

    const found = seasonTeammates({ playerId: 'vigie', team: MAREES, games, lines }, TEAMS);

    expect(found.playedFor).toBe('anyTeam');
    expect(idsOf(found)).toEqual(['grappin', 'hauban']);
  });

  it('reconnaissent son équipe à son tag, même lue ailleurs', () => {
    const games = [
      aGame({ matchId: 'm1' }),
      aGame({ matchId: 'm2', editionType: 'inhouse', team: 'Demacia' }),
    ];
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], []),
      ...aLineup('m2', ['vigie', 'grappin'], []),
    ];

    const found = seasonTeammates({ playerId: 'vigie', team: { ...PHARES }, games, lines }, TEAMS);

    expect(idsOf(found)).toEqual(['hauban']);
  });
});
