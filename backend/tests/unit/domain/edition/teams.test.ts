import { describe, expect, it } from 'vitest';
import { editionTeams } from '#domain/edition/teams.ts';
import type { Role } from '#domain/performance.ts';

const played = (playerId: string, team: string, role: Role) => ({ playerId, team, role });

describe('editionTeams', () => {
  it('ne rend aucune équipe sans match', () => {
    expect(editionTeams([])).toEqual([]);
  });

  it('range les équipes par nom, et leurs joueurs de TOP à SUP', () => {
    const teams = editionTeams([
      played('vi', 'Zaun', 'JGL'),
      played('zed', 'Écume', 'MID'),
      played('ornn', 'Écume', 'TOP'),
      played('ashe', 'Demacia', 'ADC'),
    ]);

    expect(teams).toEqual([
      { team: 'Demacia', players: [{ playerId: 'ashe', role: 'ADC' }] },
      {
        team: 'Écume',
        players: [
          { playerId: 'ornn', role: 'TOP' },
          { playerId: 'zed', role: 'MID' },
        ],
      },
      { team: 'Zaun', players: [{ playerId: 'vi', role: 'JGL' }] },
    ]);
  });

  it('nomme un joueur une fois, avec le rôle qu’il a le plus joué dans cette équipe', () => {
    const teams = editionTeams([
      played('vi', 'Zaun', 'TOP'),
      played('vi', 'zaun ', 'JGL'),
      played('vi', 'Zaun', 'JGL'),
    ]);

    expect(teams).toEqual([{ team: 'Zaun', players: [{ playerId: 'vi', role: 'JGL' }] }]);
  });

  it('garde un remplaçant à côté du titulaire de son rôle', () => {
    const [team] = editionTeams([played('vi', 'Zaun', 'JGL'), played('ekko', 'Zaun', 'JGL')]);

    expect(team?.players.map((p) => p.playerId)).toEqual(['vi', 'ekko']);
  });

  it('montre dans ses deux équipes un joueur qui en a changé', () => {
    const teams = editionTeams([played('vi', 'Zaun', 'JGL'), played('vi', 'Demacia', 'TOP')]);

    expect(teams.map((t) => [t.team, t.players[0]?.role])).toEqual([
      ['Demacia', 'TOP'],
      ['Zaun', 'JGL'],
    ]);
  });
});
