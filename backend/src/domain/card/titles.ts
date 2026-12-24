import { teamKey } from '../match/entry.ts';
import type { Role } from '../performance.ts';
import { totalsFrom } from '../stats/stats.ts';

/**
 * Le parcours d'un joueur (glossaire) : ce qui débloque ses titres. Les totaux
 * portent sur tous ses matchs publiés, la note sur la seule saison active.
 */
export interface Career {
  readonly games: number;
  readonly wins: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  /** Les rôles qu'il a joués. */
  readonly roles: readonly Role[];
  /** Les équipes où il a joué, équipes IH comprises. */
  readonly teams: readonly string[];
  /** Combien de fois il a été MVP de soirée. */
  readonly eventMvps: number;
  /** Sa note de la saison active ; null s'il n'y a pas joué, ou entre deux saisons. */
  readonly seasonRating: {
    readonly rating: number;
    readonly impact: number;
    readonly consistency: number;
    readonly clutch: number;
  } | null;
}

/** Ce que mesure la condition d'un titre. */
export type TitleStat =
  | 'games'
  | 'kda'
  | 'winrate'
  | 'eventMvps'
  | 'killsPerGame'
  | 'assistsPerGame'
  | 'deathsPerGame'
  | 'roles'
  | 'teams'
  | 'rating'
  | 'impact'
  | 'consistency'
  | 'clutch';

/** Un seuil à atteindre (`atLeast`) ou à ne pas dépasser (`atMost`). */
export type TitleRequirement =
  | { readonly stat: TitleStat; readonly atLeast: number }
  | { readonly stat: TitleStat; readonly atMost: number };

/** Les titres de la v1 et leurs seuils, par famille, du plus accessible au plus rare. */
const REQUIREMENTS = {
  // Présence
  rookie: [{ stat: 'games', atLeast: 1 }],
  regular: [{ stat: 'games', atLeast: 10 }],
  veteran: [{ stat: 'games', atLeast: 30 }],
  colossus: [{ stat: 'games', atLeast: 60 }],
  // Kills
  shadowblade: [{ stat: 'killsPerGame', atLeast: 5 }],
  duelist: [
    { stat: 'kda', atLeast: 3 },
    { stat: 'killsPerGame', atLeast: 4 },
  ],
  reaper: [{ stat: 'killsPerGame', atLeast: 7 }],
  // Assists
  architect: [{ stat: 'assistsPerGame', atLeast: 6 }],
  kingmaker: [{ stat: 'assistsPerGame', atLeast: 8 }],
  // Survie
  wall: [
    { stat: 'deathsPerGame', atMost: 2.5 },
    { stat: 'games', atLeast: 5 },
  ],
  untouchable: [
    { stat: 'deathsPerGame', atMost: 1.5 },
    { stat: 'games', atLeast: 10 },
  ],
  phantom: [
    { stat: 'killsPerGame', atLeast: 4 },
    { stat: 'deathsPerGame', atMost: 2 },
  ],
  // KDA
  hardcarry: [
    { stat: 'kda', atLeast: 4.5 },
    { stat: 'games', atLeast: 15 },
  ],
  ace: [{ stat: 'kda', atLeast: 6 }],
  // Sous-notes
  coldblood: [{ stat: 'clutch', atLeast: 80 }],
  closer: [{ stat: 'clutch', atLeast: 88 }],
  tempo: [{ stat: 'consistency', atLeast: 75 }],
  metronome: [{ stat: 'consistency', atLeast: 88 }],
  spearhead: [{ stat: 'impact', atLeast: 80 }],
  vanguard: [{ stat: 'impact', atLeast: 90 }],
  // Winrate
  ironwill: [
    { stat: 'winrate', atLeast: 55 },
    { stat: 'games', atLeast: 20 },
  ],
  champion: [{ stat: 'winrate', atLeast: 65 }],
  dominator: [{ stat: 'winrate', atLeast: 78 }],
  // MVP de soirée
  risingstar: [{ stat: 'eventMvps', atLeast: 1 }],
  allstar: [{ stat: 'eventMvps', atLeast: 5 }],
  // Note
  prodigy: [{ stat: 'rating', atLeast: 88 }],
  elite: [{ stat: 'rating', atLeast: 90 }],
  legend: [{ stat: 'rating', atLeast: 95 }],
  // Polyvalence
  nomad: [{ stat: 'teams', atLeast: 3 }],
  wildcard: [{ stat: 'roles', atLeast: 3 }],
} as const satisfies Readonly<Record<string, readonly TitleRequirement[]>>;

/** Titre (glossaire). */
export type CardTitle = keyof typeof REQUIREMENTS;

/** Tous les titres, avec leurs conditions. */
export const CARD_TITLES: readonly {
  readonly id: CardTitle;
  readonly requirements: readonly TitleRequirement[];
}[] = (Object.keys(REQUIREMENTS) as CardTitle[]).map((id) => ({
  id,
  requirements: REQUIREMENTS[id],
}));

/** Les titres dont le joueur remplit toutes les conditions, dans l'ordre de la liste. */
export function unlockedTitles(career: Career): CardTitle[] {
  const values = titleStats(career);
  const meets = (requirement: TitleRequirement): boolean => {
    const value = values[requirement.stat];
    if (value === null) return false;
    return 'atLeast' in requirement ? value >= requirement.atLeast : value <= requirement.atMost;
  };
  return CARD_TITLES.filter((title) => title.requirements.every(meets)).map((title) => title.id);
}

/** Chaque valeur mesurée ; null quand elle n'existe pas : ni moyenne sans partie, ni note sans saison. */
function titleStats(career: Career): Readonly<Record<TitleStat, number | null>> {
  const { games, seasonRating } = career;
  const { kda, winrate } = totalsFrom(career);
  const perGame = (total: number) => (games === 0 ? null : total / games);
  return {
    games,
    kda,
    winrate,
    eventMvps: career.eventMvps,
    killsPerGame: perGame(career.kills),
    assistsPerGame: perGame(career.assists),
    deathsPerGame: perGame(career.deaths),
    roles: new Set(career.roles).size,
    teams: new Set(career.teams.map(teamKey)).size,
    rating: seasonRating?.rating ?? null,
    impact: seasonRating?.impact ?? null,
    consistency: seasonRating?.consistency ?? null,
    clutch: seasonRating?.clutch ?? null,
  };
}
