import { describe, expect, it } from 'vitest';
import { bannerPatternOf, defaultBannerPattern } from '#domain/edition/banner.ts';

describe('bannerPatternOf', () => {
  it('garde le motif choisi par l’admin', () => {
    expect(bannerPatternOf({ type: 'inhouse', bannerPattern: 'snow' })).toBe('snow');
  });

  it.each([
    ['league_div1', 'hexagons'],
    ['league_div2', 'hexagons'],
    ['inhouse', 'dunes'],
    ['tournament', 'storm'],
    ['lan', 'city'],
    ['external_lan', 'city'],
    ['external_event', 'moon'],
  ] as const)('sans motif choisi, déduit le motif du type : %s → %s', (type, pattern) => {
    expect(bannerPatternOf({ type, bannerPattern: null })).toBe(pattern);
    expect(defaultBannerPattern(type)).toBe(pattern);
  });
});
