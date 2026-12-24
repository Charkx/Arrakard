import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDateText } from '#src/shared/i18n/date-text.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';

const write = (date: string, options: Intl.DateTimeFormatOptions, browser = 'fr-FR') => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(browser);
  const { result } = renderHook(() => useDateText('2026-12-15'), { wrapper: I18nProvider });
  return result.current(date, options);
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('écrire une date', () => {
  it('tait l’année en cours', () => {
    expect(write('2026-12-20', { day: 'numeric', month: 'long' })).toBe('20 décembre');
  });

  it('ajoute une autre année à côté du mois', () => {
    expect(write('2027-02-13', { day: 'numeric', month: 'long' })).toBe('13 février 2027');
  });

  it('n’ajoute jamais l’année à un jour seul', () => {
    expect(write('2027-02-13', { day: 'numeric' })).toBe('13');
  });

  it('suit la langue affichée', () => {
    expect(write('2027-02-13', { day: 'numeric', month: 'long' }, 'en-GB')).toBe(
      '13 February 2027',
    );
  });
});
