import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Rewrite {
  readonly source: string;
  readonly has?: readonly { readonly type: string; readonly key: string; readonly value: string }[];
  readonly destination: string;
}

const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  readonly rewrites: readonly Rewrite[];
};

/** La première règle qui convient, comme chez Vercel, pour un visiteur qui se présente ainsi. */
const ruleFor = (path: string, userAgent: string) =>
  rewrites.find(
    ({ source, has = [] }) =>
      new RegExp(`^${source.replace(':id', '[^/]+')}$`).test(path) &&
      has.every(
        ({ type, key, value }) =>
          type === 'header' && key === 'user-agent' && new RegExp(`^${value}$`).test(userAgent),
      ),
  )?.destination;

const DISCORD = 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)';
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0.0.0 Safari/537.36';
const RECAP = '/recap/30000000-0000-4000-8000-000000000001';
const EVENT = '/event/20000000-0000-4000-8000-000000000001';
const PLAYER = '/player/40000000-0000-4000-8000-000000000001';

describe('les adresses du site chez Vercel', () => {
  it('envoient le robot de Discord vers l’aperçu de lien d’un récap', () => {
    const destination = ruleFor(RECAP, DISCORD);

    expect(destination).toBe('/api/link-preview?page=recap&id=:id');
    expect(existsSync('api/link-preview.ts')).toBe(true);
  });

  it('envoient le robot de Discord vers l’aperçu de lien d’un événement', () => {
    expect(ruleFor(EVENT, DISCORD)).toBe('/api/link-preview?page=event&id=:id');
  });

  it('envoient le robot de Discord vers l’aperçu de lien d’une fiche de joueur', () => {
    expect(ruleFor(PLAYER, DISCORD)).toBe('/api/link-preview?page=player&id=:id');
  });

  it('rendent le site à un visiteur qui ouvre un événement ou une fiche', () => {
    expect(ruleFor(EVENT, BROWSER)).toBe('/index.html');
    expect(ruleFor(RECAP, BROWSER)).toBe('/index.html');
    expect(ruleFor(PLAYER, BROWSER)).toBe('/index.html');
  });

  it('rendent le site au robot de Discord partout ailleurs', () => {
    expect(ruleFor('/', DISCORD)).toBe('/index.html');
    expect(ruleFor('/players', DISCORD)).toBe('/index.html');
    expect(ruleFor('/team/1', DISCORD)).toBe('/index.html');
  });
});
