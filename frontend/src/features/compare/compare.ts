import {
  comparePlayers,
  playerTitles,
  seasonTeam,
  sharedGames,
  shownBadges,
  shownCustomization,
  type ComparedPlayer,
  type LineupLine,
  type PlayerComparison,
  type SharedGames,
  type TitleMatch,
} from '@arrakis/backend/domain';
import type { DataSource } from '../../data/data-source.ts';
import type { PlayerCardProps } from '../../shared/components/PlayerCard.tsx';
import { initialsOf } from '../../shared/identity/initials.ts';

/** Une ligne d'un match des éditions de deux joueurs : de quoi trouver titres et rencontres. */
export type ComparedMatch = TitleMatch & LineupLine;

/** Un joueur tel que le lit sa page. */
type PlayerPage = Extract<
  Awaited<ReturnType<DataSource['loadPlayer']>>,
  { readonly profile: unknown }
>;

/** Une des deux places de la page. */
export type Place =
  | { readonly status: 'empty' | 'notFound' | 'samePlayer' }
  | { readonly status: 'chosen'; readonly player: PlayerPage };

export interface ComparisonPageData {
  readonly places: readonly [Place, Place];
  /** Null tant qu'il n'y a pas deux joueurs différents. */
  readonly result: { readonly comparison: PlayerComparison; readonly shared: SharedGames } | null;
}

const EMPTY: Place = { status: 'empty' };

/** L'adresse d'une comparaison tient en un seul texte : `useLoaded` relit quand il change. */
export async function loadComparison(
  source: DataSource,
  address: string,
): Promise<ComparisonPageData> {
  const [a = '', b = ''] = address.split('/');
  const [first, second] = await Promise.all([loadPlace(source, a), loadPlace(source, b)]);
  if (first.status !== 'chosen' || second.status !== 'chosen') {
    return { places: [first, second], result: null };
  }
  const players = [first.player, second.player] as const;
  const ids = [players[0].profile.playerId, players[1].profile.playerId] as const;
  // Aussi le cas d'un joueur et de son ancien profil, fusionné dans le sien.
  if (ids[0] === ids[1]) return { places: [first, { status: 'samePlayer' }], result: null };

  const editionIds = new Set(players.flatMap(({ matches }) => matches.map((m) => m.editionId)));
  const matches = await source.loadComparedMatches([...editionIds], ids);
  return {
    places: [first, second],
    result: {
      comparison: comparePlayers([
        toCompared(players[0], matches),
        toCompared(players[1], matches),
      ]),
      shared: sharedGames(matches, ids),
    },
  };
}

/** Un joueur fusionné mène au joueur conservé (ADR 0034) ; un archivé n'a plus de page. */
async function loadPlace(source: DataSource, playerId: string): Promise<Place> {
  if (playerId === '') return EMPTY;
  const asked = await source.loadPlayer(playerId);
  const player =
    asked !== null && 'mergedInto' in asked ? await source.loadPlayer(asked.mergedInto) : asked;
  return player === null || 'mergedInto' in player
    ? { status: 'notFound' }
    : { status: 'chosen', player };
}

/** Sa note de la dernière saison où il en a une, et tout le reste sur sa carrière (ADR 0085). */
function toCompared(
  { seasons, matches: games, teams, badges = [] }: PlayerPage,
  matches: readonly ComparedMatch[],
): ComparedPlayer {
  const played = new Set(games.map(({ editionId }) => editionId));
  // Un événement externe n'a pas de match : seul son badge « Champion » dit qu'il est gagné.
  const attended = badges
    .filter(({ kind, editionId }) => kind === 'champion' && !played.has(editionId))
    .map((badge) => ({ ...badge, editionType: 'external_event' as const, arrakisWon: true }));
  return {
    rating: seasons[0]?.rating ?? null,
    games,
    titles: playerTitles({ games, matches, attended }, teams).length,
  };
}

/** Sa carte de la dernière saison où il a une note ; null s'il n'en a jamais eu. */
export function lastCard({
  profile,
  seasons,
  matches,
  teams,
  customization,
  badges,
}: PlayerPage): PlayerCardProps | null {
  const [last] = seasons;
  if (last === undefined) return null;
  const { seasonId, name, rating } = last;
  const { playerId, nickname, teamTag, teamName, teamId, teamColor } = profile;
  const isCurrent = seasonId === profile.seasonId;
  const games = matches.filter((match) => match.seasonId === seasonId);
  const currentTeam =
    teamTag === null
      ? null
      : { id: teamId, tag: teamTag, name: teamName ?? teamTag, color: teamColor };
  return {
    playerId,
    nickname,
    initials: initialsOf(nickname),
    rating: rating.rating,
    tier: rating.tier,
    team: isCurrent ? currentTeam : seasonTeam({ isActive: false, games }, null, teams),
    season: name,
    role: rating.role,
    impact: rating.impact,
    consistency: rating.consistency,
    clutch: rating.clutch,
    games: rating.games,
    champions: rating.topChampions,
    badges:
      badges && shownBadges(badges, seasonId, isCurrent ? customization?.chosenBadges : undefined),
    // Le titre et le fond d'une ancienne carte ne sont pas gardés (ADR 0081).
    ...(isCurrent && customization && shownCustomization(customization.look, customization.career)),
  };
}
