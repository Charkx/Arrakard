import { compareStrings } from '../projection/played.ts';

/** À quel point un badge est rare : elle range et colore les badges, rien d'autre. */
export type BadgeRarity = 'legendary' | 'epic' | 'rare' | 'common';

/** Les raretés, de la plus rare à la plus commune. */
export const BADGE_RARITIES: readonly BadgeRarity[] = ['legendary', 'epic', 'rare', 'common'];

/** Chaque badge (glossaire) et sa rareté. Leurs règles sont dans l'ADR 0061. */
const RARITY_OF = {
  winner: 'legendary',
  champion: 'legendary',
  backToBack: 'legendary',
  tripleCrown: 'legendary',
  eventMvp: 'epic',
  flawless: 'epic',
  carnage: 'epic',
  unbeaten: 'epic',
  untouchable: 'epic',
  finalist: 'epic',
  globetrotter: 'epic',
  surgeon: 'rare',
  executioner: 'rare',
  fortress: 'rare',
  steady: 'rare',
  tycoon: 'rare',
  blitz: 'rare',
  marathoner: 'rare',
  altruist: 'rare',
  streak: 'rare',
  specialist: 'rare',
  chameleon: 'rare',
  veteran: 'rare',
  lan: 'rare',
  playmaker: 'common',
  matchMvp: 'common',
  workhorse: 'common',
  podium: 'common',
  attendee: 'common',
} as const satisfies Record<string, BadgeRarity>;

export type BadgeKind = keyof typeof RARITY_OF;

/** Tous les badges, du plus rare au plus commun. */
export const BADGE_KINDS = Object.keys(RARITY_OF) as readonly BadgeKind[];

export const badgeRarity = (kind: BadgeKind): BadgeRarity => RARITY_OF[kind];

/** Un badge gagné dans une édition, avec de quoi le dater. */
export interface DatedWin {
  readonly kind: BadgeKind;
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly count: number;
}

/** Un badge d'un joueur, et toutes les éditions d'où il vient. */
export interface CollectedBadge<W extends DatedWin = DatedWin> {
  readonly kind: BadgeKind;
  /** Combien de fois il l'a gagné, toutes éditions confondues. */
  readonly count: number;
  /** La plus récente d'abord. */
  readonly wins: readonly W[];
}

/** Les badges d'un joueur, du plus rare au plus commun. */
export function collectBadges<W extends DatedWin>(all: readonly W[]): CollectedBadge<W>[] {
  return BADGE_KINDS.flatMap((kind) => {
    const wins = all
      .filter((win) => win.kind === kind)
      .toSorted(
        (a, b) =>
          compareStrings(b.editionDate, a.editionDate) || compareStrings(b.editionId, a.editionId),
      );
    if (wins.length === 0) return [];
    return { kind, count: wins.reduce((total, win) => total + win.count, 0), wins };
  });
}
