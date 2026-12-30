import { describe, expect, it } from 'vitest';
import { highlights, type HighlightGame } from '#domain/edition/highlights.ts';

const played = (
  playerId: string,
  kda: string,
  { result = 'win', gold }: { result?: 'win' | 'loss'; gold?: number } = {},
) => {
  const [kills = 0, deaths = 0, assists = 0] = kda.split('/').map(Number);
  return { playerId, result, kills, deaths, assists, ...(gold !== undefined && { gold }) };
};
type Line = ReturnType<typeof played>;

const aGame = (
  matchNumber: number,
  performances: readonly Line[],
  durationSeconds = 1800,
): HighlightGame<Line> => ({ matchNumber, durationSeconds, performances });

const read = (games: readonly HighlightGame<Line>[]) =>
  highlights(games).map(({ kind, game, performance }) => [
    kind,
    game.matchNumber,
    performance?.playerId ?? null,
  ]);

describe('highlights', () => {
  it('ne trouve aucun exploit sans match', () => {
    expect(read([])).toEqual([]);
  });

  it('retient quatre exploits au plus, chacun dans un match différent', () => {
    const games = [
      aGame(1, [played('ahri', '9/0/13'), played('ornn', '1/2/3')]),
      aGame(2, [played('jinx', '15/6/2'), played('ornn', '1/2/3')]),
      aGame(3, [played('thresh', '1/5/25'), played('ornn', '1/2/3')]),
      aGame(4, [played('ornn', '1/2/3')], 2400),
      aGame(5, [played('vi', '4/0/5')]),
    ];

    expect(read(games)).toEqual([
      ['bestGame', 1, 'ahri'],
      ['mostKills', 2, 'jinx'],
      ['mostAssists', 3, 'thresh'],
      ['longestGame', 4, null],
    ]);
  });

  it('ne présente pas un second rang comme un record : il passe au suivant', () => {
    const games = [
      aGame(1, [played('ahri', '20/1/30')], 2400),
      aGame(2, [played('vi', '4/0/5'), played('jinx', '3/3/3', { gold: 15_000 })]),
      aGame(3, [played('jinx', '9/9/9', { gold: 16_000 })]),
    ];

    // Le record de kills, d'assists et de durée est dans la partie déjà montrée.
    expect(read(games)).toEqual([
      ['bestGame', 1, 'ahri'],
      ['deathless', 2, 'vi'],
      ['mostGold', 3, 'jinx'],
    ]);
  });

  it('à égalité, garde le premier match', () => {
    const games = [aGame(2, [played('vi', '5/1/5')]), aGame(1, [played('ahri', '5/1/5')])];

    expect(read(games)[0]).toEqual(['bestGame', 1, 'ahri']);
  });

  it('à égalité entre deux éditions, garde le premier match dans l’ordre donné', () => {
    const later = { ...aGame(1, [played('vi', '5/1/5')]), editionDate: '2026-12-01' };
    const earlier = { ...aGame(2, [played('ahri', '5/1/5')]), editionDate: '2026-10-01' };

    const [first] = highlights([later, earlier], (a, b) =>
      a.editionDate.localeCompare(b.editionDate),
    );

    expect(first?.performance?.playerId).toBe('ahri');
  });

  it('une défaite compte moitié moins pour la plus belle partie', () => {
    const games = [aGame(1, [played('ahri', '10/1/5', { result: 'loss' }), played('vi', '5/1/4')])];

    expect(read(games)).toEqual([['bestGame', 1, 'vi']]);
  });

  it('ne parle pas de « sans mourir » pour une défaite, ni pour qui n’a rien fait', () => {
    const games = [
      aGame(1, [played('ahri', '20/1/30')], 2400),
      aGame(2, [played('vi', '4/0/5', { result: 'loss' }), played('ornn', '0/0/0')]),
    ];

    expect(read(games)).toEqual([['bestGame', 1, 'ahri']]);
  });

  it('n’invente pas de record à zéro', () => {
    expect(read([aGame(1, [played('ornn', '0/3/0')], 0)])).toEqual([]);
  });
});
