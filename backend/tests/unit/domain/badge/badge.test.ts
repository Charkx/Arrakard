import { describe, expect, it } from 'vitest';
import {
  BADGE_KINDS,
  BADGE_RARITIES,
  badgeRarity,
  collectBadges,
  type BadgeKind,
} from '#domain/badge/badge.ts';

const won = (kind: BadgeKind, editionId: string, editionDate: string, count = 1) => ({
  kind,
  editionId,
  editionDate,
  count,
});

describe('les badges', () => {
  it('sont rangés du plus rare au plus commun', () => {
    const ranks = BADGE_KINDS.map((kind) => BADGE_RARITIES.indexOf(badgeRarity(kind)));

    expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
  });
});

describe('collectBadges', () => {
  it('réunit un badge gagné dans plusieurs éditions, la plus récente d’abord', () => {
    const old = won('flawless', 'e1', '2026-01-01', 2);
    const recent = won('flawless', 'e2', '2026-02-01');

    expect(collectBadges([old, recent])).toEqual([
      { kind: 'flawless', count: 3, wins: [recent, old] },
    ]);
  });

  it('range les badges du plus rare au plus commun, sans ceux que le joueur n’a pas', () => {
    const badges = collectBadges([
      won('attendee', 'e1', '2026-01-01'),
      won('executioner', 'e1', '2026-01-01'),
      won('winner', 'e1', '2026-01-01'),
    ]);

    expect(badges.map((b) => b.kind)).toEqual(['winner', 'executioner', 'attendee']);
  });

  it('sans badge, ne rend rien', () => {
    expect(collectBadges([])).toEqual([]);
  });
});
