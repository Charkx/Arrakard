import { compareNames, normalizeAlias, type Role, type Tier } from '@arrakis/backend/domain';

/** Un joueur que la recherche rapide peut trouver, tel que l'a laissé sa dernière saison. */
export interface SearchablePlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly aliases: readonly string[];
  readonly role: Role;
  /** La dernière saison où il a joué. */
  readonly seasonName: string;
  readonly rating: number;
  readonly tier: Tier;
}

export interface SearchableTeam {
  readonly teamId: string;
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  /** Les tags et les noms qu'elle a portés. */
  readonly formerNames: readonly string[];
}

export interface SearchableEdition {
  readonly editionId: string;
  readonly name: string;
  readonly date: string;
}

/** Tout ce que la recherche rapide peut trouver. */
export interface QuickSearchData {
  readonly players: readonly SearchablePlayer[];
  readonly teams: readonly SearchableTeam[];
  readonly editions: readonly SearchableEdition[];
}

/** Au-delà, mieux vaut taper une lettre de plus. */
const RESULTS_PER_KIND = 6;

/** Ce qui porte ce texte dans un de ses noms (glossaire : « Recherche rapide »). */
export function quickSearch(data: QuickSearchData, query: string): QuickSearchData {
  const wanted = normalizeAlias(query);
  if (wanted === '') return { players: [], teams: [], editions: [] };

  /** Ceux dont un nom porte le texte : d'abord ceux dont le nom affiché commence par lui. */
  const find = <T>(
    items: readonly T[],
    shownName: (item: T) => string,
    otherNames: (item: T) => readonly string[],
    compare: (a: T, b: T) => number,
  ): readonly T[] => {
    const starts = (item: T) => Number(normalizeAlias(shownName(item)).startsWith(wanted));
    return items
      .filter((item) =>
        [shownName(item), ...otherNames(item)].some((name) =>
          normalizeAlias(name).includes(wanted),
        ),
      )
      .toSorted((a, b) => starts(b) - starts(a) || compare(a, b))
      .slice(0, RESULTS_PER_KIND);
  };

  return {
    players: find(
      data.players,
      (player) => player.nickname,
      (player) => player.aliases,
      (a, b) => compareNames(a.nickname, b.nickname),
    ),
    teams: find(
      data.teams,
      (team) => team.name,
      (team) => [team.tag, ...team.formerNames],
      (a, b) => compareNames(a.name, b.name),
    ),
    editions: find(
      data.editions,
      (edition) => edition.name,
      () => [],
      (a, b) => b.date.localeCompare(a.date),
    ),
  };
}
