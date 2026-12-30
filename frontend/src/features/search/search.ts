import {
  compareNames,
  matchesSearch,
  searchKey,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';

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

/** Les résultats d'une sorte : les premiers, et le nombre de ceux qui ne se montrent pas. */
export interface Found<T> {
  readonly shown: readonly T[];
  readonly hiddenCount: number;
}

export interface QuickSearchResults {
  readonly players: Found<SearchablePlayer>;
  readonly teams: Found<SearchableTeam>;
  readonly editions: Found<SearchableEdition>;
}

const NOTHING: Found<never> = { shown: [], hiddenCount: 0 };

/** Au-delà, mieux vaut taper une lettre de plus. */
const RESULTS_PER_KIND = 6;

/** Ce qui porte ce texte dans un de ses noms (glossaire : « Recherche rapide »). */
export function quickSearch(data: QuickSearchData, query: string): QuickSearchResults {
  const wanted = searchKey(query);
  if (wanted === '') return { players: NOTHING, teams: NOTHING, editions: NOTHING };

  /** 1 si le nom affiché commence par le texte : il passe devant ceux qui le portent ailleurs. */
  const starts = (name: string) => Number(searchKey(name).startsWith(wanted));
  const find = <T>(
    items: readonly T[],
    namesOf: (item: T) => readonly string[],
    rankOf: (item: T) => number,
    compare: (a: T, b: T) => number,
  ): Found<T> => {
    const all = items
      .filter((item) => matchesSearch(query, namesOf(item)))
      .toSorted((a, b) => rankOf(b) - rankOf(a) || compare(a, b));
    const shown = all.slice(0, RESULTS_PER_KIND);
    return { shown, hiddenCount: all.length - shown.length };
  };

  return {
    players: find(
      data.players,
      ({ nickname, aliases }) => [nickname, ...aliases],
      ({ nickname }) => starts(nickname),
      (a, b) => compareNames(a.nickname, b.nickname),
    ),
    teams: find(
      data.teams,
      ({ name, tag, formerNames }) => [name, tag, ...formerNames],
      // Une équipe se nomme par son tag : tapé en entier, il la désigne.
      ({ name, tag }) => (searchKey(tag) === wanted ? 2 : starts(name)),
      (a, b) => compareNames(a.name, b.name),
    ),
    editions: find(
      data.editions,
      ({ name }) => [name],
      ({ name }) => starts(name),
      (a, b) => b.date.localeCompare(a.date),
    ),
  };
}
