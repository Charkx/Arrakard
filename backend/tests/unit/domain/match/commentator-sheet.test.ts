import { describe, expect, it } from 'vitest';
import {
  commentatorSheet,
  type SheetPerformance,
  type SheetStarter,
  type SheetTeam,
} from '#domain/index.ts';

type Card = NonNullable<SheetStarter['card']>;

const aCard = (overrides: Partial<Card> = {}): Card => ({
  role: 'MID',
  rating: 70,
  kda: 3,
  games: 10,
  ...overrides,
});

const aStarter = (
  nickname: string,
  card: Partial<Card> | null = {},
  overrides: Partial<SheetStarter> = {},
): SheetStarter => ({
  playerId: nickname.toLowerCase(),
  nickname,
  card: card && aCard(card),
  performances: [],
  eventMvps: 0,
  ...overrides,
});

const aPerformance = (overrides: Partial<SheetPerformance> = {}): SheetPerformance => ({
  editionId: 'ligue',
  editionDate: '2026-12-01',
  matchNumber: 1,
  champion: 'Ahri',
  result: 'win',
  kills: 1,
  deaths: 1,
  assists: 1,
  ...overrides,
});

const aTeam = (...starters: SheetStarter[]): SheetTeam => ({ starters, matches: [] });

const fullTeam = (prefix: string): SheetTeam =>
  aTeam(
    aStarter(`${prefix}Sup`, { role: 'SUP' }),
    aStarter(`${prefix}Mid`, { role: 'MID' }),
    aStarter(`${prefix}Top`, { role: 'TOP' }),
    aStarter(`${prefix}Adc`, { role: 'ADC' }),
    aStarter(`${prefix}Jgl`, { role: 'JGL' }),
  );

const NO_TEAM = aTeam();

/** Les pseudos de chaque duel, équipe A puis équipe B. */
const pairs = (a: SheetTeam, b: SheetTeam) =>
  commentatorSheet(a, b).duels.map(({ role, sides }) => [
    role,
    sides[0]?.nickname ?? null,
    sides[1]?.nickname ?? null,
  ]);

const unplacedOfA = (a: SheetTeam) =>
  commentatorSheet(a, NO_TEAM).unplaced[0].map(({ nickname }) => nickname);

describe('les duels d’une fiche de match', () => {
  it('opposent les titulaires de même rôle dominant, de TOP à SUP', () => {
    expect(pairs(fullTeam('A'), fullTeam('B'))).toEqual([
      ['TOP', 'ATop', 'BTop'],
      ['JGL', 'AJgl', 'BJgl'],
      ['MID', 'AMid', 'BMid'],
      ['ADC', 'AAdc', 'BAdc'],
      ['SUP', 'ASup', 'BSup'],
    ]);
  });

  it('laissent vide le poste d’un roster incomplet', () => {
    const incomplete = aTeam(aStarter('Seul', { role: 'JGL' }));

    expect(pairs(incomplete, fullTeam('B'))).toEqual([
      ['TOP', null, 'BTop'],
      ['JGL', 'Seul', 'BJgl'],
      ['MID', null, 'BMid'],
      ['ADC', null, 'BAdc'],
      ['SUP', null, 'BSup'],
    ]);
  });

  it('gardent leurs cinq postes même sans aucun titulaire', () => {
    const { duels, unplaced } = commentatorSheet(NO_TEAM, NO_TEAM);

    expect(duels.map(({ sides }) => sides)).toEqual(Array(5).fill([null, null]));
    expect(unplaced).toEqual([[], []]);
  });

  it('donnent d’un joueur sa carte, ses deux champions les plus joués et ses cinq derniers résultats', () => {
    const performances = [
      aPerformance({ matchNumber: 2, champion: 'Syndra', result: 'loss' }),
      aPerformance({ matchNumber: 1, champion: 'Azir', result: 'win' }),
      aPerformance({ matchNumber: 3, champion: 'Syndra', result: 'win' }),
      aPerformance({ matchNumber: 1, editionId: 'b', editionDate: '2026-12-08', result: 'loss' }),
      aPerformance({ matchNumber: 2, editionId: 'b', editionDate: '2026-12-08', result: 'loss' }),
      aPerformance({ matchNumber: 3, editionId: 'b', editionDate: '2026-12-08', result: 'win' }),
    ];
    const card = aCard({ rating: 76, kda: 3.82 });

    const { duels } = commentatorSheet(aTeam(aStarter('Corvo', card, { performances })), NO_TEAM);

    expect(duels[2]?.sides[0]).toEqual({
      playerId: 'corvo',
      nickname: 'Corvo',
      card,
      topChampions: ['Ahri', 'Syndra'],
      lastResults: ['loss', 'win', 'loss', 'loss', 'win'],
    });
  });

  it('montrent un joueur à une seule partie, avec un champion et un résultat', () => {
    const rookie = aStarter('Bleu', { games: 1 }, { performances: [aPerformance()] });

    const { duels } = commentatorSheet(aTeam(rookie), NO_TEAM);

    expect(duels[2]?.sides[0]).toMatchObject({ topChampions: ['Ahri'], lastResults: ['win'] });
  });
});

describe('un titulaire sans poste', () => {
  it('est nommé à part s’il n’a pas de note, car son rôle est inconnu', () => {
    const team = aTeam(aStarter('Mystère', null), aStarter('Corvo'));

    expect(pairs(team, NO_TEAM)[2]).toEqual(['MID', 'Corvo', null]);
    expect(unplacedOfA(team)).toEqual(['Mystère']);
  });

  it('est, de deux titulaires au même rôle, celui qui a joué le moins de parties', () => {
    const team = aTeam(
      aStarter('Occasionnel', { games: 4, rating: 90 }),
      aStarter('Habitué', { games: 12, rating: 65 }),
    );

    expect(pairs(team, NO_TEAM)[2]).toEqual(['MID', 'Habitué', null]);
    expect(unplacedOfA(team)).toEqual(['Occasionnel']);
  });

  it('est, à parties égales, le moins bien noté, puis le dernier par pseudo', () => {
    const team = aTeam(
      aStarter('Zoé', { rating: 75 }),
      aStarter('Bas', { rating: 60 }),
      aStarter('Élise', { rating: 75 }),
    );

    expect(pairs(team, NO_TEAM)[2]).toEqual(['MID', 'Élise', null]);
    expect(unplacedOfA(team)).toEqual(['Zoé', 'Bas']);
  });

  it('ne prend jamais un poste vide : son rôle n’est pas deviné', () => {
    const team = aTeam(aStarter('Un', { games: 12 }), aStarter('Deux', { games: 4 }));

    expect(pairs(team, NO_TEAM).filter(([, a]) => a !== null)).toEqual([['MID', 'Un', null]]);
  });
});

describe('le duel le plus serré', () => {
  it('est celui où les deux notes sont les plus proches', () => {
    const a = aTeam(aStarter('A1', { role: 'TOP', rating: 71 }), aStarter('A2', { rating: 76 }));
    const b = aTeam(aStarter('B1', { role: 'TOP', rating: 62 }), aStarter('B2', { rating: 77 }));

    expect(commentatorSheet(a, b).closestDuelRole).toBe('MID');
  });

  it('est le premier de TOP à SUP à écart égal', () => {
    expect(commentatorSheet(fullTeam('A'), fullTeam('B')).closestDuelRole).toBe('TOP');
  });

  it('manque si aucun duel n’est complet', () => {
    expect(commentatorSheet(fullTeam('A'), NO_TEAM).closestDuelRole).toBeNull();
  });
});

describe('les confrontations d’une fiche de match', () => {
  it('sont celles des deux équipes, dans l’ordre demandé', () => {
    const match = {
      matchId: 'm1',
      matchNumber: 1,
      matchday: 2,
      isFinal: false,
      editionId: 'ligue',
      editionName: 'Ligue',
      editionDate: '2026-12-01',
      editionType: 'league_div1' as const,
    };
    const loser = { ...NO_TEAM, matches: [{ ...match, won: false }] };
    const winner = { ...NO_TEAM, matches: [{ ...match, won: true }] };

    expect(commentatorSheet(loser, winner).headToHead).toMatchObject({
      neverMet: false,
      wins: [0, 1],
    });
    expect(commentatorSheet(loser, NO_TEAM).headToHead.neverMet).toBe(true);
  });
});

describe('les anecdotes d’une fiche de match', () => {
  const anecdotesOf = (a: SheetTeam, b: SheetTeam) => commentatorSheet(a, b).anecdotes;
  const kindsOf = (a: SheetTeam, b: SheetTeam) => anecdotesOf(a, b).map(({ kind }) => kind);

  it('manquent quand aucune règle ne s’applique', () => {
    const newcomers = aTeam(aStarter('Bleu', { games: 1 }), aStarter('Mystère', null));

    expect(anecdotesOf(NO_TEAM, NO_TEAM)).toEqual([]);
    expect(anecdotesOf(newcomers, NO_TEAM)).toEqual([]);
  });

  it('sont les deux premières règles qui s’appliquent, dans leur ordre', () => {
    const star = aStarter('Corvo', { previousRating: 61 }, { eventMvps: 2 });
    const rising = aStarter('Corvo', { previousRating: 61 });
    const steady = aStarter('Corvo');
    const rookie = aStarter('Corvo', { games: 1 });
    const opponent = aTeam(aStarter('Rhaz', { games: 1 }));

    expect(kindsOf(aTeam(star), opponent)).toEqual(['eventMvps', 'rise']);
    expect(kindsOf(aTeam(rising), opponent)).toEqual(['rise', 'closestDuel']);
    expect(kindsOf(aTeam(steady), opponent)).toEqual(['closestDuel', 'kda']);
    expect(kindsOf(aTeam(rookie), opponent)).toEqual(['closestDuel', 'averageRatings']);
  });

  it('se passent de duel et de moyennes si une seule équipe est complète', () => {
    expect(kindsOf(fullTeam('A'), NO_TEAM)).toEqual(['kda']);
  });

  it('citent le titulaire qui a le plus de titres de MVP de soirée', () => {
    const a = aTeam(aStarter('Corvo', {}, { eventMvps: 1 }));
    const b = aTeam(aStarter('Rhaz', null, { eventMvps: 3 }));

    expect(anecdotesOf(a, b)[0]).toEqual({
      kind: 'eventMvps',
      playerId: 'rhaz',
      nickname: 'Rhaz',
      titles: 3,
    });
  });

  it('citent la plus forte hausse à la dernière édition', () => {
    const a = aTeam(aStarter('Corvo', { rating: 76, previousRating: 74 }));
    const b = aTeam(aStarter('Tamsin', { role: 'SUP', rating: 70, previousRating: 61 }));

    expect(anecdotesOf(a, b)[0]).toEqual({
      kind: 'rise',
      playerId: 'tamsin',
      nickname: 'Tamsin',
      points: 9,
    });
  });

  it('ne disent en forme ni un joueur stable, ni un joueur qui baisse, ni un nouveau', () => {
    const team = aTeam(
      aStarter('Stable', { role: 'TOP', previousRating: 70 }),
      aStarter('Baisse', { role: 'JGL', previousRating: 75 }),
      aStarter('Nouveau', { role: 'MID' }),
    );

    expect(kindsOf(team, NO_TEAM)).toEqual(['kda']);
  });

  it('demandent cinq parties pour une hausse ou un KDA, comme le classement', () => {
    const tooFew = aStarter('Quatre', { games: 4, kda: 12, previousRating: 60 });
    const enough = aStarter('Cinq', { role: 'TOP', games: 5, kda: 2, previousRating: 69 });

    expect(anecdotesOf(aTeam(tooFew, enough), NO_TEAM)).toEqual([
      { kind: 'rise', playerId: 'cinq', nickname: 'Cinq', points: 1 },
      { kind: 'kda', playerId: 'cinq', nickname: 'Cinq', kda: 2 },
    ]);
  });

  it('citent les deux joueurs du duel le plus serré et leur note', () => {
    const a = aTeam(aStarter('Corvo', { rating: 76 }));
    const b = aTeam(aStarter('Rhaz', { rating: 77 }));

    expect(anecdotesOf(a, b)[0]).toEqual({
      kind: 'closestDuel',
      role: 'MID',
      sides: [
        { playerId: 'corvo', nickname: 'Corvo', rating: 76 },
        { playerId: 'rhaz', nickname: 'Rhaz', rating: 77 },
      ],
    });
  });

  it('comparent les notes moyennes des titulaires notés', () => {
    const a = aTeam(
      aStarter('A1', { role: 'TOP', rating: 72, games: 1 }),
      aStarter('A2', { role: 'JGL', rating: 69, games: 1 }),
      aStarter('A3', null),
    );
    const b = aTeam(aStarter('B1', { role: 'SUP', rating: 70, games: 1 }));

    expect(anecdotesOf(a, b)).toEqual([{ kind: 'averageRatings', ratings: [71, 70] }]);
  });

  it('comptent aussi un titulaire sans poste', () => {
    const team = aTeam(aStarter('Un', { games: 12, kda: 2 }), aStarter('Deux', { kda: 5 }));

    expect(anecdotesOf(team, NO_TEAM)).toMatchObject([{ kind: 'kda', nickname: 'Deux' }]);
  });

  it('départagent deux joueurs à égalité par leur note, puis par pseudo', () => {
    const low = aStarter('Alba', { role: 'TOP', rating: 65 });
    const zed = aStarter('Zed', { role: 'JGL', rating: 75 });
    const elan = aStarter('Élan', { role: 'MID', rating: 75 });

    expect(anecdotesOf(aTeam(low, zed), NO_TEAM)).toMatchObject([{ nickname: 'Zed' }]);
    expect(anecdotesOf(aTeam(low, zed), aTeam(elan))).toMatchObject([{ nickname: 'Élan' }, {}]);
  });
});
