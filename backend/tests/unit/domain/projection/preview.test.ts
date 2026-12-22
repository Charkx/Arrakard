import { describe, expect, it } from 'vitest';
import { E1_E2_RATING_RULES, V1_RATING_RULES } from '#domain/rating/rules.ts';
import type { EditionFact, Facts, MatchFact, PerformanceFact } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import { previewPublication, type Drafts } from '#domain/projection/preview.ts';

// ── Constructeur de faits : une édition, ses matchs, leurs performances ──────

interface PerfSpec extends Partial<Omit<PerformanceFact, 'matchId' | 'line'>> {
  readonly playerId: string;
}

type Part = Pick<Facts, 'editions' | 'matches' | 'performances'>;

function anEdition(id: string, overrides: Partial<EditionFact>, matches: PerfSpec[][]): Part {
  const edition: EditionFact = {
    id,
    type: 'league_div1',
    date: '2026-01-01',
    seasonId: 's1',
    prestige: 'normal',
    ...overrides,
  };
  return {
    editions: [edition],
    ...matchesOf(id, matches, 0),
  };
}

/** Des matchs de l'édition, numérotés après `after`. */
function matchesOf(
  editionId: string,
  matches: PerfSpec[][],
  after: number,
): Pick<Facts, 'matches' | 'performances'> {
  const id = (i: number) => `${editionId}-m${after + i + 1}`;
  return {
    matches: matches.map((_, i): MatchFact => ({
      id: id(i),
      editionId,
      matchNumber: after + i + 1,
      winnerTeam: 'ARK',
      durationSeconds: 1800,
    })),
    performances: matches.flatMap((perfs, i) =>
      perfs.map((p, line): PerformanceFact => ({
        matchId: id(i),
        line,
        side: 'A',
        team: 'ARK',
        role: 'MID',
        champion: 'Ahri',
        result: 'win',
        kills: 0,
        deaths: 0,
        assists: 0,
        gold: 0,
        ...p,
      })),
    ),
  };
}

function facts(...parts: Part[]): Facts {
  const ids = new Set(parts.flatMap((p) => p.performances.map((x) => x.playerId)));
  return {
    seasons: [{ id: 's1' }, { id: 's2' }],
    editions: parts.flatMap((p) => p.editions),
    matches: parts.flatMap((p) => p.matches),
    performances: parts.flatMap((p) => p.performances),
    players: [...ids].map((id) => ({ id, nickname: id })),
  };
}

function drafts(editionId: string, matches: PerfSpec[][], after = 0): Drafts {
  return { editionId, ...matchesOf(editionId, matches, after) };
}

const strong: PerfSpec = { playerId: 'zephyr', kills: 12, deaths: 1, assists: 9 };
const weak: PerfSpec = { playerId: 'zephyr', result: 'loss', kills: 0, deaths: 9, assists: 1 };

/** La note de saison d'un joueur, telle que les projections la calculent. */
function seasonRating(all: Facts, playerId: string, seasonId = 's1'): number | undefined {
  return project(all, V1_RATING_RULES).seasonRatings.find(
    (r) => r.playerId === playerId && r.seasonId === seasonId,
  )?.rating.rating;
}

function withDrafts(published: Facts, pending: Drafts): Facts {
  return {
    ...published,
    matches: [...published.matches, ...pending.matches],
    performances: [...published.performances, ...pending.performances],
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('previewPublication', () => {
  it('sans brouillon, l’aperçu est vide', () => {
    const published = facts(anEdition('e1', {}, [[strong]]));

    expect(previewPublication(published, drafts('e1', []), V1_RATING_RULES)).toEqual({
      editionId: 'e1',
      players: [],
    });
  });

  it('rend la note de saison avant et après la publication, celles des projections', () => {
    const published = facts(anEdition('e1', {}, [[strong], [strong]]), anEdition('e2', {}, []));
    const pending = drafts('e2', [[weak], [weak]]);

    const { players } = previewPublication(published, pending, V1_RATING_RULES);

    expect(players).toEqual([
      expect.objectContaining({
        playerId: 'zephyr',
        ratingBefore: seasonRating(published, 'zephyr'),
        ratingAfter: seasonRating(withDrafts(published, pending), 'zephyr'),
      }),
    ]);
    expect(players[0]?.ratingAfter).not.toBe(players[0]?.ratingBefore);
  });

  it('donne le palier de chaque note', () => {
    // Huit victoires écrasantes font une note Élite ; huit lourdes défaites la ramènent en Bronze.
    const eight = (spec: PerfSpec) => Array.from({ length: 8 }, () => [spec]);
    const published = facts(anEdition('e1', {}, eight(strong)), anEdition('e2', {}, []));

    const [row] = previewPublication(published, drafts('e2', eight(weak)), V1_RATING_RULES).players;

    expect(row).toMatchObject({ tierBefore: 'elite', tierAfter: 'bronze' });
    expect(row?.ratingBefore).toBeGreaterThanOrEqual(90);
    expect(row?.ratingAfter).toBeLessThan(70);
  });

  it('un joueur qui découvre la saison n’a ni note ni palier avant', () => {
    const published = facts(anEdition('e1', {}, []));

    const [row] = previewPublication(published, drafts('e1', [[strong]]), V1_RATING_RULES).players;

    expect(row).toMatchObject({ playerId: 'zephyr', ratingBefore: null, tierBefore: null });
    expect(row?.ratingAfter).toBe(
      seasonRating(withDrafts(published, drafts('e1', [[strong]])), 'zephyr'),
    );
    expect(row?.tierAfter).not.toBeNull();
  });

  it('ne liste que les joueurs des brouillons, triés par identifiant', () => {
    const published = facts(
      anEdition('e1', {}, [[{ playerId: 'mistral' }]]),
      anEdition('e2', {}, []),
    );

    const { players } = previewPublication(
      published,
      drafts('e2', [[{ playerId: 'zephyr' }, { playerId: 'sirocco' }]]),
      V1_RATING_RULES,
    );

    expect(players.map((p) => p.playerId)).toEqual(['sirocco', 'zephyr']);
  });

  it('compte les brouillons ajoutés à une édition déjà en partie publiée', () => {
    const published = facts(anEdition('e1', {}, [[strong]]));
    const pending = drafts('e1', [[weak]], 1);

    const [row] = previewPublication(published, pending, V1_RATING_RULES).players;

    expect(row?.ratingBefore).toBe(seasonRating(published, 'zephyr'));
    expect(row?.ratingAfter).toBe(seasonRating(withDrafts(published, pending), 'zephyr'));
  });

  it('une édition qui ne compte pas laisse la note inchangée', () => {
    const published = facts(
      anEdition('e1', {}, [[strong]]),
      anEdition('e2', { type: 'inhouse' }, []),
    );

    const [row] = previewPublication(published, drafts('e2', [[weak]]), E1_E2_RATING_RULES).players;

    expect(row?.ratingAfter).toBe(row?.ratingBefore);
    expect(row?.ratingBefore).not.toBeNull();
  });

  it('une édition hors saison ne touche aucune note de saison', () => {
    const published = facts(
      anEdition('e1', {}, [[strong]]),
      anEdition('e2', { seasonId: null }, []),
    );

    const [row] = previewPublication(published, drafts('e2', [[weak]]), V1_RATING_RULES).players;

    expect(row).toEqual({
      playerId: 'zephyr',
      ratingBefore: null,
      ratingAfter: null,
      tierBefore: null,
      tierAfter: null,
    });
  });

  it('ne lit que la saison de l’édition', () => {
    const published = facts(
      anEdition('e1', { seasonId: 's2' }, [[strong]]),
      anEdition('e2', { date: '2026-02-01' }, []),
    );

    const [row] = previewPublication(published, drafts('e2', [[weak]]), V1_RATING_RULES).players;

    expect(row?.ratingBefore).toBeNull();
    expect(row?.ratingAfter).toBe(
      seasonRating(withDrafts(published, drafts('e2', [[weak]])), 'zephyr', 's1'),
    );
  });

  it('refuse une édition inconnue', () => {
    expect(() => previewPublication(facts(), drafts('e9', []), V1_RATING_RULES)).toThrow(
      'Édition e9 inconnue',
    );
  });
});
