import { describe, expect, it } from 'vitest';
import { daysToSeasonEnd, daysUntil, todayInParis } from '#src/shared/today.ts';

describe('daysUntil', () => {
  it.each([
    ['le lendemain', '2026-12-20', '2026-12-19', 1],
    ['le jour même', '2026-12-20', '2026-12-20', 0],
    ['d’une année à l’autre', '2027-01-02', '2026-12-30', 3],
    ['quand l’heure d’été commence entre les deux', '2026-03-30', '2026-03-28', 2],
    ['quand l’heure d’hiver commence entre les deux', '2026-10-26', '2026-10-24', 2],
  ])('compte les jours, %s', (_case, date, today, days) => {
    expect(daysUntil(date, today)).toBe(days);
  });

  it.each([
    ['en hiver, à 23 h 30 UTC', '2026-12-18T23:30:00Z'],
    ['en hiver, à minuit pile à Paris', '2026-12-18T23:00:00Z'],
  ])('part du jour de Paris, déjà le lendemain : %s', (_case, instant) => {
    expect(daysUntil('2026-12-20', todayInParis(new Date(instant)))).toBe(1);
  });

  it('part du jour de Paris, déjà le lendemain à 22 h 30 UTC en été', () => {
    expect(daysUntil('2026-07-11', todayInParis(new Date('2026-07-09T22:30:00Z')))).toBe(1);
  });
});

describe('daysToSeasonEnd', () => {
  it.each([
    ['dans seize jours', '2026-12-31', 16],
    ['aujourd’hui', '2026-12-15', 0],
    ['déjà passée : rien à annoncer', '2026-12-14', null],
    ['inconnue : rien à annoncer', null, null],
  ] as const)('%s', (_case, plannedEndDate, days) => {
    expect(daysToSeasonEnd(plannedEndDate, '2026-12-15')).toBe(days);
  });
});
