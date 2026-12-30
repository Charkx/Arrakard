import { describe, expect, it } from 'vitest';
import { seasonTeam } from '#domain/player-story/season-team.ts';
import { aGame, games, MAREES, PHARES } from '#support/domain/player-story.ts';

const TEAMS = [PHARES, MAREES];

describe('l’équipe d’une saison', () => {
  it('est celle pour qui il a le plus joué', () => {
    const played = [...games(1, { team: 'MAR' }), ...games(2, { team: 'PHA' })];

    expect(seasonTeam({ isActive: false, games: played }, null, TEAMS)).toBe(PHARES);
  });

  it('ne compte que la ligue et les tournois : ailleurs, les équipes sont d’un soir', () => {
    const played = [
      ...games(3, { editionId: 'soir', editionType: 'inhouse', team: 'Demacia' }),
      ...games(3, { editionId: 'lan', editionType: 'lan', team: 'MAR' }),
      aGame({ editionId: 'coupe', editionType: 'tournament', team: 'PHA' }),
    ];

    expect(seasonTeam({ isActive: false, games: played }, null, TEAMS)).toBe(PHARES);
  });

  it('manque à qui n’a joué qu’une soirée In House', () => {
    const played = [aGame({ editionType: 'inhouse', team: 'Demacia' })];

    expect(seasonTeam({ isActive: false, games: played }, null, TEAMS)).toBeNull();
  });

  it('est la dernière en date s’il a autant joué pour deux équipes', () => {
    const played = [
      aGame({ editionId: 'printemps', editionDate: '2026-04-01', team: 'MAR' }),
      aGame({ editionId: 'hiver', editionDate: '2026-01-10', team: 'PHA' }),
    ];

    expect(seasonTeam({ isActive: false, games: played.toReversed() }, null, TEAMS)).toBe(MAREES);
    expect(seasonTeam({ isActive: false, games: played }, null, TEAMS)).toBe(MAREES);
  });

  it('réunit les matchs écrits sous son tag et sous son nom', () => {
    const played = [
      aGame({ matchNumber: 1, team: 'PHA' }),
      aGame({ matchNumber: 2, team: 'Les Phares' }),
      ...games(1, { editionId: 'z', team: 'MAR' }),
    ];

    expect(seasonTeam({ isActive: false, games: played }, null, TEAMS)).toBe(PHARES);
  });

  it('est celle d’aujourd’hui dans la saison active, même juste après un transfert', () => {
    const played = games(5, { team: 'PHA' });

    expect(seasonTeam({ isActive: true, games: played }, MAREES, TEAMS)).toBe(MAREES);
  });

  it('manque dans la saison active à qui a quitté son équipe', () => {
    const played = games(5, { team: 'PHA' });

    expect(seasonTeam({ isActive: true, games: played }, null, TEAMS)).toBeNull();
  });
});
