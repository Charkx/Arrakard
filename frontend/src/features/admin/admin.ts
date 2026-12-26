import {
  awaitsResults,
  editionStatus,
  type EditionStatus,
  type EditionStatusFacts,
  type RatingRulesName,
} from '@arrakis/backend/domain';
import type { SignedInUser } from '../../data/auth-source.ts';

/** Un admin dont le rôle a été revérifié depuis moins de 7 jours (ADR 0030). */
export function isFreshAdmin(user: SignedInUser | null): user is SignedInUser {
  return user?.role === 'admin' && !user.adminExpired;
}

/** Ouverte (la saison active) ou clôturée. */
export type SeasonStatus = 'open' | 'closed';

/** La saison d'une édition. */
export interface AdminSeason {
  readonly id: string;
  readonly name: string;
  readonly status: SeasonStatus;
}

/** Une édition telle que l'espace admin la liste (`admin_editions`). */
export interface AdminEdition extends Omit<EditionStatusFacts, 'seasonClosed'> {
  readonly editionId: string;
  readonly name: string;
  /** Sa saison, ou null pour une édition hors saison. */
  readonly season: AdminSeason | null;
  /** Ses matchs en brouillon, que le public ne voit pas (ADR 0028). */
  readonly draftCount: number;
  /** Son nombre maximal d'inscriptions, ou null sans limite. */
  readonly capacity: number | null;
  /** Ses inscriptions. */
  readonly registrationCount: number;
}

/** Un match en brouillon, tel que l'onglet « Saisie des résultats » le liste. */
export interface DraftMatch {
  readonly matchNumber: number;
  /** Sa journée de ligue, ou null. */
  readonly matchday: number | null;
  readonly isFinal: boolean;
  /** Les tags des équipes des côtés A et B. */
  readonly teamA: string;
  readonly teamB: string;
  readonly winnerTeam: string;
}

/** La dernière commande sur une édition, lue dans le journal des commandes (#113). */
export interface EditionChange {
  /** L'admin qui lit l'a envoyée lui-même. */
  readonly byMe: boolean;
  /** Le pseudo de la carte liée à son compte Discord, ou null sans carte liée. */
  readonly adminName: string | null;
  readonly changedAt: string;
}

/** Le temps écoulé depuis `since`, à l'unité la plus grande ; null sous une minute. */
export function timeSince(
  since: string,
  now: Date,
): { readonly value: number; readonly unit: 'minute' | 'hour' | 'day' } | null {
  const minutes = Math.floor((now.getTime() - new Date(since).getTime()) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return { value: minutes, unit: 'minute' };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { value: hours, unit: 'hour' };
  return { value: Math.floor(hours / 24), unit: 'day' };
}

/** La dernière formule (glossaire, ADR 0060) : son nom, et le numéro que les joueurs voient. */
export interface LatestRules {
  readonly rules: RatingRulesName;
  readonly formulaNumber: number;
}

/** Ce que les cartes du haut de l'espace admin résument. */
export interface AdminSummary {
  /** Les éditions qui ont des matchs en brouillon, la plus récente d'abord. */
  readonly editionsWithDrafts: readonly AdminEdition[];
  /** L'édition pas terminée et sans résultat publié la plus proche, aujourd'hui compris : une soirée du jour, encore « en cours » pour l'ADR 0013, reste la prochaine à préparer. */
  readonly next: AdminEdition | null;
}

/** Les cartes du haut : les éditions en brouillon et la prochaine, au jour `today`. */
export function adminSummary(editions: readonly AdminEdition[], today: string): AdminSummary {
  const editionsWithDrafts = editions
    .filter((e) => e.draftCount > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const next = editions
    .filter((e) => e.date >= today && awaitsResults(statusFacts(e), today))
    .reduce<AdminEdition | null>(
      (best, e) => (best === null || e.date < best.date ? e : best),
      null,
    );
  return { editionsWithDrafts, next };
}

/** La saison d'une édition si elle est clôturée : le serveur refuse alors de la publier (ADR 0032). */
export const closedSeasonOf = ({ season }: AdminEdition): AdminSeason | null =>
  season?.status === 'closed' ? season : null;

/** Les faits dont le domaine déduit son statut. */
const statusFacts = (edition: AdminEdition): EditionStatusFacts => ({
  ...edition,
  seasonClosed: closedSeasonOf(edition) !== null,
});

/**
 * L'édition à saisir et à publier, parmi celles qui ont des brouillons (la plus
 * récente d'abord) : celle déjà affichée (`shownId`) tant qu'elle y est, sinon la
 * plus récente qui peut se publier, sinon la plus récente (#150).
 */
export const editionToPublish = (
  editionsWithDrafts: readonly AdminEdition[],
  shownId: string | null,
): AdminEdition | null =>
  editionsWithDrafts.find((e) => e.editionId === shownId) ??
  editionsWithDrafts.find((e) => closedSeasonOf(e) === null) ??
  editionsWithDrafts[0] ??
  null;

/** Une saison de l'espace admin, ou les éditions hors saison (`season` null). */
export interface AdminSeasonSection {
  readonly season: AdminSeason | null;
  readonly editions: readonly (AdminEdition & { readonly status: EditionStatus })[];
}

/**
 * Range les éditions par saison : la saison en cours d'abord, puis les plus
 * récentes, les éditions hors saison à la fin. Dans une saison, la plus
 * récente en haut, avec son statut déduit au jour `today` (ADR 0027).
 */
export function bySeason(editions: readonly AdminEdition[], today: string): AdminSeasonSection[] {
  const sections = new Map<string | null, { season: AdminSeason | null; list: AdminEdition[] }>();
  for (const edition of editions) {
    const key = edition.season?.id ?? null;
    const section = sections.get(key) ?? { season: edition.season, list: [] };
    section.list.push(edition);
    sections.set(key, section);
  }
  const latest = (list: readonly AdminEdition[]) =>
    list.reduce((max, e) => (e.date > max ? e.date : max), '');
  /** Rang d'une saison : la saison en cours, puis les clôturées, puis hors saison. */
  const rank = (season: AdminSeason | null) => {
    if (season === null) return 2;
    return season.status === 'open' ? 0 : 1;
  };
  return [...sections.values()]
    .sort((a, b) => rank(a.season) - rank(b.season) || latest(b.list).localeCompare(latest(a.list)))
    .map(({ season, list }) => ({
      season,
      editions: [...list]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((e) => ({ ...e, status: editionStatus(statusFacts(e), today) })),
    }));
}
