import { describe, expect, it } from 'vitest';
import {
  tierChangesOf,
  variationOf,
  withRating,
  type NamedPreviewRow,
} from '#src/features/admin/preview.ts';

const row = (
  nickname: string,
  ratingBefore: number | null,
  ratingAfter: number | null,
  tiers: Partial<Pick<NamedPreviewRow, 'tierBefore' | 'tierAfter'>> = {},
): NamedPreviewRow => ({
  playerId: `p-${nickname}`,
  nickname,
  role: 'MID',
  team: 'NOX',
  ratingBefore,
  ratingAfter,
  tierBefore: ratingBefore === null ? null : 'silver',
  tierAfter: ratingAfter === null ? null : 'silver',
  ...tiers,
});

describe('l’aperçu d’une publication', () => {
  it('range les joueurs de la plus forte hausse à la plus forte baisse, puis les nouveaux', () => {
    const rows = [
      row('Nouveau', null, 80),
      row('Baisse', 75, 71),
      row('Stable', 74, 74),
      row('Hausse', 72, 77),
    ];

    expect(withRating(rows).map((r) => r.nickname)).toEqual([
      'Hausse',
      'Stable',
      'Baisse',
      'Nouveau',
    ]);
  });

  it('à variation égale, range par pseudo ; sans note après, un joueur n’y est pas', () => {
    const rows = [row('Zéphyr', 70, 72), row('Éole', 70, 72), row('Hors saison', null, null)];

    expect(withRating(rows).map((r) => r.nickname)).toEqual(['Éole', 'Zéphyr']);
  });

  it('un nouveau n’a pas de variation, ni de changement de palier', () => {
    const newcomer = row('Nouveau', null, 80, { tierAfter: 'gold' });

    expect(variationOf(newcomer)).toBeNull();
    expect(tierChangesOf([newcomer])).toEqual([]);
  });

  it('un changement de palier compte dans les deux sens', () => {
    const up = row('Hausse', 78, 81, { tierAfter: 'gold' });
    const down = row('Baisse', 71, 69, { tierAfter: 'bronze' });

    expect(tierChangesOf([up, down, row('Stable', 74, 75)])).toEqual([up, down]);
  });
});
