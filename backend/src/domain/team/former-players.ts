import { countBy, mostFrequent } from '../counting.ts';
import type { PerformanceFact } from '../facts.ts';
import type { TeamMatchFact } from '../match/head-to-head.ts';
import type { Role } from '../performance.ts';
import { compareStrings } from '../projection/played.ts';
import { playedForTeam } from './own-players.ts';

/** Un match publié de ligue ou de tournoi, vu par l'équipe, et sa saison. */
export interface TeamSeasonMatch extends Pick<
  TeamMatchFact,
  'matchId' | 'matchNumber' | 'editionId' | 'editionDate' | 'won'
> {
  /** Null hors saison. */
  readonly seasonId: string | null;
}

/** De quoi trouver les anciens joueurs d'une équipe. */
export interface FormerPlayerFacts {
  readonly games: readonly TeamSeasonMatch[];
  /** Les dix joueurs de chacun de ces matchs. */
  readonly performances: readonly Pick<
    PerformanceFact,
    'matchId' | 'playerId' | 'role' | 'result'
  >[];
  /**
   * Son roster affiché : coachs et remplaçants compris, mais sans les joueurs archivés, même si leur
   * passage dure encore. La page les masque du roster : ils sont donc d'anciens joueurs.
   */
  readonly rosterIds: readonly string[];
}

/** Un ancien joueur (glossaire). */
export interface FormerPlayer {
  readonly playerId: string;
  /** Celui qu'il a le plus joué pour l'équipe ; à égalité, le dernier. */
  readonly role: Role;
  /** Ses parties pour l'équipe. */
  readonly games: number;
  /** Celles où il a joué pour elle, de la plus récente à la première ; null hors saison. */
  readonly seasonIds: readonly (string | null)[];
}

/** Les anciens joueurs d'une équipe. Leurs règles sont dans l'ADR 0082. */
export function formerPlayers({
  games,
  performances,
  rosterIds,
}: FormerPlayerFacts): FormerPlayer[] {
  const gameById = new Map(games.map((game) => [game.matchId, game]));
  const own = performances
    .flatMap(({ matchId, playerId, role, result }) => {
      const game = gameById.get(matchId);
      if (game === undefined || !playedForTeam(game, { result })) return [];
      return rosterIds.includes(playerId) ? [] : [{ game, playerId, role }];
    })
    .sort(({ game: a }, { game: b }) => compareLatestGameFirst(a, b));
  return [...Map.groupBy(own, ({ playerId }) => playerId)]
    .map(([playerId, played]) => ({
      lastPlayedOn: played[0]?.game.editionDate ?? '',
      player: {
        playerId,
        role: mostFrequent(countBy(played.map(({ role }) => role))),
        games: played.length,
        seasonIds: [...new Set(played.map(({ game }) => game.seasonId))],
      },
    }))
    .sort(
      (a, b) =>
        compareStrings(b.lastPlayedOn, a.lastPlayedOn) ||
        b.player.games - a.player.games ||
        compareStrings(a.player.playerId, b.player.playerId),
    )
    .map(({ player }) => player);
}

/** Un match n'a pas de date : il suit son édition (à date égale, son identifiant), puis son numéro. */
const compareLatestGameFirst = (a: TeamSeasonMatch, b: TeamSeasonMatch): number =>
  compareStrings(b.editionDate, a.editionDate) ||
  compareStrings(b.editionId, a.editionId) ||
  b.matchNumber - a.matchNumber;
