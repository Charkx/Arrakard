import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  forgetReturnPath,
  rememberReturnPath,
  returnPath,
  withoutDiscordReturn,
} from '#src/data/discord-return.ts';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('withoutDiscordReturn', () => {
  it.each([
    ['', ''],
    ['?code=abc&sb_flow_id=1', ''],
    ['#error=access_denied&error_code=x&error_description=non&sb=', ''],
    ['?page=2&code=abc', '?page=2'],
    ['?page=2', '?page=2'],
    ['#une-ancre', '#une-ancre'],
  ])('de « %s », garde « %s »', (part, kept) => {
    expect(withoutDiscordReturn(part)).toBe(kept);
  });
});

describe('la page où revenir après la connexion', () => {
  it('se retient, puis s’oublie', () => {
    rememberReturnPath('/event/e-1?tab=matches');
    expect(returnPath()).toBe('/event/e-1?tab=matches');

    forgetReturnPath();
    expect(returnPath()).toBeNull();
  });

  it.each(['https://ailleurs.example', '//ailleurs.example', '/\\ailleurs.example', 'event', ''])(
    'ne mène jamais hors du site : « %s » est ignoré',
    (address) => {
      sessionStorage.setItem('arrakis_return', address);

      expect(returnPath()).toBeNull();
    },
  );

  it('un navigateur qui refuse le stockage n’empêche pas de se connecter', () => {
    vi.spyOn(globalThis, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('Stockage refusé', 'SecurityError');
    });

    expect(() => {
      rememberReturnPath('/event/e-1');
      forgetReturnPath();
    }).not.toThrow();
    expect(returnPath()).toBeNull();
    vi.restoreAllMocks();
  });
});
