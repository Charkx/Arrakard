import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explainRating } from '@arrakis/backend/domain';
import type { SeasonRatingView } from '#src/features/player/player.ts';
import { aMatch, aProfile, anEntry, openSite } from '#support/render.tsx';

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

const lanterne = { profile: aProfile(), matches: [aMatch()] };

describe('le profil d’un joueur', () => {
  it('s’ouvre depuis le classement, à l’adresse de la v1', async () => {
    openSite('/leaderboard', {
      leaderboard: { seasonName: 'Saison 3', entries: [anEntry({ playerId: 'p-lanterne' })] },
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
    expect(card?.querySelector('.pch-team')?.textContent).toBe('PHA');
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
          profile: aSeasonProfile({
            rating: 89,
            breakdown: { ...aSeason().breakdown, nextTier: { tier: 'elite', pointsMissing: 1 } },
          }),
          matches: [],
        },
      },
    });

    expect(await screen.findByText('1 point')).toBeDefined();
  });

  it('n’annonce aucun palier suivant à un joueur Élite', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({
            rating: 93,
            tier: 'elite',
            breakdown: { ...aSeason().breakdown, nextTier: null },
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

    const trail = await screen.findByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(trail).getByRole('link', { name: 'Joueurs' }).getAttribute('href')).toBe(
      '/players',
    );
    expect(within(trail).getByText('Lanterne').getAttribute('aria-current')).toBe('page');
  });

  it('n’a que l’onglet Note', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Note']);
    expect(
      within(screen.getByRole('tabpanel', { name: 'Note' })).getByText('Historique des matchs'),
    ).toBeDefined();
  });

  it('liste les matchs du plus récent au plus ancien, regroupés par édition', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aProfile(),
          matches: [
            aMatch({
              matchId: 'a',
              editionId: 'e-old',
              editionName: 'Ligue D1 #1',
              editionDate: '2025-03-10',
              champion: 'Gnar',
            }),
            aMatch({
              matchId: 'b',
              editionId: 'e-new',
              editionName: 'In House #1',
              editionDate: '2026-03-01',
              matchNumber: 1,
              champion: 'Ornn',
            }),
            aMatch({
              matchId: 'c',
              editionId: 'e-new',
              editionName: 'In House #1',
              editionDate: '2026-03-01',
              matchNumber: 2,
              champion: 'Garen',
              result: 'loss',
              kills: 1,
              deaths: 6,
              assists: 2,
            }),
          ],
        },
      },
    });

    await screen.findByText('Historique des matchs');
    const editions = screen
      .getAllByRole('link')
      .filter((l) => l.classList.contains('history-entry-name'));
    expect(editions.map((e) => e.textContent)).toEqual(['In House #1', 'Ligue D1 #1']);
    const games = [...document.querySelectorAll('.history-game')].map((row) => row.textContent);
    expect(games).toEqual([
      'Match 2GarenTOP1/6/2Défaite',
      'Match 1OrnnTOP3/1/7Victoire',
      'Match 1GnarTOP3/1/7Victoire',
    ]);
  });

  it('dit qu’un joueur n’a pas encore joué cette saison, sans erreur', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    expect(await screen.findByText(/Pas encore de partie cette saison/)).toBeDefined();
    expect(screen.getByText('Aucun match enregistré pour ce joueur.')).toBeDefined();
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
      leaderboard: { seasonName: null, entries: [] },
      players: {
        'p-vigie': { profile: aProfile({ seasonName: null, season: null }), matches: [aMatch()] },
      },
    });

    expect(await screen.findByText('Aucune saison en cours')).toBeDefined();
    expect(screen.queryByText(/Pas encore/)).toBeNull();
    expect(document.querySelectorAll('.history-game')).toHaveLength(1);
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

    expect(await screen.findByText('Match history')).toBeDefined();
    expect(screen.getByText('4 W · 1 L')).toBeDefined();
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
      'Encore 10 points pour passer Argent',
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
      leaderboard: { seasonName: 'Saison 3', entries },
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

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open('p-lanterne', 'Lanterne');

    await screen.findByText('Just above');
    expect(screen.getByRole('region', { name: 'Where Lanterne stands' })).toBeDefined();
  });
});
