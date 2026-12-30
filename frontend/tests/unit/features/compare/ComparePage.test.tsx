import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '#src/data/data-source.ts';
import type { LineupPlayer, WonTitle } from '#src/features/player/player.ts';
import { down, retryButton } from '#support/page-states.ts';
import {
  aMatch,
  aPermanentTeam,
  aPlayerPage,
  aProfile,
  aSearchablePlayer,
  openSite,
  type PlayerPageDraft,
  type SiteData,
} from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const RATED = aProfile().season;
if (RATED === null) throw new Error('Lanterne a une note cette saison.');

const NO_STORY = { titles: [], lineups: [] };
const LANTERNE: PlayerPageDraft = {
  story: NO_STORY,
  profile: aProfile(),
  matches: [
    aMatch({ kills: 6, deaths: 2, assists: 8 }),
    aMatch({ matchId: 'm-2', matchNumber: 2 }),
  ],
};
const VIGIE: PlayerPageDraft = {
  story: NO_STORY,
  profile: aProfile({ playerId: 'p-vigie', nickname: 'Vigie', season: { ...RATED, rating: 86 } }),
  matches: [aMatch({ result: 'loss', kills: 2, deaths: 2, assists: 2 })],
};
/** Il n'a joué que la saison 1, avec Les Phares ; il n'a plus d'équipe. */
const ABSENT: PlayerPageDraft = {
  story: NO_STORY,
  profile: aProfile({ playerId: 'p-absent', nickname: 'Goémon', teamTag: null, season: null }),
  seasons: [{ seasonId: 's-1', name: 'Saison 1', rating: { ...RATED, rating: 71 } }],
  teams: [aPermanentTeam({ tag: 'PHA', name: 'Les Phares' })],
  matches: [aMatch({ seasonId: 's-1' })],
};
const NEVER_RATED: PlayerPageDraft = {
  story: NO_STORY,
  profile: aProfile({ playerId: 'p-embrun', nickname: 'Embrun', teamTag: null, season: null }),
  matches: [],
};

const SITE: SiteData = {
  players: {
    'p-lanterne': LANTERNE,
    'p-vigie': VIGIE,
    'p-absent': ABSENT,
    'p-embrun': NEVER_RATED,
  },
  quickSearch: {
    players: [
      aSearchablePlayer({ playerId: 'p-vigie', nickname: 'Vigie' }),
      aSearchablePlayer({ playerId: 'p-lanterne', nickname: 'Lanterne' }),
      aSearchablePlayer({ playerId: 'p-absent', nickname: 'Goémon' }),
    ],
  },
};
const BOTH = '/compare?a=p-lanterne&b=p-vigie';

const aLine = (matchId: string, side: 'A' | 'B', playerId: string): LineupPlayer => ({
  matchId,
  side,
  playerId,
  nickname: playerId,
  role: 'JGL',
  result: side === 'A' ? 'win' : 'loss',
});
const aTitle = (editionId: string): WonTitle => ({
  editionId,
  name: 'Coupe',
  seasonId: 's-3',
  teamTag: 'PHA',
});

const picker = (n: 1 | 2) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: `Joueur ${n}` });
const address = () => screen.getByTestId('address').textContent;
const lines = () => within(screen.getByRole('list', { name: 'Chiffre par chiffre' }));
const lineOf = async (label: string) =>
  (await screen.findByText((text) => text.startsWith(`${label} :`))).textContent;

describe('la page « Comparer »', () => {
  it('dit qui est devant, sur combien de points, et d’où viennent les chiffres', async () => {
    openSite(BOTH, SITE);

    const story = await screen.findByText(/est devant sur/);

    // Lanterne : victoires, KDA, kills, assists et parties. Vigie : la note.
    expect(story.textContent).toBe('Lanterne est devant sur 5 points, Vigie sur 1.');
    expect(screen.getByText(/Les notes viennent de la dernière saison/)).toBeTruthy();
    expect(document.title).toContain('Lanterne – Vigie');
  });

  it('dit chaque chiffre des deux joueurs et qui est devant, sans la couleur', async () => {
    openSite(BOTH, SITE);

    expect(await lineOf('Note')).toBe('Note : Lanterne 80, Vigie 86. Vigie est devant.');
    expect(await lineOf('Impact')).toBe('Impact : Lanterne 93, Vigie 93. Égalité.');
    expect(await lineOf('Kills par partie')).toContain('Lanterne 4,5, Vigie 2,0');
    expect(lines().getAllByRole('listitem')).toHaveLength(10);
    // Un signe visible par ligne gagnée : cinq pour Lanterne, un pour Vigie.
    expect(document.querySelectorAll('.cp-sign')).toHaveLength(6);
  });

  it('compte leurs parties l’un contre l’autre et ensemble', async () => {
    const lineups = [
      aLine('m-1', 'A', 'p-lanterne'),
      aLine('m-1', 'B', 'p-vigie'),
      aLine('m-2', 'A', 'p-lanterne'),
      aLine('m-2', 'A', 'p-vigie'),
    ];
    openSite(BOTH, {
      ...SITE,
      players: { 'p-lanterne': { ...LANTERNE, story: { titles: [], lineups } }, 'p-vigie': VIGIE },
    });

    const against = await screen.findByRole('region', { name: 'L’un contre l’autre' });
    const together = screen.getByRole('region', { name: 'Ensemble' });

    expect(against.textContent).toContain('1 partie');
    expect(against.textContent).toContain('Victoires, Lanterne1');
    expect(against.textContent).toContain('Victoires, Vigie0');
    expect(together.textContent).toContain('1 partie dans la même équipe');
    expect(together.textContent).toContain('1 V – 0 D');
  });

  it('compte les titres gagnés que montre la page de chacun', async () => {
    const story = { titles: [aTitle('e-1'), aTitle('e-2')], lineups: [] };
    openSite(BOTH, {
      ...SITE,
      players: { 'p-lanterne': { ...LANTERNE, story }, 'p-vigie': VIGIE },
    });

    expect(await lineOf('Titres')).toBe('Titres : Lanterne 2, Vigie 0. Lanterne est devant.');
  });

  it('dit que deux joueurs ne se sont jamais croisés', async () => {
    openSite(BOTH, SITE);

    expect(await screen.findByText('Jamais face à face.')).toBeTruthy();
    expect(screen.getByText('Jamais dans la même équipe.')).toBeTruthy();
  });

  it('montre d’un absent la carte de sa dernière saison, avec son équipe d’alors', async () => {
    openSite('/compare?a=p-absent&b=p-lanterne', SITE);

    const card = await screen.findByRole('link', { name: 'Voir le profil de Goémon' });

    expect(card.getAttribute('href')).toBe('/player/p-absent');
    expect(card.textContent).toContain('Saison 1');
    expect(card.textContent).toContain('Les Phares');
    expect(await lineOf('Note')).toContain('Goémon 71, Lanterne 80');
  });

  it('compare un joueur jamais noté : ses chiffres manquent, ils ne valent pas zéro', async () => {
    openSite('/compare?a=p-embrun&b=p-lanterne', SITE);

    expect(await lineOf('Note')).toBe('Note : Embrun aucun chiffre, Lanterne 80.');
    expect(await lineOf('Parties')).toBe('Parties : Embrun 0, Lanterne 2. Lanterne est devant.');
    expect(screen.getByText('Pas encore noté')).toBeTruthy();
    // Absent de la liste des joueurs notés, il reste choisi.
    expect(picker(1).selectedOptions[0]?.textContent).toBe('Embrun');
  });
});

describe('choisir les deux joueurs', () => {
  it('invite à en choisir deux, puis un second, et l’adresse les garde', async () => {
    openSite('/compare', SITE);
    expect(await screen.findByText('Choisis deux joueurs à comparer.')).toBeTruthy();
    await waitFor(() => {
      expect([...picker(1).options].map((option) => option.textContent)).toEqual([
        'Choisir un joueur',
        'Goémon',
        'Lanterne',
        'Vigie',
      ]);
    });

    fireEvent.change(picker(1), { target: { value: 'p-lanterne' } });
    expect(await screen.findByText('Choisis qui comparer à Lanterne.')).toBeTruthy();
    expect(address()).toBe('/compare?a=p-lanterne');
    // Un joueur ne se compare pas à lui-même (ADR 0085).
    expect([...picker(2).options].find(({ value }) => value === 'p-lanterne')?.disabled).toBe(true);

    fireEvent.change(picker(2), { target: { value: 'p-vigie' } });
    expect(await screen.findByText(/est devant sur/)).toBeTruthy();
    expect(address()).toBe(BOTH);
  });

  it.each([
    ['le même joueur deux fois', '/compare?a=p-lanterne&b=p-lanterne'],
    ['un joueur et son ancien profil fusionné', '/compare?a=p-lanterne&b=p-double'],
  ])('refuse %s, et laisse choisir quelqu’un d’autre', async (_case, to) => {
    openSite(to, { ...SITE, merged: { 'p-double': 'p-lanterne' } });

    expect(await screen.findByText(/ne se compare pas à lui-même/)).toBeTruthy();
    expect(picker(1).value).toBe('p-lanterne');
    expect(picker(2).value).toBe('');
  });

  it('dit qu’un joueur inconnu ou archivé est introuvable, et garde l’autre', async () => {
    openSite('/compare?a=p-parti&b=p-vigie', SITE);

    expect(await screen.findByText('Joueur introuvable')).toBeTruthy();
    expect(screen.getByText(/Choisis quelqu’un d’autre/)).toBeTruthy();
    expect(picker(1).value).toBe('');
    expect(picker(2).value).toBe('p-vigie');
    expect(screen.getByRole('link', { name: 'Voir le profil de Vigie' })).toBeTruthy();
  });
});

describe('quand une lecture échoue', () => {
  /** La première lecture d'un joueur échoue ; les suivantes le rendent. */
  const failsOnce = () =>
    vi
      .fn<DataSource['loadPlayer']>((id) =>
        Promise.resolve(aPlayerPage(id === 'p-vigie' ? VIGIE : LANTERNE)),
      )
      .mockImplementationOnce(down);

  it('le dit, laisse les deux choix en place, et se relit', async () => {
    openSite(BOTH, { ...SITE, source: { loadPlayer: failsOnce() } });

    expect((await screen.findByRole('alert')).textContent).toContain('comparaison');
    expect(picker(1).value).toBe('p-lanterne');
    fireEvent.click(await retryButton());

    expect(await screen.findByText(/est devant sur/)).toBeTruthy();
  });

  it('quand les matchs d’un joueur manquent, le dit au lieu de compter zéro titre', async () => {
    const players = { 'p-lanterne': LANTERNE, 'p-vigie': { ...VIGIE, story: undefined } };
    openSite(BOTH, { ...SITE, players });

    expect((await screen.findByRole('alert')).textContent).toContain('comparaison');
    expect(screen.queryByText(/est devant sur/)).toBeNull();
  });

  it('quand les deux lectures échouent, n’affiche qu’une erreur, qui relance les deux', async () => {
    const loadQuickSearch = vi.fn().mockImplementation(down);
    openSite(BOTH, { ...SITE, source: { loadPlayer: failsOnce(), loadQuickSearch } });

    const retry = await retryButton();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    const readings = loadQuickSearch.mock.calls.length;
    fireEvent.click(retry);

    expect(await screen.findByText(/est devant sur/)).toBeTruthy();
    expect(loadQuickSearch.mock.calls.length).toBeGreaterThan(readings);
  });

  it('sans la liste des joueurs, garde la comparaison ouverte', async () => {
    openSite(BOTH, { ...SITE, quickSearch: 'fails' });

    expect(await screen.findByText(/est devant sur/)).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).toContain('liste des joueurs');
    expect(picker(1).selectedOptions[0]?.textContent).toBe('Lanterne');
  });
});

it('se lit en anglais', async () => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
  openSite(BOTH, SITE);

  const story = await screen.findByText(/is ahead on/);

  expect(story.textContent).toBe('Lanterne is ahead on 5 points, Vigie on 1.');
  expect(screen.getByText('Win rate: Lanterne 100%, Vigie 0%. Lanterne is ahead.')).toBeTruthy();
});
