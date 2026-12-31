import {
  comparePlayers,
  seasonTeam,
  sharedGames,
  shownBadges,
  shownCustomization,
  type ComparedPlayer,
  type PlayerComparison,
  type Role,
  type SharedGames,
} from '@arrakis/backend/domain';
import type { DataSource } from '../../data/data-source.ts';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import type { CardTeam } from '../../shared/identity/team-colors.ts';
import { wonBadgesOf } from '../../shared/identity/won-badges.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';

/** Un joueur tel que le lit sa page. */
type ReadPlayer = Extract<
  Awaited<ReturnType<DataSource['loadPlayer']>>,
  { readonly profile: unknown }
>;

/** Avec ses titres et les dix joueurs de ses matchs : la comparaison ne s'en passe pas. */
type ComparablePlayer = ReadPlayer & { readonly story: NonNullable<ReadPlayer['story']> };

/** Une des deux places de la page. */
export type Place =
  | { readonly status: 'empty' | 'notFound' | 'samePlayer' }
  | { readonly status: 'chosen'; readonly player: ComparablePlayer };

export interface Comparison {
  readonly comparison: PlayerComparison;
  readonly shared: SharedGames;
}

/**
 * Lit le joueur d'une place. Un joueur fusionné mène au joueur conservé (ADR 0034) ; un archivé n'a
 * plus de page. Échoue si ses matchs manquent : la comparaison compterait zéro (ADR 0085).
 */
export async function loadPlace(source: DataSource, playerId: string): Promise<Place> {
  if (playerId === '') return { status: 'empty' };
  const asked = await source.loadPlayer(playerId);
  const player =
    asked !== null && 'mergedInto' in asked ? await source.loadPlayer(asked.mergedInto) : asked;
  if (player === null || 'mergedInto' in player) return { status: 'notFound' };
  const { story } = player;
  if (story === undefined) throw new Error('Les matchs du joueur n’ont pas pu être lus.');
  return { status: 'chosen', player: { ...player, story } };
}

/** La seconde place, une fois la première connue : un joueur ne se compare pas à lui-même. */
export const besides = (first: Place | undefined, second: Place): Place =>
  first?.status === 'chosen' &&
  second.status === 'chosen' &&
  first.player.profile.playerId === second.player.profile.playerId
    ? { status: 'samePlayer' }
    : second;

/** Null tant qu'il n'y a pas deux joueurs. */
export function compare(first: Place, second: Place): Comparison | null {
  if (first.status !== 'chosen' || second.status !== 'chosen') return null;
  const [a, b] = [first.player, second.player];
  return {
    comparison: comparePlayers([toCompared(a), toCompared(b)]),
    // Une partie commune est dans les matchs de l'un comme de l'autre.
    shared: sharedGames(a.story.lineups, [a.profile.playerId, b.profile.playerId]),
  };
}

/** Sa note de la dernière saison où il en a une, et tout le reste sur sa carrière (ADR 0085). */
const toCompared = (player: ComparablePlayer): ComparedPlayer => ({
  rating: player.seasons[0]?.rating ?? null,
  games: player.matches,
  // Sans ses badges, il manquerait les titres des événements externes.
  titles: wonBadgesOf(player) === undefined ? null : player.story.titles.length,
});

/** Une carte, comme la montre un lien vers son joueur. */
export interface LastCard {
  readonly card: ShownCard & { readonly role: Role };
  readonly team: CardTeam | null;
  readonly season: string;
  readonly details: CardDetails;
}

/** Sa carte de la dernière saison où il a une note ; null s'il n'en a jamais eu. */
export function lastCard(player: ComparablePlayer): LastCard | null {
  const { profile, seasons, matches, teams, customization } = player;
  const [last] = seasons;
  if (last === undefined) return null;
  const { seasonId, name, rating } = last;
  const { teamTag, teamName, teamId, teamColor } = profile;
  const isCurrent = seasonId === profile.seasonId;
  const games = matches.filter((match) => match.seasonId === seasonId);
  const currentTeam =
    teamTag === null
      ? null
      : { id: teamId, tag: teamTag, name: teamName ?? teamTag, color: teamColor };
  const badges = wonBadgesOf(player);
  return {
    card: rating,
    team: isCurrent ? currentTeam : seasonTeam({ isActive: false, games }, null, teams),
    season: name,
    details: {
      champions: rating.topChampions,
      badges:
        badges &&
        shownBadges(badges, seasonId, isCurrent ? customization?.chosenBadges : undefined),
      // Le titre et le fond d'une ancienne carte ne sont pas gardés (ADR 0081).
      ...(isCurrent &&
        customization &&
        shownCustomization(customization.look, customization.career)),
    },
  };
}
