import { describe, expect, it } from 'vitest';
import {
  announcedEditions,
  communityFigures,
  followedLeague,
  mostTitledMvp,
  seasonRecords,
  topThree,
  type HomeEdition,
} from '#src/features/home/home.ts';
import { aHeader, anEntry } from '#support/site-data.ts';

const TODAY = '2026-12-15';

/** L'agenda de ces éditions, par leurs noms. */
const agendaOf = (editions: readonly HomeEdition[]) => {
  const { nextEdition, agenda } = announcedEditions(editions, TODAY);
  return {
    next: nextEdition?.name ?? null,
    ongoing: agenda.ongoing.map((edition) => edition.name),
    following: agenda.following.map((edition) => edition.name),
  };
};

describe('l’agenda de l’accueil', () => {
  it('est vide sans édition', () => {
    expect(agendaOf([])).toEqual({ next: null, ongoing: [], following: [] });
  });

  it('met en avant l’édition à venir la plus proche, quel que soit son type', () => {
    const editions = [
      aHeader({ name: 'LAN', type: 'external_lan', date: '2027-02-13' }),
      aHeader({ name: 'Tournoi', type: 'tournament', date: '2026-12-20' }),
      aHeader({ name: 'In House', date: '2027-01-08' }),
    ];

    expect(agendaOf(editions)).toEqual({
      next: 'Tournoi',
      ongoing: [],
      following: ['In House', 'LAN'],
    });
  });

  it('range à part les éditions en cours, la plus récente d’abord, et oublie les terminées', () => {
    const editions = [
      aHeader({ name: 'Ligue', type: 'league_div2', date: '2026-10-03' }),
      aHeader({ name: 'Soirée de ce soir', date: TODAY, hasPublishedResults: true }),
      aHeader({ name: 'Soirée passée', date: '2026-11-21', hasPublishedResults: true }),
      aHeader({ name: 'Ligue close', type: 'league_div1', closedAt: '2026-12-01T20:00:00Z' }),
      aHeader({
        name: 'Ligue d’une saison close',
        type: 'league_div1',
        date: '2025-03-10',
        hasPublishedResults: true,
        seasonClosed: true,
      }),
    ];

    expect(agendaOf(editions)).toEqual({
      next: null,
      ongoing: ['Soirée de ce soir', 'Ligue'],
      following: [],
    });
  });

  it('range deux éditions en cours du même jour par leur nom, comme la page Événements', () => {
    const editions = ['Soirée #10', 'Soirée #9'].map((name) =>
      aHeader({ name, date: '2026-12-04' }),
    );

    expect(agendaOf(editions).ongoing).toEqual(['Soirée #9', 'Soirée #10']);
  });

  describe('le jour d’une édition', () => {
    const TONIGHT = aHeader({ name: 'Soirée #6', date: TODAY });
    const LAN = aHeader({ name: 'LAN', type: 'lan', date: '2027-02-13' });

    it.each(['inhouse', 'league_div1', 'tournament', 'lan', 'external_event'] as const)(
      'la garde en avant, sans la répéter dans l’agenda : %s',
      (type) => {
        expect(agendaOf([LAN, { ...TONIGHT, type }])).toEqual({
          next: 'Soirée #6',
          ongoing: [],
          following: ['LAN'],
        });
      },
    );

    it('la garde en avant quand rien d’autre n’est prévu', () => {
      expect(agendaOf([TONIGHT])).toEqual({ next: 'Soirée #6', ongoing: [], following: [] });
    });

    it('la passe dans l’agenda dès les premiers résultats publiés', () => {
      expect(agendaOf([{ ...TONIGHT, hasPublishedResults: true }, LAN])).toEqual({
        next: 'LAN',
        ongoing: ['Soirée #6'],
        following: [],
      });
    });

    it('n’en met qu’une en avant s’il y en a deux : l’autre est en cours', () => {
      const other = aHeader({ name: 'Soirée #7', date: TODAY });

      expect(agendaOf([other, TONIGHT, LAN])).toEqual({
        next: 'Soirée #6',
        ongoing: ['Soirée #7'],
        following: ['LAN'],
      });
      expect(agendaOf([other, { ...TONIGHT, hasPublishedResults: true }])).toEqual({
        next: 'Soirée #7',
        ongoing: ['Soirée #6'],
        following: [],
      });
    });
  });

  it('départage deux éditions à venir le même jour par leur nom, comme la page Événements', () => {
    const editions = ['Soirée #10', 'Soirée #9'].map((name) =>
      aHeader({ name, date: '2026-12-20' }),
    );

    expect(agendaOf(editions)).toMatchObject({ next: 'Soirée #9', following: ['Soirée #10'] });
  });

  it('s’arrête aux quatre éditions suivantes : le calendrier montre le reste', () => {
    const editions = [1, 2, 3, 4, 5, 6].map((n) =>
      aHeader({ name: `Soirée #${n}`, date: `2027-01-0${n}` }),
    );

    expect(agendaOf(editions).following).toEqual([
      'Soirée #2',
      'Soirée #3',
      'Soirée #4',
      'Soirée #5',
    ]);
  });
});

describe('le top 3 de la saison', () => {
  it('est celui du classement : les meilleures notes, avec le minimum de parties', () => {
    const players = [
      anEntry({ playerId: 'c', nickname: 'Cabestan', rating: 70 }),
      anEntry({ playerId: 'n', nickname: 'Novice', rating: 95, games: 4 }),
      anEntry({ playerId: 'e', nickname: 'Épave', rating: 94, archived: true }),
      anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90 }),
      anEntry({ playerId: 'd', nickname: 'Dérive', rating: 62 }),
      anEntry({ playerId: 'b', nickname: 'Boussole', rating: 80 }),
    ];

    expect(topThree(players).map((player) => player.nickname)).toEqual([
      'Amarre',
      'Boussole',
      'Cabestan',
    ]);
  });

  it('s’arrête aux joueurs classés, même s’ils sont moins de trois', () => {
    expect(topThree([])).toEqual([]);
    expect(topThree([anEntry()])).toHaveLength(1);
  });
});

describe('les records de la saison', () => {
  const LANTERNE = anEntry({
    playerId: 'p-1',
    nickname: 'Lanterne',
    rating: 80,
    previousRating: 82,
    kda: 5,
    winrate: 60,
    games: 5,
  });
  const HAUBAN = anEntry({
    playerId: 'p-2',
    nickname: 'Hauban',
    rating: 75,
    previousRating: 61,
    kda: 3,
    winrate: 60,
    games: 12,
  });
  const recordsOf = (...args: Parameters<typeof seasonRecords>) =>
    seasonRecords(...args).map(({ kind, nickname, value }) => [kind, nickname, value]);

  it('donne le meilleur de chaque mesure ; à égalité, le mieux classé', () => {
    const mvp = { playerId: 'p-2', nickname: 'Hauban', archived: false, titles: 2 };

    expect(recordsOf([HAUBAN, LANTERNE], mvp)).toEqual([
      ['kda', 'Lanterne', 5],
      ['eventMvps', 'Hauban', 2],
      ['winrate', 'Lanterne', 60],
      ['rise', 'Hauban', 14],
    ]);
  });

  it('écarte un joueur sous cinq parties, et un joueur archivé', () => {
    const players = [
      LANTERNE,
      anEntry({ ...HAUBAN, nickname: 'Quatre parties', kda: 20, games: 4 }),
      anEntry({ ...HAUBAN, playerId: 'p-3', nickname: 'Archivé', kda: 20, archived: true }),
    ];

    expect(recordsOf(players, null)[0]).toEqual(['kda', 'Lanterne', 5]);
  });

  it('nomme qui a le plus de titres de MVP, même hors du classement', () => {
    const mvp = { playerId: 'p-9', nickname: 'Vigie', archived: false, titles: 3 };

    expect(seasonRecords([], mvp)).toEqual([
      { kind: 'eventMvps', playerId: 'p-9', nickname: 'Vigie', value: 3 },
    ]);
  });

  it('tait un record que personne ne tient', () => {
    expect(recordsOf([LANTERNE], null).map(([kind]) => kind)).toEqual(['kda', 'winrate']);
    expect(recordsOf([], null)).toEqual([]);
  });
});

describe('qui a le plus de titres de MVP', () => {
  const placed = (playerId: string, rating: number, games = 5) =>
    anEntry({ playerId, nickname: playerId, rating, games });

  it('est celui dont le nom revient le plus', () => {
    expect(mostTitledMvp(['a', 'b', 'b'], [placed('a', 90), placed('b', 70)])).toEqual({
      playerId: 'b',
      titles: 2,
    });
  });

  it('est, à égalité, le mieux classé, archivé compris', () => {
    const players = [placed('a', 70), { ...placed('b', 90), archived: true }];

    expect(mostTitledMvp(['a', 'b'], players)?.playerId).toBe('b');
  });

  it('passe, à égalité, devant un joueur sous cinq parties ou sans note', () => {
    const players = [placed('a', 99, 4), placed('c', 70)];

    expect(mostTitledMvp(['a', 'b', 'c'], players)?.playerId).toBe('c');
  });

  it('reste le même entre deux joueurs sans rang, dans tous les ordres', () => {
    expect(mostTitledMvp(['b', 'a'], [])).toEqual(mostTitledMvp(['a', 'b'], []));
  });

  it('manque sans titre', () => {
    expect(mostTitledMvp([], [placed('a', 90)])).toBeNull();
  });
});

describe('la communauté en chiffres', () => {
  it('compte joueurs, éditions, matchs et paliers, du plus haut au plus bas', () => {
    const players = [
      anEntry({ playerId: 'p-1', tier: 'silver' }),
      anEntry({ playerId: 'p-2', tier: 'elite', games: 1 }),
      anEntry({ playerId: 'p-3', tier: 'silver' }),
      anEntry({ playerId: 'p-4', tier: 'gold', archived: true }),
    ];

    expect(communityFigures(players, [{ matchCount: 7 }, { matchCount: 5 }])).toEqual({
      players: 3,
      editions: 2,
      matches: 12,
      tiers: [
        { tier: 'elite', count: 1 },
        { tier: 'silver', count: 2 },
      ],
    });
  });
});

describe('la ligue que suit l’accueil', () => {
  it('est la plus récente des ligues en cours', () => {
    const editions = [
      aHeader({ name: 'D1', type: 'league_div1', date: '2026-10-01', hasPublishedResults: true }),
      aHeader({ name: 'D2', type: 'league_div2', date: '2026-11-01', hasPublishedResults: true }),
      aHeader({ name: 'Close', type: 'league_div2', date: '2026-12-01', closedAt: '2026-12-02' }),
      aHeader({ name: 'À venir', type: 'league_div1', date: '2027-01-10' }),
      aHeader({ name: 'Soirée', date: TODAY, hasPublishedResults: true }),
    ];

    expect(followedLeague(editions, TODAY)?.name).toBe('D2');
    expect(followedLeague(editions.slice(2), TODAY)).toBeNull();
  });
});
