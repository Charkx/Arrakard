import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explainRating } from '@arrakis/backend/domain';
import type { PlayerPageData, SeasonRatingView } from '#src/features/player/player.ts';
import { withClipboard } from '#support/clipboard.ts';
import { announced, forever, retryButton } from '#support/page-states.ts';
import {
  aMatch,
  anEntry,
  anUpcomingInhouse,
  aPatchNote,
  aProfile,
  goBack,
  openSite,
} from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

/** La note de saison de la fiche de test. */
function aSeason(): SeasonRatingView {
  const { season } = aProfile();
  if (!season) throw new Error('La fiche de test a une saison.');
  return season;
}

/** La fiche de test, avec une note de saison modifiée. */
const aSeasonProfile = (overrides: Partial<SeasonRatingView>) =>
  aProfile({ season: { ...aSeason(), ...overrides } });

/** L'explication de la fiche de test, pour un calcul qui donne cette valeur avant le plancher. */
function calculatedAt(ratingBeforeFloor: number) {
  const { breakdown } = aSeason();
  if (!breakdown.steps) throw new Error('La fiche de test a des étapes de calcul.');
  return { ...breakdown, steps: { ...breakdown.steps, ratingBeforeFloor } };
}

const lanterne = { profile: aProfile(), matches: [aMatch()] };

describe('le profil d’un joueur', () => {
  it('s’ouvre depuis le classement, à l’adresse de la v1', async () => {
    openSite('/leaderboard', {
      leaderboard: {
        seasonName: 'Saison 3',
        entries: [anEntry({ playerId: 'p-lanterne' })],
        teamColors: [],
      },
      players: { 'p-lanterne': lanterne },
    });

    fireEvent.click(await screen.findByRole('link', { name: 'Lanterne' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
  });

  it('montre sur la carte la note, les sous-notes, le palier, le rôle, l’équipe et les champions', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const card = (await screen.findByRole('img', { name: 'Ornn' })).closest('.pch-frame');
    expect(card?.getAttribute('data-rank')).toBe('or');
    expect(card?.querySelector('.pch-ovr')?.textContent).toBe('80');
    expect([...(card?.querySelectorAll('.pch-stat .v') ?? [])].map((v) => v.textContent)).toEqual([
      '93',
      '68',
      '80',
    ]);
    expect(card?.querySelector('.pch-team-name')?.textContent).toBe('Les Phares');
    expect(card?.querySelector('.pch-season')?.textContent).toBe('Saison 3');
    // La seule grande carte du site : elle seule a ses effets.
    expect(card?.classList).not.toContain('pch-static');
    expect(card?.querySelector('.pch-role')?.textContent).toContain('JGL');
    expect(
      [...(card?.querySelectorAll('.pch-champ-img') ?? [])].map((c) => c.getAttribute('alt')),
    ).toEqual(['Ornn', 'Gnar', 'Garen']);
  });

  it('montre les statistiques de la saison et l’évolution de la note', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByText('4 V · 1 D');
    const figures = [...document.querySelectorAll('.ak-key-figure')].map((f) =>
      f.textContent.replace(/\s/g, ' '),
    );
    expect(figures).toEqual([
      'Note80+3 depuis la dernière édition',
      'Winrate80 %4 V · 1 D',
      'KDA7,88',
      'Parties52 éditions',
    ]);
  });

  it.each([
    ['n’a pas bougé', 80],
    ['est la première de la saison', null],
  ])('ne parle pas d’évolution quand la note %s', async (_case, previousRating) => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aSeasonProfile({ previousRating }), matches: [] } },
    });

    await screen.findByText('4 V · 1 D');
    expect(screen.queryByText(/depuis la dernière édition/)).toBeNull();
  });

  it('montre le palier, l’écu et le nom de l’équipe, et le rôle dominant', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(document.querySelector('.pp-identity')?.textContent).toBe('OrPHALes Phares· Jungle');
  });

  it.each([
    ['sans équipe', null, null, 'Or· Jungle'],
    ['dont l’équipe n’a pas de nom', 'PHA', null, 'OrPHA· Jungle'],
  ])('ne laisse pas de trou pour un joueur %s', async (_case, teamTag, teamName, expected) => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aProfile({ teamTag, teamName }), matches: [] } },
    });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(document.querySelector('.pp-identity')?.textContent).toBe(expected);
  });

  it('dit combien de points séparent la note du palier suivant', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByText('10 points');
    expect(document.querySelector('.pp-next')?.textContent).toBe(
      'Encore 10 points pour passer Élite',
    );
  });

  it('écrit « 1 point » au singulier', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({ rating: 89, breakdown: calculatedAt(89) }),
          matches: [],
        },
      },
    });

    expect(await screen.findByText('1 point')).toBeDefined();
  });

  it('sous le plancher, compte depuis la note calculée et dit pourquoi la note ne bouge pas', async () => {
    // Une explication enregistrée avant ce calcul garde l'ancien écart, compté depuis 60.
    const stored = { ...calculatedAt(52), nextTier: { tier: 'silver', pointsMissing: 10 } };
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({ rating: 60, tier: 'bronze', breakdown: stored }),
          matches: [],
        },
      },
    });

    await screen.findByText('18 points');
    const [distance, floor] = document.querySelectorAll('.pp-next p');
    expect(distance?.textContent).toBe('Encore 18 points pour passer Argent');
    expect(floor?.textContent).toBe(
      'Le calcul donne 52, mais la note affichée ne descend pas sous 60. Elle montera dès que le calcul dépassera 60.',
    );
    expect(document.querySelector<HTMLElement>('.pp-next .pp-bar > span')?.style.width).toBe('0%');
  });

  it('au-dessus du plancher, la barre suit la note et rien ne parle du plancher', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({ rating: 65, tier: 'bronze', breakdown: calculatedAt(65) }),
          matches: [],
        },
      },
    });

    await screen.findByText('5 points');
    expect(document.querySelectorAll('.pp-next p')).toHaveLength(1);
    expect(document.querySelector<HTMLElement>('.pp-next .pp-bar > span')?.style.width).toBe('50%');
  });

  it('n’annonce aucun palier suivant à un joueur Élite', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({
            rating: 93,
            tier: 'elite',
            breakdown: calculatedAt(93),
          }),
          matches: [],
        },
      },
    });

    await screen.findByText('4 V · 1 D');
    expect(screen.queryByText(/Encore/)).toBeNull();
  });

  it('mène à la galerie des joueurs par le fil d’Ariane', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    const trail = screen.getByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(trail).getByRole('link', { name: 'Joueurs' }).getAttribute('href')).toBe(
      '/players',
    );
    expect(within(trail).getByText('Lanterne').getAttribute('aria-current')).toBe('page');
  });

  it('dit qu’un joueur n’a pas encore joué cette saison, sans erreur', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    expect(await screen.findByText(/Pas encore de partie cette saison/)).toBeDefined();
    expect(document.querySelector('.pch-frame')).toBeNull();
    expect(document.querySelector('.pp-identity')?.textContent).toBe('PHALes Phares');
    expect(
      await screen.findByText(
        'Pas encore classé : il faut 5 parties dans la saison pour apparaître au classement.',
      ),
    ).toBeDefined();
  });

  it('entre deux saisons, dit qu’aucune saison n’est en cours', async () => {
    openSite('/player/p-vigie', {
      leaderboard: { seasonName: null, entries: [], teamColors: [] },
      players: {
        'p-vigie': { profile: aProfile({ seasonName: null, season: null }), matches: [aMatch()] },
      },
    });

    expect(await screen.findByText('Aucune saison en cours')).toBeDefined();
    expect(screen.queryByText(/Pas encore/)).toBeNull();
  });

  it('montre les trois premières lettres d’un champion dont l’image ne charge pas', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    fireEvent.error(await screen.findByRole('img', { name: 'Gnar' }));

    expect(screen.getByText('GNA')).toBeDefined();
  });

  it('mène l’ancien lien d’un joueur fusionné vers le joueur qui le remplace', async () => {
    openSite('/player/p-ancien', {
      players: { 'p-lanterne': lanterne },
      merged: { 'p-ancien': 'p-lanterne' },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne');
  });

  it('garde l’onglet demandé en menant au joueur qui le remplace', async () => {
    openSite('/player/p-ancien?tab=matches', {
      players: { 'p-lanterne': lanterne },
      merged: { 'p-ancien': 'p-lanterne' },
    });

    expect(await screen.findByRole('tab', { name: 'Matchs', selected: true })).toBeDefined();
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne?tab=matches');
  });

  it('le bouton Retour revient à la page d’avant, pas sur l’ancien lien', async () => {
    openSite('/event/e-1', {
      players: { 'p-lanterne': lanterne },
      merged: { 'p-ancien': 'p-lanterne' },
      editions: {
        'e-1': {
          ...anUpcomingInhouse({ type: 'external_lan', date: '2026-01-10' }),
          participants: [{ playerId: 'p-ancien', nickname: 'Vieux pseudo' }],
        },
      },
    });
    fireEvent.click(await screen.findByRole('link', { name: 'Vieux pseudo' }));
    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    goBack();

    expect(screen.getByTestId('address').textContent).toBe('/event/e-1');
  });

  it.each([
    ['vers lui-même', { 'p-a': 'p-a' }],
    ['en rond', { 'p-a': 'p-b', 'p-b': 'p-a' }],
  ])('un renvoi %s donne « introuvable », sans boucle', async (_case, merged) => {
    openSite('/player/p-a', { merged });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('un renvoi vers un joueur archivé donne « introuvable »', async () => {
    openSite('/player/p-ancien', { merged: { 'p-ancien': 'p-archive' } });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('dit qu’un lien ne mène à aucun joueur', async () => {
    openSite('/player/inconnu', { players: {} });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('dit quand le profil n’a pas pu être chargé', async () => {
    openSite('/player/p-lanterne', { players: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être chargé');
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    expect(await screen.findByRole('tab', { name: 'Statistics' })).toBeDefined();
    expect(screen.getByText('4 W · 1 L')).toBeDefined();
  });
});

describe('partager une fiche', () => {
  const LINK = `${window.location.origin}/player/p-lanterne`;
  const share = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Partager' }));
    await act(() => Promise.resolve());
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('copie l’adresse de la fiche, sans l’onglet ouvert, et le dit', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    withClipboard({ writeText });
    openSite('/player/p-lanterne?tab=matches', { players: { 'p-lanterne': lanterne } });

    await share();

    expect(writeText).toHaveBeenCalledWith(LINK);
    const news = await screen.findByText('Lien copié.');
    expect(news.closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('montre l’adresse, sélectionnée, si la copie échoue', async () => {
    withClipboard(undefined);
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await share();

    const field = await screen.findByRole<HTMLInputElement>('textbox', {
      name: /^La copie n’a pas marché. Copie ce lien/,
    });
    expect(field.value).toBe(LINK);
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, LINK.length]);
  });

  it('se propose une seule fois, même sans note cette saison, donc sans carte', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    expect(await screen.findAllByRole('button', { name: 'Partager' })).toHaveLength(1);
    expect(document.querySelector('.pch-frame')).toBeNull();
  });

  it('se propose aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    expect(await screen.findByRole('button', { name: 'Share' })).toBeDefined();
  });
});

describe('d’où vient la note', () => {
  it('dit ce que chaque sous-note apporte, et retrouve la note', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const section = await screen.findByRole('region', { name: 'D’où vient la note' });
    expect(section.textContent).toContain('+32,55');
    expect(section.textContent).toContain('+23,80');
    expect(section.textContent).toContain('+24,00');
    expect(section.textContent).toContain('Ensemble : 80,35, arrondi à 80.');
  });

  it('dit de combien la fiabilité a tiré les statistiques d’un joueur qui a peu de parties', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const section = await screen.findByRole('region', { name: 'D’où vient la note' });
    expect(section.textContent).toContain('KDA 7,9 → 4,6');
    expect(section.textContent).toContain('ses statistiques comptent pour 33 %');
    expect(section.textContent).toContain('ses victoires de 80 % à 60 %');
  });

  it('montre en retrait les règles qui n’ont rien changé', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('region', { name: 'D’où vient la note' });
    const off = [...document.querySelectorAll('.why-rule.off .why-rule-title')].map(
      (r) => r.textContent,
    );
    expect(off).toEqual(['Prestige des éditions', 'Plafond du KDA', 'Plancher à 60']);
    const titles = [...document.querySelectorAll('.why-rule-title')].map((r) => r.textContent);
    expect(titles).toEqual([
      'Comparé aux autres junglers',
      'Prestige des éditions',
      'Plafond du KDA',
      'Peu de parties : prudence',
      'Plancher à 60',
    ]);
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const section = await screen.findByRole('region', { name: 'Where the rating comes from' });
    expect(section.textContent).toContain('Together: 80.35, rounded to 80.');
    expect(document.querySelector('.pp-next')?.textContent).toBe('10 points to reach Elite');
  });

  it('dit à un joueur sans partie dans la saison qu’il n’a pas encore de note', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    const section = await screen.findByRole('region', { name: 'D’où vient la note' });
    expect(section.textContent).toContain('Pas encore de partie cette saison');
    expect(document.querySelectorAll('.why-rule')).toHaveLength(0);
  });

  it('explique une note remontée au plancher de 60 (joueur F de la spec)', async () => {
    // 3 parties en JGL, 1 victoire, 17 / 29 / 24 : le calcul donne 56.
    const breakdown = explainRating(
      [0, 1, 2].map((i) => ({
        role: 'JGL' as const,
        result: i === 0 ? ('win' as const) : ('loss' as const),
        kills: i === 0 ? 17 : 0,
        deaths: i === 0 ? 29 : 0,
        assists: i === 0 ? 24 : 0,
        weight: 1,
      })),
    );
    openSite('/player/p-f', {
      players: {
        'p-f': {
          profile: aSeasonProfile({ rating: 60, tier: 'bronze', breakdown }),
          matches: [],
        },
      },
    });

    const section = await screen.findByRole('region', { name: 'D’où vient la note' });
    expect(section.textContent).toContain('arrondi à 56.');
    expect(section.textContent).toContain('Le calcul donnait 56. Aucune carte ne descend sous 60.');
    expect(section.textContent).toMatch(/Note60$/);
    expect(document.querySelector('.pp-next')?.textContent).toBe(
      'Encore 14 points pour passer Argent' +
        'Le calcul donne 56, mais la note affichée ne descend pas sous 60. Elle montera dès que le calcul dépassera 60.',
    );
  });
});

describe('où se situe le joueur', () => {
  const entries = [
    anEntry({ playerId: 'p-hauban', nickname: 'Hauban', rating: 91, tier: 'elite' }),
    anEntry({ playerId: 'p-misaine', nickname: 'Misaine', rating: 86, tier: 'gold' }),
    anEntry({ playerId: 'p-lanterne', nickname: 'Lanterne', rating: 80, tier: 'gold' }),
    anEntry({ playerId: 'p-vigie', nickname: 'Vigie', rating: 75 }),
    anEntry({ playerId: 'p-mousse', nickname: 'Mousse', rating: 85, tier: 'gold', games: 4 }),
  ];
  const open = (playerId: string, nickname: string) =>
    openSite(`/player/${playerId}`, {
      leaderboard: { seasonName: 'Saison 3', entries, teamColors: [] },
      players: { [playerId]: { profile: aProfile({ playerId, nickname }), matches: [] } },
    });
  const rows = () =>
    [...document.querySelectorAll('.pp-standing > div')].map((row) => row.textContent);

  it('donne son rang, ses deux voisins et la moyenne de son palier', async () => {
    open('p-lanterne', 'Lanterne');

    const section = await screen.findByRole('region', { name: 'Où se situe Lanterne' });
    const above = await within(section).findByRole('link', { name: 'Misaine' });
    expect(above.getAttribute('href')).toBe('/player/p-misaine');
    expect(rows()).toEqual([
      'Rang3 / 4',
      'Juste au-dessusMisaine· 86',
      'Juste en dessousVigie· 75',
      'Moyenne du palier83',
    ]);
  });

  it.each([
    ['premier', 'p-hauban', 'Hauban', ['Rang1 / 4', 'Juste en dessousMisaine· 86']],
    ['dernier', 'p-vigie', 'Vigie', ['Rang4 / 4', 'Juste au-dessusLanterne· 80']],
  ])(
    'au %s du classement, ne montre que le voisin qui existe',
    async (_case, id, name, expected) => {
      open(id, name);

      await screen.findByText('Rang');
      expect(rows().slice(0, -1)).toEqual(expected);
    },
  );

  it('dit qu’un joueur sous le minimum de parties n’est pas encore classé', async () => {
    open('p-mousse', 'Mousse');

    expect(await screen.findByText(/Pas encore classé : il faut 5 parties/)).toBeDefined();
    expect(rows()).toEqual([]);
  });

  it('garde le profil quand le classement n’a pas pu être chargé', async () => {
    openSite('/player/p-lanterne', {
      leaderboard: 'fails',
      players: { 'p-lanterne': lanterne },
    });

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Le classement n’a pas pu être chargé',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'D’où vient la note' })).toBeDefined();
  });

  it('« Réessayer » ne relit que le classement', async () => {
    const loadPlayer = vi.fn(() => Promise.resolve(lanterne));
    const loadLeaderboard = vi
      .fn(() => Promise.resolve({ seasonName: 'Saison 3', entries: [], teamColors: [] }))
      .mockRejectedValueOnce(new Error('Base injoignable'));
    openSite('/player/p-lanterne', { source: { loadPlayer, loadLeaderboard } });

    fireEvent.click(await retryButton());

    expect(await screen.findByText(/Pas encore classé/)).toBeDefined();
    expect(loadPlayer).toHaveBeenCalledOnce();
  });

  it('le profil lu, le classement qui charge ne se redit pas', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': lanterne },
      source: { loadLeaderboard: forever },
    });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    expect(announced()).toEqual([]);
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open('p-lanterne', 'Lanterne');

    await screen.findByText('Just above');
    expect(screen.getByRole('region', { name: 'Where Lanterne stands' })).toBeDefined();
  });
});

describe('la formule de la note', () => {
  const region = () => screen.findByRole('region', { name: 'Où se situe Lanterne' });

  it.each([
    ['v1.0 sans note de patch', [], 'Formule v1.0 · notes de patch'],
    ['celle de la dernière note de patch', [aPatchNote()], 'Formule v1.1 · notes de patch'],
  ])('est nommée sous sa position : %s', async (_case, patchNotes, expected) => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne }, patchNotes });

    const link = await within(await region()).findByRole('link', { name: 'notes de patch' });

    expect(link.getAttribute('href')).toBe('/patch-notes');
    expect(link.closest('p')?.textContent).toBe(expected);
  });

  it('disparaît sans gêner le profil quand elle ne se lit pas', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': lanterne },
      patchNotes: 'fails',
    });

    expect(await within(await region()).findByText(/Pas encore classé/)).toBeDefined();
    expect(screen.queryByText(/Formule v/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('les onglets du profil', () => {
  const open = (address = '/player/p-lanterne') =>
    openSite(address, { players: { 'p-lanterne': lanterne } });
  const selectedTab = () => screen.getByRole('tab', { selected: true }).textContent;

  it('sont Note, Matchs, Statistiques et Trophées ; Note s’ouvre en premier', async () => {
    open();

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Note',
      'Matchs',
      'Statistiques',
      'Trophées',
    ]);
    expect(selectedTab()).toBe('Note');
  });

  it('vivent dans l’adresse, sauf Note, l’onglet par défaut', async () => {
    open();

    fireEvent.click(await screen.findByRole('tab', { name: 'Matchs' }));
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne?tab=matches');

    fireEvent.click(screen.getByRole('tab', { name: 'Statistiques' }));
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne?tab=statistics');

    fireEvent.click(screen.getByRole('tab', { name: 'Note' }));
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne');
  });

  it.each([
    ['?tab=matches', 'Matchs'],
    ['?tab=statistics', 'Statistiques'],
    ['?tab=inconnu', 'Note'],
  ])('à l’adresse %s, ouvrent %s', async (query, expected) => {
    open(`/player/p-lanterne${query}`);

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(selectedTab()).toBe(expected);
  });
});

describe('l’onglet Matchs', () => {
  const open = (page: PlayerPageData) =>
    openSite('/player/p-lanterne?tab=matches', { players: { 'p-lanterne': page } });
  const texts = (selector: string, root: ParentNode = document) =>
    [...root.querySelectorAll(selector)].map((element) => element.textContent);

  it('liste les matchs du plus récent au plus ancien, sous leur édition', async () => {
    const recent = {
      editionId: 'e-new',
      editionName: 'In House #1',
      editionDate: '2026-03-01',
    };
    open({
      profile: aProfile(),
      matches: [
        aMatch({
          matchId: 'a',
          editionName: 'Ligue D1 #1',
          editionDate: '2026-02-10',
          matchday: 3,
        }),
        aMatch({ ...recent, matchId: 'b', matchNumber: 1, champion: 'Gnar' }),
        aMatch({
          ...recent,
          matchId: 'c',
          matchNumber: 2,
          champion: 'Garen',
          result: 'loss',
          kills: 1,
          deaths: 6,
          assists: 2,
        }),
      ],
    });

    const season = await screen.findByRole('region', { name: 'Saison 3' });
    expect(texts('.pp-edition-head', season)).toEqual([
      'In House #11 mars 2026',
      'Ligue D1 #110 févr. 2026',
    ]);
    expect(within(season).getByRole('link', { name: 'In House #1' }).getAttribute('href')).toBe(
      '/event/e-new',
    );
    expect(texts('.pp-edition tbody tr', season)).toEqual([
      'Match 2GarenTOP1/6/2Défaite',
      'Match 1GnarTOP3/1/7Victoire',
      'J3 · Match 1OrnnTOP3/1/7Victoire',
    ]);
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });

  it('met à part, et marque, ce qui ne compte pas dans la note : saison clôturée ou hors saison', async () => {
    open({
      profile: aProfile(),
      matches: [
        aMatch({ matchId: 'a', editionId: 'e-a', editionName: 'Active' }),
        aMatch({
          matchId: 'b',
          editionId: 'e-b',
          editionName: 'Ancienne',
          editionDate: '2025-05-02',
          seasonScope: 'closed',
        }),
        aMatch({
          matchId: 'c',
          editionId: 'e-c',
          editionName: 'Amicale',
          editionDate: '2026-06-03',
          seasonScope: 'offSeason',
        }),
      ],
    });

    const others = await screen.findByRole('region', { name: 'Hors de la saison en cours' });
    expect(others.textContent).toContain('Ces matchs ne comptent pas dans la note actuelle.');
    expect(texts('.pp-edition-head', others)).toEqual([
      'Amicale3 juin 2026 · Hors saison',
      'Ancienne2 mai 2025 · Saison clôturée',
    ]);
    const season = screen.getByRole('region', { name: 'Saison 3' });
    expect(texts('.pp-edition-head', season)).toEqual(['Active9 févr. 2026']);
  });

  it('dit qu’un ancien joueur n’a pas encore joué cette saison', async () => {
    open({ profile: aProfile({ season: null }), matches: [aMatch({ seasonScope: 'closed' })] });

    const season = await screen.findByRole('region', { name: 'Saison 3' });
    expect(season.textContent).toContain('Pas encore de partie cette saison');
    expect(screen.getByRole('region', { name: 'Hors de la saison en cours' })).toBeDefined();
  });

  it.each([
    ['fr-FR', 'Tous les matchs', 'Aucune saison n’est en cours pour l’instant.'],
    ['en-GB', 'All matches', 'No season is in progress for now.'],
  ])(
    'entre deux saisons, ne parle ni de saison en cours ni de note actuelle (%s)',
    async (language, title, note) => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
      open({
        profile: aProfile({ seasonName: null, season: null }),
        matches: [aMatch({ seasonScope: 'closed' })],
      });

      const all = await screen.findByRole('region', { name: title });
      expect(within(all).getByText(note)).toBeDefined();
      expect(screen.getAllByRole('region')).toHaveLength(1);
    },
  );

  it('nomme ses colonnes pour un lecteur d’écran', async () => {
    open(lanterne);

    const table = await screen.findByRole('table', { name: 'Ligue D1 #2' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Match', 'Champion', 'Rôle', 'K/D/A', 'Résultat']);
  });

  it('dit qu’un joueur n’a aucun match', async () => {
    open({ profile: aProfile({ season: null }), matches: [] });

    const panel = await screen.findByRole('tabpanel', { name: 'Matchs' });
    expect(panel.textContent).toBe('Aucun match enregistré pour ce joueur.');
  });
});

describe('l’onglet Statistiques', () => {
  const open = (page: PlayerPageData) =>
    openSite('/player/p-lanterne?tab=statistics', { players: { 'p-lanterne': page } });
  const matches = [
    aMatch({ matchId: 'a', kills: 4, deaths: 1, assists: 6 }),
    aMatch({ matchId: 'b', result: 'loss', kills: 2, deaths: 5, assists: 3 }),
    aMatch({ matchId: 'c', champion: 'Gnar', kills: 9, deaths: 0, assists: 9 }),
    aMatch({ matchId: 'd', champion: 'Zyra', kills: 50, seasonScope: 'closed' }),
    aMatch({ matchId: 'e', champion: 'Zyra', kills: 50, seasonScope: 'offSeason' }),
  ];

  it('donne les totaux de la saison, sans les matchs hors de la saison en cours', async () => {
    open({ profile: aProfile(), matches });

    const totals = await screen.findByRole('region', { name: 'Totaux de la saison' });
    expect([...totals.querySelectorAll('.ak-key-figure')].map((f) => f.textContent)).toEqual([
      'Parties3',
      'Victoires2',
      'Défaites1',
      'Kills15',
      'Morts6',
      'Assists18',
    ]);
  });

  it('range les champions de la saison, avec un KDA calculé sur les totaux', async () => {
    open({ profile: aProfile(), matches });

    const table = await screen.findByRole('table', { name: 'Champions les plus joués' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(
      rows.map((row) => [...row.children].map((c) => c.textContent.replace(/\s/g, ' '))),
    ).toEqual([
      ['Ornn', '2', '50 %', '2,50'],
      ['Gnar', '1', '100 %', '18,00'],
    ]);
  });

  it.each([
    ['n’a aucun match', []],
    ['n’a joué que hors de la saison en cours', matches.slice(3)],
  ])('reste vide pour un joueur qui %s', async (_case, played) => {
    open({ profile: aProfile({ season: null }), matches: played });

    const panel = await screen.findByRole('tabpanel', { name: 'Statistiques' });
    expect(panel.textContent).toMatch(/^Pas encore de partie cette saison/);
  });

  it('entre deux saisons, dit qu’aucune saison n’est en cours', async () => {
    open({ profile: aProfile({ seasonName: null, season: null }), matches: matches.slice(3) });

    const panel = await screen.findByRole('tabpanel', { name: 'Statistiques' });
    expect(panel.textContent).toBe('Aucune saison en cours');
  });
});
