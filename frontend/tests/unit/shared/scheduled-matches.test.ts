import { describe, expect, it } from 'vitest';
import {
  comingMatches,
  compareScheduled,
  nextScheduledMatch,
} from '#src/shared/scheduled-matches.ts';
import { aScheduledMatch } from '#support/site-data.ts';

/** Vendredi 18 décembre, 21 h à Paris, puis la semaine d'après. */
const TONIGHT = aScheduledMatch({
  scheduledMatchId: 'ce-soir',
  matchday: 3,
  startsAt: '2026-12-18T20:00:00.000Z',
});
const NEXT_WEEK = aScheduledMatch({
  scheduledMatchId: 'semaine-suivante',
  matchday: 4,
  startsAt: '2026-12-25T20:00:00.000Z',
});

/** Le prochain match, à cet instant. */
const at = (now: string, matches = [NEXT_WEEK, TONIGHT]) =>
  nextScheduledMatch(matches, new Date(now))?.scheduledMatchId;

describe('le prochain match', () => {
  it('reste le même juste après son coup d’envoi', () => {
    expect(at('2026-12-18T20:01:00.000Z')).toBe('ce-soir');
  });

  it('change à minuit, à l’heure de Paris', () => {
    expect(at('2026-12-18T22:59:00.000Z')).toBe('ce-soir');
    expect(at('2026-12-18T23:00:00.000Z')).toBe('semaine-suivante');
  });

  it('avec deux matchs le même soir, reste le premier', () => {
    const second = aScheduledMatch({
      scheduledMatchId: 'second',
      matchday: 4,
      startsAt: '2026-12-18T21:00:00.000Z',
    });

    expect(at('2026-12-18T21:30:00.000Z', [second, TONIGHT])).toBe('ce-soir');
  });

  it.each([
    ['annulé', { kind: 'cancelled' }],
    ['perdu par forfait', { kind: 'forfeit', teamId: 't-2' }],
  ] as const)('passe au suivant quand le match est %s', (_case, ruling) => {
    expect(at('2026-12-18T12:00:00.000Z', [NEXT_WEEK, { ...TONIGHT, ruling }])).toBe(
      'semaine-suivante',
    );
  });

  it('n’existe pas quand tout est joué', () => {
    expect(at('2026-12-26T12:00:00.000Z')).toBeUndefined();
  });
});

it('les matchs à venir sont ceux d’un jour non passé, du plus proche au plus lointain', () => {
  const forgotten = aScheduledMatch({
    scheduledMatchId: 'oubli',
    startsAt: '2026-12-17T20:00:00.000Z',
  });

  const coming = comingMatches(
    [NEXT_WEEK, forgotten, TONIGHT],
    new Date('2026-12-18T21:00:00.000Z'),
  );

  expect(coming.map(({ scheduledMatchId }) => scheduledMatchId)).toEqual([
    'ce-soir',
    'semaine-suivante',
  ]);
});

it('à la même heure, les matchs à venir suivent leur journée, puis leur identifiant', () => {
  const match = (scheduledMatchId: string, matchday: number) =>
    aScheduledMatch({ scheduledMatchId, matchday });

  const sorted = [match('c', 2), match('b', 2), match('d', 1)].toSorted(compareScheduled);

  expect(sorted.map(({ scheduledMatchId }) => scheduledMatchId)).toEqual(['d', 'b', 'c']);
});
