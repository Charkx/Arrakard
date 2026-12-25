import { describe, expect, it } from 'vitest';
import { parisInstant, parisTime } from '#domain/index.ts';

describe('l’heure de Paris', () => {
  it.each([
    ['en hiver, une heure d’avance sur UTC', '2026-12-18', '21:00', '2026-12-18T20:00:00.000Z'],
    ['en été, deux heures', '2026-07-03', '21:00', '2026-07-03T19:00:00.000Z'],
    ['juste après minuit, la veille en UTC', '2026-07-03', '00:30', '2026-07-02T22:30:00.000Z'],
    [
      'le jour du passage à l’heure d’été, le soir',
      '2027-03-28',
      '21:00',
      '2027-03-28T19:00:00.000Z',
    ],
    ['ce jour-là, avant le changement', '2027-03-28', '01:30', '2027-03-28T00:30:00.000Z'],
    ['ce jour-là, juste après', '2027-03-28', '03:00', '2027-03-28T01:00:00.000Z'],
    [
      'le jour du retour à l’heure d’hiver, le soir',
      '2026-10-25',
      '21:00',
      '2026-10-25T20:00:00.000Z',
    ],
    ['ce jour-là, avant le changement', '2026-10-25', '01:30', '2026-10-24T23:30:00.000Z'],
  ])('%s', (_case, date, time, instant) => {
    expect(parisInstant(date, time)).toBe(instant);
    expect(parisTime(instant)).toEqual({ date, time });
  });

  it('une heure qui n’existe pas, au passage à l’heure d’été, avance d’une heure', () => {
    expect(parisTime(parisInstant('2027-03-28', '02:30'))).toEqual({
      date: '2027-03-28',
      time: '03:30',
    });
  });

  it('une heure qui existe deux fois, au retour à l’heure d’hiver, est la première', () => {
    expect(parisInstant('2026-10-25', '02:30')).toBe('2026-10-25T00:30:00.000Z');
  });
});
