import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explainRating } from '@arrakis/backend/domain';
import type { SeasonRatingView } from '#src/features/player/player.ts';
import { aMatch, aPatchNote, aProfile, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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

describe('« D’où viennent ses points »', () => {
  it('dit ce que la dernière édition a changé', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const note = await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(note.textContent).toContain('+3 depuis la dernière édition');
  });

  it.each([
    ['n’a pas bougé', 80],
    ['est la première de la saison', null],
  ])('ne parle pas d’évolution quand la note %s', async (_case, previousRating) => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aSeasonProfile({ previousRating }), matches: [] } },
    });

    await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(screen.queryByText(/depuis la dernière édition/)).toBeNull();
  });

  it('dit combien de points séparent la note du palier suivant', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByText('10 points');
    expect(document.querySelector('.pp-note-line')?.textContent).toBe(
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
    const [distance, floor] = document.querySelectorAll('.pp-note-line');
    expect(distance?.textContent).toBe('Encore 18 points pour passer Argent');
    expect(floor?.textContent).toBe(
      'Le calcul donne 52, mais la note affichée ne descend pas sous 60. Elle montera dès que le calcul dépassera 60.',
    );
  });

  it('au-dessus du plancher, ne parle pas du plancher', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aSeasonProfile({ rating: 65, tier: 'bronze', breakdown: calculatedAt(65) }),
          matches: [],
        },
      },
    });

    await screen.findByText('5 points');
    expect(screen.queryByText(/mais la note affichée/)).toBeNull();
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

    await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(screen.queryByText(/Encore/)).toBeNull();
  });

  it('dit ce que chaque sous-note apporte, et retrouve la note', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const section = await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(section.textContent).toContain('+32,55');
    expect(section.textContent).toContain('+23,80');
    expect(section.textContent).toContain('+24,00');
    expect(section.textContent).toContain('Ensemble : 80,35, arrondi à 80.');
  });

  it('dit de combien la fiabilité a tiré les statistiques d’un joueur qui a peu de parties', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const section = await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(section.textContent).toContain('KDA 7,9 → 4,6');
    expect(section.textContent).toContain('ses statistiques comptent pour 33 %');
    expect(section.textContent).toContain('ses victoires de 80 % à 60 %');
  });

  it('montre en retrait les règles qui n’ont rien changé', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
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

    const section = await screen.findByRole('region', { name: 'Where these 80 points come from' });
    expect(section.textContent).toContain('Together: 80.35, rounded to 80.');
    expect(document.querySelector('.pp-note-line')?.textContent).toBe('10 points to reach Elite');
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

    const section = await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(section.textContent).toContain('arrondi à 56.');
    expect(section.textContent).toContain('Le calcul donnait 56. Aucune carte ne descend sous 60.');
    expect(section.textContent).toContain('Note60');
  });

  it('montre ses trois sous-notes avant le calcul, qui se déplie', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const why = (await screen.findByText('Voir le calcul')).closest('details');
    expect(why?.open).toBe(false);
    expect(
      [...document.querySelectorAll('.pp-subratings > li')].map((line) => line.textContent),
    ).toEqual(['Impact93', 'Consistance68', 'Clutch80']);
  });

  it('sans les étapes du calcul, garde les sous-notes et ne donne aucune distance', async () => {
    const breakdown = { ...aSeason().breakdown, steps: null };
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aSeasonProfile({ breakdown }), matches: [] } },
    });

    const section = await screen.findByRole('region', { name: /^D’où viennent ses \d+ points$/ });
    expect(section.textContent).toContain('Impact93');
    expect(screen.queryByText(/pour passer/)).toBeNull();
    expect(screen.queryByText('Voir le calcul')).toBeNull();
  });

  describe('dans une saison close', () => {
    const open = async (rating: Partial<SeasonRatingView> = {}) => {
      const loadFormulaNumber = vi.fn(() => Promise.resolve(1));
      const closed = { seasonId: 's-1', name: 'Saison 1', rating: { ...aSeason(), ...rating } };
      openSite('/player/p-lanterne', {
        players: {
          'p-lanterne': {
            profile: aProfile({ seasonId: null, seasonName: null, season: null }),
            matches: [],
            seasons: [closed],
          },
        },
        source: { loadFormulaNumber },
      });
      // La formule arriverait après le reste : on attend tout ce qui est en route.
      await screen.findByText('Voir le calcul');
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      return loadFormulaNumber;
    };
    const sentences = () =>
      [...document.querySelectorAll('.pp-note-line')].map((line) => line.textContent);

    it('dit à combien de points elle s’est finie, sans évolution ni formule du jour', async () => {
      const loadFormulaNumber = await open();

      expect(sentences()).toEqual(['Saison 1 finie à 10 points du palier Élite']);
      expect(loadFormulaNumber).not.toHaveBeenCalled();
      expect(screen.queryByText(/Formule v/)).toBeNull();
    });

    it('sous le plancher, le dit au passé : elle ne montera plus', async () => {
      await open({ rating: 60, tier: 'bronze', breakdown: calculatedAt(52) });

      expect(sentences()).toEqual([
        'Saison 1 finie à 18 points du palier Argent',
        'Le calcul donnait 52, mais la note affichée ne descend pas sous 60.',
      ]);
    });
  });
});

describe('la formule de la note', () => {
  const region = () => screen.findByRole('region', { name: 'D’où viennent ses 80 points' });

  it.each([
    ['v1.0 sans note de patch', [], 'Formule v1.0 · notes de patch'],
    ['celle de la dernière note de patch', [aPatchNote()], 'Formule v1.1 · notes de patch'],
  ])('est nommée sous le calcul : %s', async (_case, patchNotes, expected) => {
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

    expect(await within(await region()).findByText('Voir le calcul')).toBeDefined();
    expect(screen.queryByText(/Formule v/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
