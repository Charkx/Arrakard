import {
  project,
  V1_RATING_RULES,
  type EditionFact,
  type MatchFact,
  type PublicationFact,
} from '@arrakis/backend/domain';
import { toProjectionRows } from '@arrakis/backend/infrastructure';
import { describe, expect, it } from 'vitest';
import {
  formatBackfill,
  missingPublications,
  parseBackfillArgs,
  ratingChanges,
  seasonChanges,
  type Backfill,
} from '#src/backfill.ts';
import { planFacts } from '#src/facts.ts';
import { planMigration } from '#src/plan.ts';
import { demoBackup } from '#support/demo-backup.ts';

const anEdition = (overrides: Partial<EditionFact> = {}): EditionFact => ({
  id: 'edition-1',
  type: 'league_div1',
  date: '2026-02-01',
  seasonId: 'saison-1',
  prestige: 'normal',
  ...overrides,
});

const aMatch = (id: string, matchNumber: number, editionId = 'edition-1'): MatchFact => ({
  id,
  editionId,
  matchNumber,
  winnerTeam: 'ARK',
  durationSeconds: 1800,
});

const aPublication = (overrides: Partial<PublicationFact> = {}): PublicationFact => ({
  id: 'publication-v2',
  editionId: 'edition-1',
  publishedAt: '2026-12-01T20:00:00.000Z',
  matchIds: [],
  ...overrides,
});

describe('missingPublications', () => {
  it('ajoute une publication par journée aux matchs publiés qui n’en ont pas (ADR 0045)', () => {
    const missing = missingPublications(
      {
        editions: [anEdition()],
        matches: [aMatch('m1', 1), aMatch('m2', 2), aMatch('m3', 3)],
        publications: [],
      },
      new Map([
        ['m1', 1],
        ['m2', 1],
        ['m3', 2],
      ]),
    );

    expect(missing).toMatchObject([
      {
        edition_id: 'edition-1',
        match_ids: ['m1', 'm2'],
        published_at: '2026-02-01T12:00:00.000Z',
      },
      { edition_id: 'edition-1', match_ids: ['m3'], published_at: '2026-02-01T12:00:01.000Z' },
    ]);
  });

  it('ne touche pas aux matchs déjà publiés dans la v2, même dans une édition de la v1', () => {
    const missing = missingPublications(
      {
        editions: [anEdition()],
        matches: [aMatch('v1', 1), aMatch('saisi-depuis', 2)],
        publications: [aPublication({ matchIds: ['saisi-depuis'] })],
      },
      new Map(),
    );

    expect(missing.map((p) => p.match_ids)).toEqual([['v1']]);
  });

  it('la dernière désigne le MVP de soirée de l’édition (ADR 0048)', () => {
    const missing = missingPublications(
      {
        editions: [anEdition({ eventMvpPlayerId: 'zephyr' })],
        matches: [aMatch('m1', 1), aMatch('m2', 2)],
        publications: [],
      },
      new Map([
        ['m1', 1],
        ['m2', 2],
      ]),
    );

    expect(missing.map((p) => p.designates_event_mvp)).toEqual([false, true]);
  });

  it('laisse le MVP à la publication de la v2 qui l’a déjà désigné', () => {
    const missing = missingPublications(
      {
        editions: [anEdition({ eventMvpPlayerId: 'zephyr' })],
        matches: [aMatch('v1', 1), aMatch('saisi-depuis', 2)],
        publications: [aPublication({ matchIds: ['saisi-depuis'], designatesEventMvp: true })],
      },
      new Map(),
    );

    expect(missing.map((p) => p.designates_event_mvp)).toEqual([false]);
  });

  it('s’arrête si une journée a déjà sa publication de la v1, mais pas tous ses matchs', () => {
    const edition = { editions: [anEdition()], matches: [aMatch('m1', 1)] };
    const [existing] = missingPublications({ ...edition, publications: [] }, new Map());

    const again = () =>
      missingPublications(
        {
          ...edition,
          matches: [aMatch('m1', 1), aMatch('oublié', 2)],
          publications: [aPublication({ id: existing?.id ?? '', matchIds: ['m1'] })],
        },
        new Map(),
      );

    expect(again).toThrow('edition-1');
  });
});

/** Les notes d'une base où un seul joueur a joué une édition. */
const someRatings = ({ rating = 72, tier = 'silver', impact = 70, careerRating = 71 } = {}) => ({
  player_season_ratings: [
    { season_id: 's1', player_id: 'p1', rating, tier, impact, consistency: 60, clutch: 50 },
  ],
  player_edition_history: [{ edition_id: 'e1', player_id: 'p1', career_rating: careerRating }],
});

describe('ratingChanges', () => {
  it('ne trouve aucun écart entre des notes identiques', () => {
    expect(ratingChanges(someRatings(), someRatings())).toEqual([]);
  });

  it.each([
    ['une note de saison', { rating: 73 }],
    ['un palier', { tier: 'gold' }],
    ['une sous-note', { impact: 71 }],
    ['un historique de note', { careerRating: 70 }],
  ])('voit changer %s', (_case, change) => {
    expect(ratingChanges(someRatings(), someRatings(change))).toHaveLength(1);
  });

  it('voit une note qui apparaît et une note qui disparaît', () => {
    const none = { player_season_ratings: [], player_edition_history: [] };

    expect(ratingChanges(none, someRatings()).map((c) => c.before)).toEqual([null, null]);
    expect(ratingChanges(someRatings(), none).map((c) => c.after)).toEqual([null, null]);
  });
});

describe('seasonChanges', () => {
  it('compte une ligne changée une fois, et une ligne qui apparaît', () => {
    const before = {
      season_rewards: [{ kind: 'mostImproved', value: 3 }],
      season_reviews: [{ player_id: 'p1', first_rating: null }],
    };
    const after = {
      season_rewards: [{ kind: 'mostImproved', value: 9 }],
      season_reviews: [
        { player_id: 'p1', first_rating: null },
        { player_id: 'p2', first_rating: 60 },
      ],
    };

    expect(seasonChanges(before, after)).toEqual({ rewards: 1, reviews: 1 });
  });
});

describe('parseBackfillArgs', () => {
  it('sans option, fait un essai à blanc sur l’organisation du site public', () => {
    expect(parseBackfillArgs([])).toEqual({ slug: 'arrakis', write: false, confirmHosted: false });
  });

  it('n’écrit que si on le demande', () => {
    expect(
      parseBackfillArgs(['--write', '--confirm-hosted', '--organization=arrakis-essai']),
    ).toEqual({ slug: 'arrakis-essai', write: true, confirmHosted: true });
  });

  it.each([
    ['une option inconnue', ['--ecrire']],
    ['une organisation sans « = »', ['--organization', 'arrakis-essai']],
    ['une organisation vide', ['--organization=']],
  ])('refuse %s', (_case, args) => {
    expect(parseBackfillArgs(args)).toBeUndefined();
  });
});

describe('formatBackfill', () => {
  const aBackfill = (overrides: Partial<Backfill> = {}): Backfill => {
    const facts = {
      editions: [anEdition()],
      matches: [aMatch('m1', 1), aMatch('m2', 2), aMatch('saisi-depuis', 3)],
      publications: [aPublication({ matchIds: ['saisi-depuis'] })],
    };
    return {
      editions: [{ id: 'edition-1', name: 'Ligue D1 #1', date: '2026-02-01' }],
      publishedMatchCount: 3,
      draftCount: 1,
      missing: missingPublications(facts, new Map([['m1', 1]])),
      ratingChanges: [],
      seasonChanges: { rewards: 1, reviews: 4 },
      ...overrides,
    };
  };

  it('dit, édition par édition, ce qui manque, sans nommer un joueur', () => {
    expect(formatBackfill(aBackfill())).toBe(
      [
        '3 match(s) publié(s), dont 2 sans publication.',
        '1 match(s) en brouillon : ils le restent.',
        '',
        '2 publication(s) à ajouter :',
        '  - 2026-02-01, Ligue D1 #1 : 2 publication(s), 2 match(s)',
        '',
        'Aucune note ni aucun palier ne change.',
        'Dans l’album, 1 récompense(s) et 4 bilan(s) de saison changent : ils se lisent sur la frise, qui remonte plus loin.',
      ].join('\n'),
    );
  });

  it('dit quand il n’y a rien à ajouter', () => {
    expect(formatBackfill(aBackfill({ missing: [] }))).toBe(
      [
        '3 match(s) publié(s), dont 0 sans publication.',
        '1 match(s) en brouillon : ils le restent.',
        '',
        'Rien à ajouter : chaque match publié est déjà dans une publication.',
      ].join('\n'),
    );
  });

  it('liste les notes qui changeraient, et dit que rien n’est écrit', () => {
    const report = formatBackfill(
      aBackfill({
        ratingChanges: [{ of: 'joueur p1, saison s1', before: 'note 72', after: null }],
      }),
    );

    expect(report).toContain('1 note(s) changeraient');
    expect(report).toContain('  - joueur p1, saison s1 : note 72 → aucune');
    expect(report).toContain('rien n’est écrit');
    expect(report).not.toContain('Aucune note');
  });
});

describe('sur la communauté inventée, chargée sans ses publications', () => {
  const { rows } = planMigration(demoBackup());
  const matchdayOf = new Map(rows.matches.map((m) => [m.id, m.matchday]));
  const complete = planFacts(rows);
  const withoutPublications = { ...complete, publications: [] };

  it('redonne exactement les publications de la migration : mêmes adresses, mêmes dates', () => {
    expect(missingPublications(withoutPublications, matchdayOf)).toEqual(rows.publications);
  });

  it('publier ne change aucune note ni aucun palier', () => {
    const before = toProjectionRows(project(withoutPublications, V1_RATING_RULES));
    const after = toProjectionRows(project(complete, V1_RATING_RULES));

    expect(after.publication_recaps).toHaveLength(rows.publications.length);
    expect(before.player_season_ratings.length).toBeGreaterThan(0);
    expect(ratingChanges(before, after)).toEqual([]);
  });
});
