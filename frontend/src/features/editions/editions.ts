import {
  editionStatus,
  type BannerPattern,
  type EditionStatus,
  type EditionStatusFacts,
  type EditionType,
} from '@arrakis/backend/domain';
import type { WinnerFacts } from '../../shared/winner-label.ts';

/** Une édition de la page Événements : ce que sa ligne affiche, et les faits de son statut. */
export interface ListedEdition extends EditionStatusFacts, WinnerFacts {
  readonly editionId: string;
  readonly name: string;
  readonly subtitle: string | null;
  readonly location: string | null;
  readonly bannerPattern: BannerPattern | null;
  readonly streamed: boolean;
  readonly eventMvp: string | null;
  /** La dernière journée publiée ; null s'il n'y en a pas. */
  readonly lastMatchday: number | null;
}

/** Les filtres, dans l'ordre de la page. Un événement externe ne paraît que sans filtre. */
export const EDITION_FILTERS = [
  'inhouse',
  'league_div1',
  'league_div2',
  'tournament',
  'lan',
] as const satisfies readonly EditionType[];
export type EditionFilter = (typeof EDITION_FILTERS)[number];

/** Les éditions d'un même statut. */
export interface EditionGroup {
  readonly status: EditionStatus;
  readonly editions: readonly ListedEdition[];
}

const GROUPS: readonly EditionStatus[] = ['ongoing', 'upcoming', 'completed'];

const byName = new Intl.Collator('fr', { numeric: true });

/** Les éditions à montrer au jour `today` (AAAA-MM-JJ), groupées par statut, sans groupe vide. */
export function editionGroups(
  editions: readonly ListedEdition[],
  today: string,
  filter?: EditionFilter,
): readonly EditionGroup[] {
  const kept = editions
    .filter(({ type }) => filter === undefined || matches(type, filter))
    .toSorted((a, b) => byDate(a, b) || byName.compare(a.name, b.name));

  return GROUPS.map((status) => {
    const group = kept.filter((edition) => editionStatus(edition, today) === status);
    return {
      status,
      // À venir : le plus proche d'abord. Le reste : le plus récent d'abord.
      editions: status === 'upcoming' ? group : group.toSorted((a, b) => byDate(b, a)),
    };
  }).filter((group) => group.editions.length > 0);
}

const matches = (type: EditionType, filter: EditionFilter): boolean =>
  type === filter || (filter === 'lan' && type === 'external_lan');

/** Les dates AAAA-MM-JJ se rangent comme du texte. */
const byDate = (a: ListedEdition, b: ListedEdition): number =>
  a.date === b.date ? 0 : a.date < b.date ? -1 : 1;
