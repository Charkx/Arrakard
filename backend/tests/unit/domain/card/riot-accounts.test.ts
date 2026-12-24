import { describe, expect, it } from 'vitest';
import { isRiotId, MAX_RIOT_ACCOUNTS, riotAccountsProblem } from '#domain/index.ts';

const account = (riotId: string, main = false) => ({ riotId, main });

describe('l’écriture d’un compte Riot', () => {
  it.each(['Hublot#MER', 'Vent du Large#EUW12', 'Zéphyr#0001', '바람개비#KR1', 'a-b.c_d#EUW'])(
    'accepte « %s »',
    (riotId) => {
      expect(isRiotId(riotId)).toBe(true);
    },
  );

  it.each([
    ['sans tag', 'Hublot'],
    ['un tag vide', 'Hublot#'],
    ['un tag trop court', 'Hublot#EU'],
    ['un tag trop long', 'Hublot#EUW123'],
    ['un nom trop court', 'Hu#EUW'],
    ['un nom trop long', 'Dix-sept-lettres-#EUW'],
    ['deux dièses', 'Hub#lot#EUW'],
    ['des espaces autour', ' Hublot#EUW'],
    ['un espace avant le tag', 'Hublot #EUW'],
    ['un retour à la ligne', 'Hub\nlot#EUW'],
    ['un caractère invisible', 'Hub\u202Elot#EUW'],
    ['une adresse', 'https://op.gg/x#EUW'],
  ])('refuse %s', (_case, riotId) => {
    expect(isRiotId(riotId)).toBe(false);
  });
});

describe('la liste des comptes Riot d’un joueur', () => {
  it('peut être vide, ou n’avoir aucun compte principal : rien n’est alors public', () => {
    expect(riotAccountsProblem([])).toBeNull();
    expect(riotAccountsProblem([account('Hublot#MER')])).toBeNull();
  });

  it('accepte un compte principal et d’autres comptes', () => {
    expect(riotAccountsProblem([account('Hublot#MER', true), account('Sabord#MER')])).toBeNull();
  });

  it.each([
    ['malformed', [account('Hublot')]],
    ['duplicate', [account('Hublot#MER', true), account('hublot#mer')]],
    ['severalMains', [account('Hublot#MER', true), account('Sabord#MER', true)]],
    [
      'tooMany',
      Array.from({ length: MAX_RIOT_ACCOUNTS + 1 }, (_, i) => account(`Hublot${String(i)}#MER`)),
    ],
  ] as const)('signale « %s »', (problem, accounts) => {
    expect(riotAccountsProblem(accounts)).toBe(problem);
  });
});
