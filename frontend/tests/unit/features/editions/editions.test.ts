import { describe, expect, it } from 'vitest';
import {
  editionGroups,
  winnerLabel,
  type EditionFilter,
  type ListedEdition,
} from '#src/features/editions/editions.ts';
import { aListedEdition } from '#support/site-data.ts';

const TODAY = '2026-12-15';

/** Les noms de chaque groupe affiché, dans l'ordre. */
const shown = (editions: readonly ListedEdition[], filter?: EditionFilter) =>
  editionGroups(editions, TODAY, filter).map(({ status, editions: rows }) => [
    status,
    rows.map((e) => e.name),
  ]);

describe('les groupes de la page Événements', () => {
  it('sont En cours, À venir, puis Terminées, selon le statut déduit', () => {
    const editions = [
      aListedEdition({ name: 'Soirée passée', date: '2026-11-21', hasPublishedResults: true }),
      aListedEdition({ name: 'Noël', date: '2026-12-20' }),
      aListedEdition({ name: 'Ligue', type: 'league_div1', hasPublishedResults: true }),
      aListedEdition({ name: 'Tournoi', type: 'tournament', hasPublishedFinal: true }),
    ];

    expect(shown(editions)).toEqual([
      ['ongoing', ['Ligue']],
      ['upcoming', ['Noël']],
      ['completed', ['Soirée passée', 'Tournoi']],
    ]);
  });

  it('disparaissent quand ils sont vides', () => {
    expect(shown([aListedEdition({ name: 'Noël', date: '2026-12-20' })])).toEqual([
      ['upcoming', ['Noël']],
    ]);
  });

  it('rangent les éditions à venir de la plus proche à la plus lointaine', () => {
    const editions = [
      aListedEdition({ name: 'Avril', date: '2027-04-03' }),
      aListedEdition({ name: 'Décembre', date: '2026-12-20' }),
      aListedEdition({ name: 'Février', date: '2027-02-13' }),
    ];

    expect(shown(editions)).toEqual([['upcoming', ['Décembre', 'Février', 'Avril']]]);
  });

  it('rangent les éditions en cours et terminées de la plus récente à la plus ancienne', () => {
    const league = { type: 'league_div1', hasPublishedResults: true } as const;
    const closedAt = '2026-12-01T10:00:00.000Z';
    const editions = [
      aListedEdition({ ...league, name: 'Octobre', date: '2026-10-03' }),
      aListedEdition({ ...league, name: 'Novembre', date: '2026-11-03' }),
      aListedEdition({ name: 'Avril', date: '2026-04-11', closedAt }),
      aListedEdition({ name: 'Juin', date: '2026-06-20', closedAt }),
    ];

    expect(shown(editions)).toEqual([
      ['ongoing', ['Novembre', 'Octobre']],
      ['completed', ['Juin', 'Avril']],
    ]);
  });

  it('départagent par le nom deux éditions du même jour, quel que soit leur ordre d’arrivée', () => {
    const div1 = aListedEdition({ name: 'Ligue D1', date: '2026-12-20' });
    const div2 = aListedEdition({ name: 'Ligue D2', date: '2026-12-20' });

    expect(shown([div2, div1])).toEqual([['upcoming', ['Ligue D1', 'Ligue D2']]]);
    expect(shown([div1, div2])).toEqual([['upcoming', ['Ligue D1', 'Ligue D2']]]);
  });
});

describe('les filtres de la page Événements', () => {
  const date = '2026-12-20';
  const ONE_OF_EACH = [
    aListedEdition({ name: '1', date, type: 'inhouse' }),
    aListedEdition({ name: '2', date, type: 'league_div1' }),
    aListedEdition({ name: '3', date, type: 'league_div2' }),
    aListedEdition({ name: '4', date, type: 'tournament' }),
    aListedEdition({ name: '5', date, type: 'lan' }),
    aListedEdition({ name: '6', date, type: 'external_lan' }),
    aListedEdition({ name: '7', date, type: 'external_event' }),
  ];

  it.each([
    ['inhouse', ['1']],
    ['league_div1', ['2']],
    ['league_div2', ['3']],
    ['tournament', ['4']],
    ['lan', ['5', '6']],
  ] as const)('« %s » ne garde que ses types', (filter, names) => {
    expect(shown(ONE_OF_EACH, filter)).toEqual([['upcoming', names]]);
  });

  it('sans filtre, tout paraît, même un événement externe', () => {
    expect(shown(ONE_OF_EACH)).toEqual([['upcoming', ['1', '2', '3', '4', '5', '6', '7']]]);
  });
});

describe('le nom du vainqueur à afficher', () => {
  it('est l’équipe qui gagne la dernière manche de la finale, quel que soit l’ordre des manches', () => {
    const finalGames = [
      { matchNumber: 10, winnerTeam: 'Targon', isFinal: true },
      { matchNumber: 8, winnerTeam: 'Noxus', isFinal: true },
      { matchNumber: 9, winnerTeam: 'Noxus', isFinal: true },
    ];

    expect(winnerLabel(aListedEdition({ finalGames }), 'Arrakis')).toBe('Targon');
  });

  it('manque sans finale publiée', () => {
    expect(winnerLabel(aListedEdition(), 'Arrakis')).toBeNull();
  });

  it('est Arrakis pour un événement externe déclaré gagné, et personne sinon', () => {
    const external = (arrakisWon: boolean | null) =>
      winnerLabel(aListedEdition({ type: 'external_lan', arrakisWon }), 'Arrakis');

    expect(external(true)).toBe('Arrakis');
    expect(external(false)).toBeNull();
    expect(external(null)).toBeNull();
  });
});
