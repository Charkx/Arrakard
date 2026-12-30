import { editionStatus, type EditionStatusFacts } from '../edition/status.ts';
import { compareStrings } from '../projection/played.ts';

/** À quel point un badge est rare : elle range les badges, rien d'autre. */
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

/**
 * Les badges d'un joueur, du plus rare au plus commun ; à rareté égale, le plus souvent gagné
 * d'abord.
 */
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
  }).sort((a, b) => rank(a.kind) - rank(b.kind) || b.count - a.count);
}

const rank = (kind: BadgeKind): number => BADGE_RARITIES.indexOf(badgeRarity(kind));

/**
 * Une édition donne-t-elle ses badges au jour `today` ? À venir, pas encore : le recalcul compte
 * déjà ses participants (ADR 0061). La clôture de sa saison n'y change rien (ADR 0069).
 */
export const givesBadges = (
  edition: Omit<EditionStatusFacts, 'seasonClosed'>,
  today: string,
): boolean => editionStatus({ ...edition, seasonClosed: false }, today) !== 'upcoming';

/** Combien de badges porte une carte, au plus. */
export const MAX_CARD_BADGES = 3;

/** Un badge porté par une carte. */
export type CardBadge = Pick<CollectedBadge, 'kind' | 'count'>;

/**
 * Les badges affichés (glossaire) : ceux que le joueur a choisis et qu'il a toujours, toutes
 * saisons confondues ; sinon, ses plus rares de la saison de la carte. Une carte d'une saison
 * passée se demande sans choix (ADR 0078).
 */
export function shownBadges(
  all: readonly (DatedWin & { readonly seasonId: string | null })[],
  seasonId: string | null,
  chosen: readonly string[] = [],
): CardBadge[] {
  const picked = collectBadges(all.filter((win) => chosen.includes(win.kind)));
  const shown =
    picked.length > 0
      ? picked
      : collectBadges(all.filter((win) => seasonId !== null && win.seasonId === seasonId));
  return shown.slice(0, MAX_CARD_BADGES).map(({ kind, count }) => ({ kind, count }));
}

/** Un joueur peut-il choisir ces badges ? Trois au plus, tous à lui, sans répétition. */
export const canShowBadges = (chosen: readonly BadgeKind[], own: readonly BadgeKind[]): boolean =>
  chosen.length <= MAX_CARD_BADGES &&
  new Set(chosen).size === chosen.length &&
  chosen.every((kind) => own.includes(kind));
