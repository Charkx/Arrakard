import { describe, expect, it } from 'vitest';
import {
  BADGE_KINDS,
  BADGE_RARITIES,
  badgeRarity,
  canShowBadges,
  collectBadges,
  givesBadges,
  shownBadges,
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

  it('à rareté égale, met d’abord le plus souvent gagné', () => {
    const badges = collectBadges([
      won('surgeon', 'e1', '2026-01-01'),
      won('streak', 'e1', '2026-01-01'),
      won('streak', 'e2', '2026-02-01'),
    ]);

    expect(badges.map((b) => b.kind)).toEqual(['streak', 'surgeon']);
  });

  it('sans badge, ne rend rien', () => {
    expect(collectBadges([])).toEqual([]);
  });
});

describe('givesBadges', () => {
  const lan = {
    type: 'external_lan' as const,
    date: '2026-12-20',
    closedAt: null,
    hasPublishedResults: false,
    hasPublishedFinal: false,
  };

  it('une édition à venir ne donne ses badges que le jour dit', () => {
    expect(givesBadges(lan, '2026-12-19')).toBe(false);
    expect(givesBadges(lan, '2026-12-20')).toBe(true);
  });
});

describe('shownBadges', () => {
  const inSeason = (seasonId: string | null, kind: BadgeKind, editionId = 'e1', count = 1) => ({
    ...won(kind, editionId, '2026-01-01', count),
    seasonId,
  });
  const wins = [
    inSeason('s2', 'champion'),
    inSeason('s3', 'attendee', 'e2'),
    inSeason('s3', 'flawless', 'e2', 2),
    inSeason('s2', 'flawless'),
    inSeason('s3', 'lan', 'e2'),
    inSeason('s3', 'surgeon', 'e2'),
    inSeason(null, 'winner', 'e3'),
  ];

  it('sans choix, montre les trois plus rares de la saison de la carte, comptés dans cette saison', () => {
    expect(shownBadges(wins, 's3')).toEqual([
      { kind: 'flawless', count: 2 },
      { kind: 'surgeon', count: 1 },
      { kind: 'lan', count: 1 },
    ]);
  });

  it('la carte d’une saison passée garde les badges de cette saison', () => {
    expect(shownBadges(wins, 's2')).toEqual([
      { kind: 'champion', count: 1 },
      { kind: 'flawless', count: 1 },
    ]);
  });

  it('montre les badges choisis, de toutes les saisons, du plus rare au plus commun', () => {
    expect(shownBadges(wins, 's3', ['attendee', 'flawless', 'champion'])).toEqual([
      { kind: 'champion', count: 1 },
      { kind: 'flawless', count: 3 },
      { kind: 'attendee', count: 1 },
    ]);
  });

  it('ne montre plus un badge choisi que le joueur a perdu, ni un badge de la v1', () => {
    expect(shownBadges(wins, 's3', ['carnage', 'ih_winner', 'champion'])).toEqual([
      { kind: 'champion', count: 1 },
    ]);
  });

  it('revient aux plus rares quand aucun badge choisi ne se montre', () => {
    expect(shownBadges(wins, 's2', ['carnage'])).toEqual(shownBadges(wins, 's2'));
  });

  it('sans badge dans la saison, n’en montre aucun', () => {
    expect(shownBadges(wins, 's9')).toEqual([]);
    expect(shownBadges([inSeason(null, 'lan')], null)).toEqual([]);
  });
});

describe('canShowBadges', () => {
  const own: readonly BadgeKind[] = ['champion', 'flawless', 'lan', 'attendee'];

  it.each<[string, readonly BadgeKind[], boolean]>([
    ['aucun badge', [], true],
    ['trois badges du joueur', ['champion', 'lan', 'attendee'], true],
    ['un badge qu’il n’a pas', ['champion', 'carnage'], false],
    ['quatre badges', ['champion', 'flawless', 'lan', 'attendee'], false],
    ['deux fois le même', ['lan', 'lan'], false],
  ])('%s', (_case, chosen, allowed) => {
    expect(canShowBadges(chosen, own)).toBe(allowed);
  });
});
