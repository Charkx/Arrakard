import { describe, expect, it } from 'vitest';
import { sheetOf } from '#src/features/admin/edition-matches.ts';
import { blankMatch, nextMatch, parseClock } from '#src/features/admin/match-entry.ts';
import { anEditionMatch } from '#support/edition-matches.ts';

describe('parseClock', () => {
  it('lit des minutes et des secondes', () => {
    expect(parseClock(' 32:10 ')).toBe(1930);
  });

  it.each(['32', '32:7', '32:60', '0:00', 'abc', ''])('refuse « %s »', (text) => {
    expect(parseClock(text)).toBeNull();
  });
});

describe('blankMatch', () => {
  it('a cinq lignes vides, du TOP au SUP', () => {
    const match = blankMatch();

    expect(match.lines.map((l) => l.role)).toEqual(['TOP', 'JGL', 'MID', 'ADC', 'SUP']);
    expect(match.lines[0]?.sides[1].playerId).toBe('');
  });
});

describe('nextMatch', () => {
  const PLAYERS = Array.from({ length: 10 }, (_, i) => ({
    id: `p-${String(i)}`,
    nickname: `Joueur ${String(i)}`,
  }));

  it('garde les équipes et les joueurs à leur rôle, et vide tout le reste', () => {
    const previous = sheetOf(anEditionMatch({ isFinal: true })).match;

    const next = nextMatch(previous, PLAYERS);

    expect(next.teams).toEqual(['Noxus', 'Ionia']);
    expect(next.lines.map((l) => [l.role, l.sides[0].playerId, l.sides[1].playerId])).toEqual([
      ['TOP', 'p-0', 'p-5'],
      ['JGL', 'p-1', 'p-6'],
      ['MID', 'p-2', 'p-7'],
      ['ADC', 'p-3', 'p-8'],
      ['SUP', 'p-4', 'p-9'],
    ]);
    expect(next.lines[4]?.sides[0]).toEqual({
      playerId: 'p-4',
      champion: '',
      kills: 0,
      deaths: 0,
      assists: 0,
      gold: 0,
    });
    expect(next.durationSeconds).toBe(0);
    expect(next).not.toHaveProperty('isFinal');
  });

  it('laisse vide la place d’un joueur qui n’est plus dans la liste', () => {
    const previous = sheetOf(anEditionMatch()).match;

    const next = nextMatch(
      previous,
      PLAYERS.filter((p) => p.id !== 'p-5'),
    );

    expect(next.lines[0]?.sides.map((side) => side.playerId)).toEqual(['p-0', '']);
  });
});
