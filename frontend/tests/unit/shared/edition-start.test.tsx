import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from '#src/shared/components/Countdown.tsx';
import {
  timeLeft,
  useEveryMinute,
  useStartTimeText,
  type EditionStart,
} from '#src/shared/edition-start.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';

const WINTER: EditionStart = { date: '2026-12-20', startTime: '21:00' };
const SUMMER: EditionStart = { date: '2026-07-03', startTime: '21:00' };
const UNTIMED: EditionStart = { date: '2026-12-20', startTime: null };

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  vi.stubEnv('TZ', 'Europe/Paris');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('timeLeft', () => {
  it.each([
    ['les jours, avant le jour même', WINTER, '2026-12-19T22:59:00Z', 'days', 1],
    ['les heures, dès minuit à Paris', WINTER, '2026-12-19T23:00:00Z', 'hours', 21],
    [
      'les heures entières, sans jamais en annoncer trop',
      WINTER,
      '2026-12-20T17:01:00Z',
      'hours',
      2,
    ],
    ['la dernière heure', WINTER, '2026-12-20T19:00:00Z', 'hours', 1],
    ['puis les minutes', WINTER, '2026-12-20T19:01:00Z', 'minutes', 59],
    ['la dernière minute, même entamée', WINTER, '2026-12-20T19:59:30Z', 'minutes', 1],
    ['aujourd’hui, à l’heure dite', WINTER, '2026-12-20T20:00:00Z', 'days', 0],
    ['aujourd’hui, jusqu’à minuit', WINTER, '2026-12-20T22:59:00Z', 'days', 0],
    [
      'aujourd’hui, sur une page restée ouverte le lendemain',
      WINTER,
      '2026-12-21T09:00:00Z',
      'days',
      0,
    ],
    ['en été, avec deux heures d’avance sur UTC', SUMMER, '2026-07-03T17:00:00Z', 'hours', 2],
    ['en été, jusqu’à l’heure dite', SUMMER, '2026-07-03T19:00:00Z', 'days', 0],
    ['les jours, sans heure de début', UNTIMED, '2026-12-18T12:00:00Z', 'days', 2],
    ['aujourd’hui, sans heure de début', UNTIMED, '2026-12-20T12:00:00Z', 'days', 0],
  ] as const)('donne %s', (_case, edition, now, unit, count) => {
    expect(timeLeft(edition, new Date(now))).toEqual({ unit, count });
  });
});

describe('le compte à rebours', () => {
  /** Une page qui se réveille à chaque minute, comme l'accueil et la page d'une édition. */
  function Page({ edition }: { readonly edition: EditionStart }) {
    useEveryMinute(edition.startTime !== null);
    return <Countdown edition={edition} />;
  }
  const open = (edition: EditionStart, now: string) => {
    vi.useFakeTimers({ now: new Date(now) });
    const { container } = render(<Page edition={edition} />, { wrapper: I18nProvider });
    return () => container.textContent;
  };
  const wait = (minutes: number) => {
    act(() => {
      vi.advanceTimersByTime(minutes * 60 * 1000);
    });
  };

  it('avance tout seul : les heures, les minutes, puis « Aujourd’hui »', () => {
    const shown = open(WINTER, '2026-12-20T17:59:20Z');

    expect(shown()).toBe('Dans 2 heures');
    wait(1);
    expect(shown()).toBe('Dans 2 heures');
    wait(1);
    expect(shown()).toBe('Dans 1 heure');
    wait(60);
    expect(shown()).toBe('Dans 59 minutes');
    wait(58);
    expect(shown()).toBe('Dans 1 minute');
    wait(1);
    expect(shown()).toBe('Aujourd’hui');
  });

  it('se lit en anglais', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');

    expect(open(WINTER, '2026-12-20T17:00:00Z')()).toBe('In 3 hours');
  });

  it('ne se réveille pas sans heure de début', () => {
    const shown = open(UNTIMED, '2026-12-20T17:00:00Z');

    expect(shown()).toBe('Aujourd’hui');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('l’heure de début affichée', () => {
  const written = (edition: EditionStart, today = '2026-07-01') =>
    renderHook(() => useStartTimeText(today), { wrapper: I18nProvider }).result.current(edition);

  it.each([
    ['en hiver', WINTER],
    ['en été', SUMMER],
  ])('est celle que l’admin a saisie, %s', (_season, edition) => {
    expect(written(edition)).toBe('21:00');
  });

  it.each([
    ['Montréal', 'America/Montreal', WINTER],
    ['La Réunion', 'Indian/Reunion', SUMMER],
    ['Londres', 'Europe/London', SUMMER],
  ])('dit que c’est celle de Paris à un visiteur de %s', (_city, zone, edition) => {
    vi.stubEnv('TZ', zone);

    expect(written(edition)).toBe('21:00 (heure de Paris)');
  });

  it('ne le précise pas à un visiteur qui a la même heure que Paris', () => {
    vi.stubEnv('TZ', 'Europe/Brussels');

    expect(written(WINTER)).toBe('21:00');
  });

  it('se tait une fois le jour passé, et sans heure de début', () => {
    expect(written(WINTER, '2026-12-20')).toBe('21:00');
    expect(written(WINTER, '2026-12-21')).toBeNull();
    expect(written(UNTIMED)).toBeNull();
  });
});
