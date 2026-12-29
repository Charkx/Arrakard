import { BADGE_KINDS, type BadgeKind } from '../badge/badge.ts';
import { countBy } from '../counting.ts';
import { editionWinner } from '../edition/final.ts';
import { isExternal } from '../edition/status.ts';
import type { EditionFact, EditionType, TeamFact } from '../facts.ts';
import { teamKey } from '../match/entry.ts';
import type { EventStandingRow } from '../standings/event-standings.ts';
import { computeTotals, type Totals } from '../stats/stats.ts';
import { isSameTeam } from '../team/rename.ts';
import { compareStrings, type Played } from './played.ts';
import type { EditionStandings } from './project.ts';

/** Un badge gagné par un joueur dans une édition : `count` fois, d'ordinaire une seule. */
export interface BadgeAward {
  readonly playerId: string;
  readonly kind: BadgeKind;
  readonly editionId: string;
  readonly count: number;
}

/** Un badge gagné une fois. */
type Win = Omit<BadgeAward, 'count'>;

/** Ce que les badges lisent d'une édition. */
interface EditionGames {
  readonly edition: EditionFact;
  /** Ses performances, dans l'ordre où elles ont été jouées. */
  readonly played: readonly Played[];
  /** Son classement de soirée ; vide sans match. */
  readonly standings: readonly EventStandingRow[];
}

/** Les seuils de la v1. */
const VETERAN_EDITIONS = 10;
const GLOBETROTTER_LANS = 3;
const SPECIALIST_GAMES = 5;
const CHAMELEON_ROLES = 3;
const STREAK_WINS = 3;
const PODIUM_PLACES = 3;
/** « Invaincu » et « Intraitable » demandent plus d'une partie. */
const SPOTLESS_MIN_GAMES = 2;

/** Les éditions où l'on se rend sur place, ou que l'admin range avec elles (règle v1). */
const isLan = (type: EditionType): boolean => type === 'lan' || isExternal(type);

/** Les seules éditions qui donnent les badges de soirée (règle v1). */
const COMPARED_EDITION_TYPES: readonly EditionType[] = ['inhouse', 'tournament'];

/** Les éditions dont la finale donne « Champion » (ADR 0073). */
const WON_BY_FINAL_TYPES: readonly EditionType[] = ['tournament', 'lan'];

/**
 * Les badges de tous les joueurs, par édition, puis dans l'ordre de `BADGE_KINDS`. Les
 * éditions arrivent de la plus ancienne à la plus récente. Une édition à venir compte ses
 * participants : le site écarte ses badges jusqu'au jour dit (`editionStatus`, ADR 0027).
 */
export function projectBadges(
  editions: readonly EditionFact[],
  played: readonly Played[],
  standings: readonly EditionStandings[],
  teams: readonly TeamFact[],
): BadgeAward[] {
  const playedIn = Map.groupBy(played, (p) => p.edition.id);
  const standingsOf = new Map(standings.map(({ editionId, rows }) => [editionId, rows]));
  const all = editions.map((edition): EditionGames => ({
    edition,
    played: playedIn.get(edition.id) ?? [],
    standings: standingsOf.get(edition.id) ?? [],
  }));
  const steps = played.map(({ fact, edition }) => ({ ...fact, editionId: edition.id }));

  const attendees = all.flatMap(attendeesOf);
  const lans = all.filter(({ edition }) => isLan(edition.type));
  const lanAttendees = lans.flatMap(attendeesOf);
  const wins: Win[] = [
    ...award('attendee', attendees),
    ...award('lan', lanAttendees),
    ...award(
      'champion',
      all.flatMap((games) => championsOf(games, teams)),
    ),
    ...award(
      'veteran',
      firstReached(attendees, (own) => own.length >= VETERAN_EDITIONS),
    ),
    ...award(
      'globetrotter',
      firstReached(lanAttendees, (own) => own.length >= GLOBETROTTER_LANS),
    ),
    ...award('specialist', firstReached(steps, hasSpecialty)),
    ...award('chameleon', firstReached(steps, hasManyRoles)),
    ...all.flatMap(matchBadges),
    ...all.filter(comparesPlayers).flatMap(editionBadges),
    ...backToBack(all),
  ];
  return countWins(wins, editions);
}

/** Un joueur, dans une édition. */
type Presence = Pick<Win, 'playerId' | 'editionId'>;

const award = (kind: BadgeKind, winners: readonly Presence[]): Win[] =>
  winners.map(({ playerId, editionId }) => ({ playerId, kind, editionId }));

/** Ceux qui ont joué l'édition, et ses participants saisis : chacun une fois. */
function attendeesOf({ edition, played }: EditionGames): Presence[] {
  const playerIds = new Set([
    ...played.map((p) => p.fact.playerId),
    ...(edition.participantIds ?? []),
  ]);
  return [...playerIds].map((playerId) => ({ playerId, editionId: edition.id }));
}

/** Ceux qui gagnent « Champion » dans cette édition (ADR 0073). */
function championsOf(games: EditionGames, teams: readonly TeamFact[]): Presence[] {
  const { edition, played } = games;
  if (isExternal(edition.type)) return edition.arrakisWon === true ? attendeesOf(games) : [];
  if (!WON_BY_FINAL_TYPES.includes(edition.type)) return [];
  const winner = editionWinner(played.map((p) => p.match));
  if (winner === null) return [];
  const isWinner = (team: string) =>
    teamKey(team) === teamKey(winner) || isSameTeam(teams, edition.type, [team, winner]);
  const champions = played.filter((p) => isWinner(p.fact.team));
  return [...new Set(champions.map((p) => p.fact.playerId))].map((playerId) => ({
    playerId,
    editionId: edition.id,
  }));
}

/**
 * Pour chaque joueur, l'étape où il remplit la condition pour la première fois. Les étapes
 * arrivent dans l'ordre du temps ; `isReached` lit toutes les siennes jusque-là.
 */
function firstReached<S extends Presence>(
  steps: readonly S[],
  isReached: (own: readonly S[]) => boolean,
): S[] {
  return [...Map.groupBy(steps, (step) => step.playerId).values()].flatMap(
    (own) => own.find((_, i) => isReached(own.slice(0, i + 1))) ?? [],
  );
}

/** Assez de parties sur un même champion. */
const hasSpecialty = (own: readonly { readonly champion: string }[]): boolean =>
  Math.max(...countBy(own.map((p) => p.champion)).values()) >= SPECIALIST_GAMES;

const hasManyRoles = (own: readonly { readonly role: string }[]): boolean =>
  new Set(own.map((p) => p.role)).size >= CHAMELEON_ROLES;

/** Les badges d'un match, dans toute édition : la finale, comptée une fois, et les MVP de match. */
function matchBadges({ edition, played }: EditionGames): Win[] {
  const matches = [...new Set(played.map((p) => p.match))];
  return inEdition(edition, {
    finalist: [
      ...new Set(played.filter((p) => p.match.isFinal === true).map((p) => p.fact.playerId)),
    ],
    matchMvp: matches.flatMap((m) => m.mvpPlayerId ?? []),
  });
}

const comparesPlayers = ({ edition, played }: EditionGames): boolean =>
  COMPARED_EDITION_TYPES.includes(edition.type) && played.length > 0;

/** Un joueur dans une édition : ses parties dans l'ordre, et leurs totaux. */
interface PlayerEdition {
  readonly playerId: string;
  readonly own: readonly Played[];
  readonly totals: Totals;
}

/** Les badges de soirée. Un « meilleur » récompense tous les joueurs à égalité. */
function editionBadges({ edition, played, standings }: EditionGames): Win[] {
  const players = [...Map.groupBy(played, (p) => p.fact.playerId)].map(
    ([playerId, own]): PlayerEdition => ({
      playerId,
      own,
      totals: computeTotals(own.map((p) => p.performance)),
    }),
  );
  const several = players.filter(({ totals }) => totals.games >= SPOTLESS_MIN_GAMES);

  const executioners = playersOf(highestAboveZero(players, ({ totals }) => totals.kills));
  const playmakers = playersOf(highestAboveZero(players, ({ totals }) => totals.assists));
  const fortresses = playersOf(highest(players, ({ totals }) => -totals.deaths));
  const bestGame = (valueOf: (p: Played) => number) => [
    ...new Set(gamePlayers(highestAboveZero(played, valueOf))),
  ];

  // Une durée à 0 n'est pas connue : ce match n'est ni le plus court, ni le plus long.
  const timed = played.filter((p) => p.match.durationSeconds > 0);
  const shortest = highest(timed, (p) => -p.match.durationSeconds);
  const longest = highest(timed, (p) => p.match.durationSeconds);

  return inEdition(edition, {
    // Sur toute la soirée.
    executioner: executioners,
    playmaker: playmakers,
    fortress: fortresses,
    tripleCrown: executioners.filter((id) => playmakers.includes(id) && fortresses.includes(id)),
    steady: playersOf(highest(players, meanKda)),
    workhorse: playersOf(highest(players, ({ totals }) => totals.games)),
    unbeaten: playersOf(several.filter(({ totals }) => totals.losses === 0)),
    untouchable: playersOf(several.filter(({ totals }) => totals.deaths === 0)),
    streak: playersOf(players.filter(hasStreak)),
    // Sur un seul match.
    surgeon: bestGame(gameKda),
    carnage: bestGame((p) => p.fact.kills),
    altruist: bestGame((p) => p.fact.assists),
    tycoon: bestGame((p) => p.performance.gpm),
    flawless: gamePlayers(
      played.filter(({ fact }) => fact.deaths === 0 && fact.kills + fact.assists > 0),
    ),
    blitz: gamePlayers(shortest.filter((p) => p.fact.result === 'win')),
    marathoner: gamePlayers(longest),
    // Au classement de soirée.
    eventMvp: edition.eventMvpPlayerId === undefined ? [] : [edition.eventMvpPlayerId],
    winner: winnersOf(standings),
    podium: topPlaces(standings, PODIUM_PLACES),
  });
}

/** Les vainqueurs de chaque In House qui avaient déjà gagné la précédente. */
function backToBack(all: readonly EditionGames[]): Win[] {
  const inhouses = all.filter((e) => e.edition.type === 'inhouse' && e.played.length > 0);
  return inhouses.flatMap(({ edition, standings }, i) => {
    const before = winnersOf(inhouses[i - 1]?.standings ?? []);
    return inEdition(edition, {
      backToBack: winnersOf(standings).filter((id) => before.includes(id)),
    });
  });
}

/** Les gagnants de chaque badge, dans cette édition ; un joueur cité deux fois gagne deux fois. */
const inEdition = (
  { id: editionId }: EditionFact,
  winners: Partial<Record<BadgeKind, readonly string[]>>,
): Win[] =>
  BADGE_KINDS.flatMap((kind) =>
    (winners[kind] ?? []).map((playerId) => ({ playerId, kind, editionId })),
  );

const gamePlayers = (games: readonly Played[]): string[] => games.map((p) => p.fact.playerId);

const playersOf = (list: readonly { readonly playerId: string }[]): string[] =>
  list.map(({ playerId }) => playerId);

/**
 * Les premières places d'une soirée, avec tous ceux qui ont autant de points que la dernière
 * d'entre elles : comme en v1, les kills ne départagent que le classement affiché.
 */
function topPlaces(standings: readonly EventStandingRow[], places: number): string[] {
  const last = standings.slice(0, places).at(-1);
  return last === undefined ? [] : playersOf(standings.filter((row) => row.points >= last.points));
}

const winnersOf = (standings: readonly EventStandingRow[]): string[] => topPlaces(standings, 1);

/** Tous ceux qui ont la plus grande valeur. */
function highest<T>(items: readonly T[], valueOf: (item: T) => number): T[] {
  const best = Math.max(...items.map(valueOf));
  return items.filter((item) => valueOf(item) === best);
}

/** De même, mais une valeur nulle ne gagne rien. */
const highestAboveZero = <T>(items: readonly T[], valueOf: (item: T) => number): T[] =>
  highest(
    items.filter((item) => valueOf(item) > 0),
    valueOf,
  );

/** Le KDA d'un seul match, arrondi au centième comme en v1. */
const gameKda = ({ performance }: Played): number => computeTotals([performance]).kda;

/**
 * La moyenne des KDA de chaque match : la règle de « Régularité » en v1, et la seule
 * exception au KDA sur les totaux (glossaire). Sommée en centièmes entiers, pour que deux
 * joueurs à égalité le restent.
 */
const meanKda = ({ own }: PlayerEdition): number =>
  own.reduce((total, p) => total + Math.round(gameKda(p) * 100), 0) / own.length;

/** Assez de victoires d'affilée dans la soirée. */
function hasStreak({ own }: PlayerEdition): boolean {
  let run = 0;
  return own.some(({ fact }) => {
    run = fact.result === 'win' ? run + 1 : 0;
    return run >= STREAK_WINS;
  });
}

/** Réunit les badges gagnés plusieurs fois dans une même édition, et les range. */
function countWins(wins: readonly Win[], editions: readonly EditionFact[]): BadgeAward[] {
  const winsIn = Map.groupBy(wins, (win) => win.editionId);
  return editions.flatMap(({ id: editionId }) =>
    BADGE_KINDS.flatMap((kind) => {
      const own = (winsIn.get(editionId) ?? []).filter((win) => win.kind === kind);
      return [...countBy(playersOf(own))]
        .map(([playerId, count]) => ({ playerId, kind, editionId, count }))
        .sort((a, b) => compareStrings(a.playerId, b.playerId));
    }),
  );
}
