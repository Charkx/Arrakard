import { describe, expect, it } from 'vitest';
import { E1_E2_RATING_RULES, V1_RATING_RULES } from '#domain/rating/rules.ts';
import type { Facts } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import {
  changesTier,
  isNewcomer,
  previewPublication,
  ratingChange,
  type Drafts,
} from '#domain/projection/preview.ts';
import { tierOf } from '#domain/rating/tier.ts';
import { anEdition, drafts, facts, type PerfSpec } from '#support/domain/facts.ts';
import { finalUnderFormerTag, RENAMED_GAME, TEAMS_AFTER } from '#support/domain/renamed-team.ts';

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
      winnerTeam: null,
      eventMvpPlayerId: null,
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
      dominantRole: 'MID',
      team: 'ARK',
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

  it('dit le rôle et l’équipe que chaque joueur a le plus souvent dans les brouillons', () => {
    const published = facts(anEdition('e1', {}, [[{ playerId: 'zephyr', role: 'TOP' }]]));
    const support: PerfSpec = { playerId: 'zephyr', role: 'SUP', team: 'NOX' };

    const [row] = previewPublication(
      published,
      drafts('e1', [[{ playerId: 'zephyr', role: 'ADC' }], [support], [support]], 1),
      V1_RATING_RULES,
    ).players;

    expect(row).toMatchObject({ dominantRole: 'SUP', team: 'NOX' });
  });

  it('annonce le vainqueur que donnera la finale en brouillon', () => {
    const published = facts(anEdition('e1', {}, []));
    const pending = drafts('e1', [[strong]]);
    const final = { ...pending, matches: pending.matches.map((m) => ({ ...m, isFinal: true })) };

    expect(previewPublication(published, pending, V1_RATING_RULES).winnerTeam).toBeNull();
    expect(previewPublication(published, final, V1_RATING_RULES).winnerTeam).toBe('ARK');
  });

  it('nomme le MVP de soirée de l’édition', () => {
    const published = facts(anEdition('e1', { eventMvpPlayerId: 'zephyr' }, []));

    const preview = previewPublication(published, drafts('e1', [[strong]]), V1_RATING_RULES);

    expect(preview.eventMvpPlayerId).toBe('zephyr');
  });

  it('refuse une édition inconnue', () => {
    expect(() => previewPublication(facts(), drafts('e9', []), V1_RATING_RULES)).toThrow(
      'Édition e9 inconnue',
    );
  });
});

describe('ce qu’une publication change pour un joueur', () => {
  const row = (ratingBefore: number | null, ratingAfter: number | null) => ({
    ratingBefore,
    ratingAfter,
    tierBefore: ratingBefore === null ? null : tierOf(ratingBefore),
    tierAfter: ratingAfter === null ? null : tierOf(ratingAfter),
  });

  it('sa note bouge de la différence, à la hausse comme à la baisse', () => {
    expect(ratingChange(row(72, 77))).toBe(5);
    expect(ratingChange(row(77, 72))).toBe(-5);
  });

  it('il change de palier dans un sens comme dans l’autre', () => {
    expect(changesTier(row(78, 81))).toBe(true);
    expect(changesTier(row(81, 78))).toBe(true);
    expect(changesTier(row(74, 75))).toBe(false);
  });

  it('un nouveau reçoit une note : elle ne bouge pas, et son palier ne change pas', () => {
    const newcomer = row(null, 80);

    expect(isNewcomer(newcomer)).toBe(true);
    expect(ratingChange(newcomer)).toBeNull();
    expect(changesTier(newcomer)).toBe(false);
  });

  it('sans note après, il n’est pas un nouveau', () => {
    expect(isNewcomer(row(null, null))).toBe(false);
  });
});

describe('previewPublication, après le renommage d’une équipe (ADR 0068)', () => {
  it('donne le nom actuel d’une équipe dont les brouillons portent l’ancien', () => {
    const pending = drafts('e1', [RENAMED_GAME], 1);
    const final = { ...pending, matches: pending.matches.map((m) => ({ ...m, isFinal: true })) };

    const preview = previewPublication(finalUnderFormerTag(TEAMS_AFTER), final, V1_RATING_RULES);

    expect(preview.winnerTeam).toBe('NOV');
    expect(preview.players.map(({ team }) => team)).toEqual(['Salusa', 'NOV']);
  });
});
