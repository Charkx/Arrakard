import { describe, expect, it } from 'vitest';
import {
  compareScheduled,
  currentMatchday,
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

/** Le prochain match et la journée en cours, à cet instant. */
const at = (now: string, matches = [NEXT_WEEK, TONIGHT]) => {
  const next = nextScheduledMatch(matches, new Date(now));
  return [next?.scheduledMatchId, currentMatchday(next, [{ matchday: 2 }])];
};

describe('le prochain match et la journée en cours', () => {
  it('restent ceux du match juste après son coup d’envoi', () => {
    expect(at('2026-12-18T20:01:00.000Z')).toEqual(['ce-soir', 3]);
  });

  it('changent à minuit, à l’heure de Paris', () => {
    expect(at('2026-12-18T22:59:00.000Z')).toEqual(['ce-soir', 3]);
    expect(at('2026-12-18T23:00:00.000Z')).toEqual(['semaine-suivante', 4]);
  });

  it('avec deux matchs le même soir, restent ceux du premier', () => {
    const second = aScheduledMatch({
      scheduledMatchId: 'second',
      matchday: 4,
      startsAt: '2026-12-18T21:00:00.000Z',
    });

    expect(at('2026-12-18T21:30:00.000Z', [second, TONIGHT])).toEqual(['ce-soir', 3]);
  });

  it.each([
    ['annulé', { kind: 'cancelled' }],
    ['perdu par forfait', { kind: 'forfeit', teamId: 't-2' }],
  ] as const)('passent au suivant quand le match est %s', (_case, ruling) => {
    expect(at('2026-12-18T12:00:00.000Z', [NEXT_WEEK, { ...TONIGHT, ruling }])).toEqual([
      'semaine-suivante',
      4,
    ]);
  });

  it('sans prochain match, la journée en cours est la dernière jouée', () => {
    expect(at('2026-12-26T12:00:00.000Z')).toEqual([undefined, 2]);
  });
});

it('à la même heure, les matchs à venir suivent leur journée, puis leur identifiant', () => {
  const match = (scheduledMatchId: string, matchday: number) =>
    aScheduledMatch({ scheduledMatchId, matchday });

  const sorted = [match('c', 2), match('b', 2), match('d', 1)].toSorted(compareScheduled);

  expect(sorted.map(({ scheduledMatchId }) => scheduledMatchId)).toEqual(['d', 'b', 'c']);
});
