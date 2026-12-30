import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { SheetPerformance, SheetStarter, TeamMatchFact } from '@arrakis/backend/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommentatorSheetData } from '#src/features/commentator-sheet/commentator-sheet.ts';
import { withClipboard } from '#support/clipboard.ts';
import { down, pageTitle, retryButton } from '#support/page-states.ts';
import { aCommentatorSheet, aStarter, openSite } from '#support/render.tsx';

const speak = (language: string) => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
};

beforeEach(() => {
  speak('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ADDRESS = '/event/e-1/sheet/t-1/t-2';

/** Ouvre la fiche, et attend qu'elle soit lue. */
async function openSheet(sheet: CommentatorSheetData = aCommentatorSheet()) {
  openSite(ADDRESS, { sheets: { 'e-1/t-1/t-2': sheet } });
  await screen.findByRole('heading', { level: 1, name: /VS/ });
}

/** La fiche de ces titulaires, équipe A puis équipe B. */
const openWith = (
  a: readonly SheetStarter[],
  b: readonly SheetStarter[] = [],
  overrides: Partial<Pick<CommentatorSheetData, 'cardsUnread'>> = {},
) => openSheet(aCommentatorSheet({ teams: [{ starters: a }, { starters: b }], ...overrides }));

const aPerformance = (overrides: Partial<SheetPerformance> = {}): SheetPerformance => ({
  champion: 'Ahri',
  editionId: 'e-0',
  editionDate: '2026-11-01',
  matchNumber: 1,
  result: 'win',
  kills: 1,
  deaths: 1,
  assists: 1,
  ...overrides,
});

const region = (name: string) => within(screen.getByRole('region', { name }));
const duels = () => region('Les duels').getAllByRole('listitem');
/** Le duel de ce rang, de TOP à SUP. */
const duelAt = (index: number) => within(duels()[index] ?? document.body);
const sentences = (name = 'À dire à l’antenne') =>
  [...screen.getByRole('region', { name }).querySelectorAll('ol.cs-talk > li')].map(
    (item) => item.textContent,
  );

describe('la fiche de match', () => {
  it('nomme les deux équipes et l’édition, et y ramène', async () => {
    await openSheet();

    expect(screen.getByRole('heading', { level: 1, name: 'Les Phares VS Marées' })).toBeDefined();
    expect(screen.getByText('Fiche de match · Ligue D2 #4')).toBeDefined();
    // Le titre de l'onglet change juste après l'affichage.
    await waitFor(() => {
      expect(document.title).toBe('Les Phares – Marées, fiche de match · Arrakard');
    });
    const trail = within(screen.getByRole('navigation', { name: 'Fil d’Ariane' }));
    expect(
      trail.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Événements', '/events'],
      ['Ligue D2 #4', '/event/e-1'],
    ]);
  });

  it('mène à la page de chaque équipe', async () => {
    await openSheet();

    const title = within(screen.getByRole('heading', { level: 1 }));
    expect(title.getByRole('link', { name: 'Marées' }).getAttribute('href')).toBe('/team/t-2');
    fireEvent.click(title.getByRole('link', { name: 'Les Phares' }));

    expect(screen.getByTestId('address').textContent).toBe('/team/t-1');
  });

  it('dit la journée du match à venir', async () => {
    await openSheet(aCommentatorSheet({ matchday: 3 }));

    expect(screen.getByText('Fiche de match · J3 · Ligue D2 #4')).toBeDefined();
  });

  it('signale une équipe archivée', async () => {
    const sheet = aCommentatorSheet();
    const [a, b] = sheet.teams;
    await openSheet({ ...sheet, teams: [a, { ...b, team: { ...b.team, archived: true } }] });

    expect(screen.getAllByText('Équipe archivée')).toHaveLength(1);
  });

  it('dit que la fiche n’existe pas quand l’adresse ne mène à rien', async () => {
    openSite('/event/e-1/sheet/t-1/inconnue');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fiche de match introuvable' }),
    ).toBeDefined();
  });

  it('propose de réessayer quand la lecture échoue', async () => {
    openSite(ADDRESS, { source: { loadCommentatorSheet: down } });

    expect(await retryButton()).toBeDefined();
    expect(pageTitle()).toBe('Fiche de match');
  });
});

describe('les duels', () => {
  it('opposent les titulaires de TOP à SUP, avec leur note, leur KDA et leurs champions', async () => {
    const performances = [
      aPerformance({ champion: 'KSante', result: 'win' }),
      aPerformance({ champion: 'KSante', matchNumber: 2, result: 'loss' }),
      aPerformance({ champion: 'Renekton', matchNumber: 3, result: 'win' }),
    ];
    await openWith(
      [aStarter('Aurel', { role: 'TOP', rating: 71, kda: 3.32 }, { performances })],
      [aStarter('Pip', { role: 'TOP', rating: 62, kda: 2.2 })],
    );

    expect(duels()).toHaveLength(5);
    const [aurel, pip] = duelAt(0).getAllByRole('link');
    expect(aurel?.getAttribute('href')).toBe('/player/p-Aurel');
    expect(aurel?.textContent).toContain('Aurel 71');
    expect(aurel?.textContent).toContain("KDA 3,32 · K'Sante, Renekton");
    expect(aurel?.textContent).toContain('Derniers résultats\u00a0: victoire, défaite, victoire');
    expect(pip?.textContent).toBe('Pip 62KDA 2,20');
  });

  it('comptent ensemble les graphies d’un même champion', async () => {
    const typed = ['Ahri', 'Ahri', 'Ahri', 'Lux', 'Lux', 'Lux', 'KSante', 'KSante'];
    const performances = [...typed, "K'Sante", "K'Sante"].map((champion, i) =>
      aPerformance({ champion, matchNumber: i + 1 }),
    );
    await openWith([aStarter('Aurel', { role: 'TOP' }, { performances })]);

    expect(duelAt(0).getByRole('link').textContent).toContain("K'Sante, Ahri");
  });

  it('surlignent le plus serré, et le disent', async () => {
    await openWith(
      [aStarter('Corvo', { role: 'MID', rating: 76 }), aStarter('Aurel', { role: 'TOP' })],
      [aStarter('Rhaz', { role: 'MID', rating: 77 }), aStarter('Pip', { role: 'TOP', rating: 62 })],
    );

    expect(
      duels()
        .filter((duel) => duel.textContent.includes('duel le plus serré'))
        .map((duel) => within(duel).getAllByRole('link')[0]?.getAttribute('href')),
    ).toEqual(['/player/p-Corvo']);
  });

  it('montrent un poste vide comme vide', async () => {
    await openWith([aStarter('Aurel', { role: 'TOP' })]);

    expect(duelAt(0).getAllByText('Poste vide')).toHaveLength(1);
    expect(duelAt(1).getAllByText('Poste vide')).toHaveLength(2);
  });

  it('nomment à part, avec leur équipe, les titulaires sans poste', async () => {
    await openWith(
      [aStarter('Aurel', { role: 'TOP' }), aStarter('Neuf', null)],
      [
        aStarter('Pip', { role: 'TOP', rating: 80 }),
        aStarter('Second', { role: 'TOP', rating: 64 }),
      ],
    );

    const unplaced = region('Sans poste');
    expect(unplaced.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Les Phares\u00a0: Neuf',
      'Marées\u00a0: Second 64',
    ]);
    expect(unplaced.getByRole('link', { name: 'Neuf' }).getAttribute('href')).toBe(
      '/player/p-Neuf',
    );
  });

  it('ne parlent pas de joueurs sans poste quand chacun a le sien', async () => {
    await openWith([aStarter('Aurel', { role: 'TOP' })]);

    expect(screen.queryByRole('region', { name: 'Sans poste' })).toBeNull();
  });

  it('disent que les notes manquent, au lieu de montrer des postes vides', async () => {
    await openWith([aStarter('Aurel', null)], [aStarter('Pip', null)], { cardsUnread: true });

    expect(
      region('Les duels').getByText('Les notes n’ont pas pu être chargées. Recharge la page.'),
    ).toBeDefined();
    expect(screen.queryByText('Poste vide')).toBeNull();
    expect(
      region('Titulaires')
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Aurel', 'Pip']);
    expect(region('À dire à l’antenne').getByText(/sans les notes/i)).toBeDefined();
  });
});

describe('à dire à l’antenne', () => {
  // Chaque joueur n'a que ce qui déclenche l'anecdote voulue ; la première dite est vérifiée.
  const mvp = (titles: number) => [aStarter('Corvo', null, { eventMvps: titles })];
  type Starters = readonly SheetStarter[];
  const FACTS = {
    oneTitle: [mvp(1), []],
    titles: [mvp(3), []],
    rise: [[aStarter('Tamsin', { rating: 70, previousRating: 61 })], []],
    closestDuel: [
      [aStarter('Corvo', { role: 'SUP', rating: 76, games: 1 })],
      [aStarter('Rhaz', { role: 'SUP', rating: 77, games: 1 })],
    ],
    kda: [[aStarter('Corvo', { kda: 3.824 })], []],
    averages: [
      [aStarter('Corvo', { role: 'TOP', rating: 71, games: 1 })],
      [aStarter('Rhaz', { role: 'SUP', rating: 70, games: 1 })],
    ],
  } satisfies Record<string, readonly [Starters, Starters]>;

  it.each([
    ['fr-FR', 'oneTitle', 'Corvo compte déjà 1 titre de MVP de soirée cette saison.'],
    ['fr-FR', 'titles', 'Corvo compte déjà 3 titres de MVP de soirée cette saison.'],
    ['fr-FR', 'rise', 'Tamsin arrive en forme\u00a0: +9 à la dernière édition.'],
    ['fr-FR', 'closestDuel', 'Duel le plus serré en Support\u00a0: Corvo (76) face à Rhaz (77).'],
    ['fr-FR', 'kda', 'Meilleur KDA sur le terrain\u00a0: Corvo, 3,82.'],
    ['fr-FR', 'averages', 'Moyenne des notes\u00a0: Les Phares 71 contre Marées 70.'],
    ['en-GB', 'oneTitle', 'Corvo already has 1 event MVP title this season.'],
    ['en-GB', 'titles', 'Corvo already has 3 event MVP titles this season.'],
    ['en-GB', 'rise', 'Tamsin comes in hot: +9 since the last edition.'],
    ['en-GB', 'closestDuel', 'Tightest duel at Support: Corvo (76) vs Rhaz (77).'],
    ['en-GB', 'kda', 'Best KDA on the Rift: Corvo, 3.82.'],
    ['en-GB', 'averages', 'Average ratings: Les Phares 71 vs Marées 70.'],
  ] as const)('en %s, « %s » se dit en une phrase', async (language, facts, sentence) => {
    speak(language);
    const [a, b] = FACTS[facts];
    await openWith(a, b);

    const name = language === 'fr-FR' ? 'À dire à l’antenne' : 'Talking points';
    expect(sentences(name)[0]).toBe(sentence);
  });

  it('met en avant les noms, sans signe parasite', async () => {
    await openWith(...FACTS.closestDuel);

    const [first] = region('À dire à l’antenne').getAllByRole('listitem');
    expect([...(first?.querySelectorAll('strong') ?? [])].map((bold) => bold.textContent)).toEqual([
      'Corvo (76)',
      'Rhaz (77)',
    ]);
  });

  it('dit qu’il n’y a pas encore de chiffre à citer, et n’offre rien à copier', async () => {
    await openWith([aStarter('Neuf', null)]);

    expect(region('À dire à l’antenne').getByText('Pas encore de chiffre à citer.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Copier' })).toBeNull();
  });

  describe('copier', () => {
    const copy = async () => {
      await openWith(
        [aStarter('Corvo', { rating: 76, kda: 3.82 })],
        [aStarter('Rhaz', { rating: 77, kda: 3 })],
      );
      fireEvent.click(screen.getByRole('button', { name: 'Copier' }));
      await act(() => Promise.resolve());
    };

    it('copie les phrases, une par ligne, et le dit', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      withClipboard({ writeText });

      await copy();

      expect(writeText).toHaveBeenCalledWith(
        'Duel le plus serré en Mid\u00a0: Corvo (76) face à Rhaz (77).\n' +
          'Meilleur KDA sur le terrain\u00a0: Corvo, 3,82.',
      );
      const news = await screen.findByText('Phrases copiées.');
      expect(news.closest('[aria-live="polite"]')).not.toBeNull();
    });

    it.each([
      ['refuse', { writeText: () => Promise.reject(new Error('Refusé')) }],
      ['n’a pas de presse-papiers', undefined],
    ])('sélectionne les phrases si le navigateur %s', async (_case, clipboard) => {
      withClipboard(clipboard);

      await copy();

      expect(await screen.findByText(/^La copie n’a pas marché/)).toBeDefined();
      const selected = getSelection()?.toString();
      expect(selected).toContain('Duel le plus serré en Mid');
      expect(selected).toContain('Meilleur KDA');
    });
  });
});

describe('les confrontations', () => {
  const aFact = (overrides: Partial<TeamMatchFact> = {}): TeamMatchFact => ({
    matchId: 'm-1',
    matchNumber: 1,
    matchday: 2,
    isFinal: false,
    editionId: 'e-0',
    editionName: 'Ligue D2 #3',
    editionDate: '2026-05-01',
    editionType: 'league_div2',
    won: true,
    ...overrides,
  });
  /** Des matchs joués entre les deux équipes : ce que gagne l'une, l'autre le perd. */
  const openWithMatches = (...matches: readonly TeamMatchFact[]) =>
    openSheet(
      aCommentatorSheet({
        teams: [{ matches }, { matches: matches.map((m) => ({ ...m, won: !m.won })) }],
      }),
    );

  it('disent que les équipes ne se sont jamais affrontées', async () => {
    await openSheet();

    expect(region('Confrontations').getByText('Elles ne se sont jamais affrontées.')).toBeDefined();
  });

  it('comptent les séries de chacune, puis les montrent de la plus récente à la plus ancienne', async () => {
    const final = { isFinal: true, matchday: null, editionId: 'e-1', editionName: 'Coupe' };
    await openWithMatches(
      aFact(),
      aFact({ ...final, matchId: 'f-1', matchNumber: 1, editionDate: '2026-06-01', won: false }),
      aFact({ ...final, matchId: 'f-2', matchNumber: 2, editionDate: '2026-06-01', won: false }),
    );

    const list = region('Confrontations');
    expect(list.getByText(/^Séries gagnées/).textContent).toBe(
      'Séries gagnées\u00a0: Les Phares 1, Marées 1.',
    );
    const rows = list.getAllByRole('listitem');
    expect(rows.map((row) => row.querySelector('.ak-score')?.textContent)).toEqual(['0–2', '1–0']);
    expect(rows.map((row) => row.querySelector('.ak-matchup-note')?.textContent)).toEqual([
      'Coupe · Grande finale',
      'Ligue D2 #3 · Journée 2',
    ]);
  });

  it('disent d’une série inachevée qu’elle l’est, sans la compter', async () => {
    const series = { id: 's-1', round: null, matchday: 2, bestOf: 3 } as const;
    await openWithMatches(aFact({ series }));

    const list = region('Confrontations');
    expect(list.getByText(/^Séries gagnées/).textContent).toBe(
      'Séries gagnées\u00a0: Les Phares 0, Marées 0.',
    );
    const row = list.getByRole('listitem');
    expect(row.querySelector('.win')).toBeNull();
    expect(row.querySelector('.ak-matchup-note')?.textContent).toBe(
      'Ligue D2 #3 · Journée 2 · Inachevée',
    );
  });

  it('mènent à la page des deux équipes', async () => {
    await openWithMatches(aFact());

    const links = region('Confrontations').getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Les Phares', '/team/t-1'],
      ['Marées', '/team/t-2'],
    ]);
  });

  it.each([
    ['Series won: Les Phares 1, Marées 0.', [aFact()]],
    ['They have never met.', []],
  ])('se disent aussi en anglais : « %s »', async (sentence, matches) => {
    speak('en-GB');
    await openWithMatches(...matches);

    const [note] = screen
      .getByRole('region', { name: 'Head to head' })
      .getElementsByClassName('cs-note');
    expect(note?.textContent).toBe(sentence);
  });

  it('disent qu’elles ne se lisent pas, au lieu de les croire absentes', async () => {
    await openSheet(aCommentatorSheet({ matchesUnread: true }));

    expect(
      region('Confrontations').getByText('Les confrontations n’ont pas pu être chargées.'),
    ).toBeDefined();
    expect(screen.queryByText('Elles ne se sont jamais affrontées.')).toBeNull();
  });
});
