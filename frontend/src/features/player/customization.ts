import {
  sameRiotId,
  shownCustomization,
  type BadgeKind,
  type CardBackground,
  type CardLook,
  type CardTitle,
  type Career,
  type RiotAccount,
  type StoredLook,
  type TitleRequirement,
} from '@arrakis/backend/domain';
import { CommandFailed } from '../../data/admin-source.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import type { Translate } from '../../shared/i18n/i18n.tsx';

/** Ce que le public lit d'une carte : ses choix, et le parcours qui les permet (vue `player_card_view`). */
export interface PlayerCustomization {
  readonly look: StoredLook;
  /** Les badges choisis pour sa carte. Absents tant que la base en ligne ne les montre pas (ADR 0078). */
  readonly chosenBadges?: readonly string[] | undefined;
  /** Le seul compte Riot public ; null si le joueur n'en montre aucun. */
  readonly mainRiotId: string | null;
  readonly career: Career;
}

/** Les choix du joueur connecté, tous ses comptes Riot compris (fonction `my_customization`). */
export interface MyCustomization {
  readonly look: StoredLook;
  readonly riotAccounts: readonly RiotAccount[];
}

/** Ce qu'il change : ce qui est absent ne bouge pas, null retire un choix. */
export interface CustomizationChange {
  readonly title?: CardTitle | null;
  readonly background?: CardBackground | null;
  /** Vide : la carte reprend ses badges les plus rares. */
  readonly badges?: readonly BadgeKind[];
  readonly riotAccounts?: readonly RiotAccount[];
}

export const NO_LOOK: CardLook = { title: null, background: null };

/** Un titre ou un fond gardé que sa carte ne montre pas aujourd'hui (ADR 0055). */
export function hiddenChoice(stored: StoredLook, career: Career, option: keyof StoredLook) {
  return stored[option] !== null && shownCustomization(stored, career)[option] === null;
}

/** La v1 pouvait garder deux comptes principaux : seul le premier est public. */
export function withOneMain(accounts: readonly RiotAccount[]): readonly RiotAccount[] {
  const main = accounts.findIndex((account) => account.main);
  return accounts.map(({ riotId }, i) => ({ riotId, main: i === main }));
}

/** Ce compte devient le principal, et lui seul ; null : aucun. */
export const withMain = (
  accounts: readonly RiotAccount[],
  riotId: string | null,
): readonly RiotAccount[] =>
  accounts.map((account) => ({
    riotId: account.riotId,
    main: riotId !== null && sameRiotId(account.riotId, riotId),
  }));

export const sameAccounts = (a: readonly RiotAccount[], b: readonly RiotAccount[]): boolean =>
  a.length === b.length &&
  a.every(({ riotId, main }, i) => riotId === b[i]?.riotId && main === b[i].main);

/** `Nom#TAG` tel qu'on le recopie : des espaces en trop autour du nom ou du dièse. */
export const cleanRiotId = (typed: string): string => typed.trim().replace(/\s*#\s*/, '#');

/** La page OP.GG d'un compte. La communauté joue sur le serveur Europe de l'Ouest, comme en v1. */
export function opggUrl(riotId: string): string {
  return `https://www.op.gg/summoners/euw/${accountInUrl(riotId)}`;
}

/** La page DPM d'un compte. */
export function dpmUrl(riotId: string): string {
  return `https://dpm.lol/${accountInUrl(riotId)}`;
}

const accountInUrl = (riotId: string) => encodeURIComponent(riotId.replace('#', '-'));

/** La condition d'un titre, écrite : « 30 parties », « 2,5 morts par partie au plus ». */
export function requirementText(
  requirement: TitleRequirement,
  t: Translate,
  locale: string,
  form: (n: number) => 'one' | 'other',
): string {
  const threshold = 'atLeast' in requirement ? requirement.atLeast : requirement.atMost;
  const n = new Intl.NumberFormat(locale).format(threshold);
  if (requirement.stat === 'games') {
    return t(form(threshold) === 'one' ? 'card.game' : 'card.games', { n });
  }
  return t(`card.requirement.${requirement.stat}`, { n });
}

export const titleKey = (title: CardTitle): TextKey => `card.title.${title}`;
export const backgroundKey = (background: CardBackground): TextKey =>
  `card.background.${background}`;

/** La raison d'un refus du serveur (ADR 0026) ; `other` pour toute autre erreur. */
export const reasonOf = (error: unknown): string =>
  (error instanceof CommandFailed ? error.reason : undefined) ?? 'other';
