import type { EditionMatch, EditionPageData, MatchPlayer } from '#src/features/edition/edition.ts';
import {
  playerHistory,
  type HistoryPerformance,
  type HistorySeries,
  type OpenedGame,
} from '#src/features/player/history.ts';

/**
 * Les mêmes matchs servent à plusieurs éditions inventées : ici, chacun a son identifiant, des
 * champions et un K/D/A qui changent d'une partie à l'autre. `renamed` met un joueur à la place
 * d'un autre.
 */
export function ownMatches(
  editionId: string,
  matches: readonly EditionMatch[],
  renamed: Readonly<Record<string, Pick<MatchPlayer, 'playerId' | 'nickname'>>> = {},
): EditionMatch[] {
  const champions = matches[0]?.lines.flatMap(({ a }) => a?.champion ?? []) ?? [];
  return matches.map((match) => {
    const vary = (player: MatchPlayer | null, line: number) =>
      player && {
        ...player,
        ...renamed[player.nickname],
        champion: champions[(line + (match.matchNumber % 3)) % champions.length] ?? player.champion,
        deaths: 1 + ((match.matchNumber * 2 + line) % 6),
      };
    return {
      ...match,
      matchId: `${editionId}-${match.matchId}`,
      lines: match.lines.map(({ role, a, b }, line) => ({
        role,
        a: vary(a, line),
        b: vary(b, line),
      })),
    };
  });
}

/** L'historique d'un joueur, tiré des éditions inventées : ses liens y mènent vraiment. */
export function demoHistory(
  editions: Readonly<Record<string, EditionPageData>>,
  playerId: string,
): HistorySeries[] {
  const played = Object.values(editions).flatMap(({ edition, matches }) =>
    matches.flatMap((match): HistoryPerformance[] => {
      const sides = match.lines.flatMap(({ a, b }) => [
        { player: a, team: match.teamA },
        { player: b, team: match.teamB },
      ]);
      const own = sides.find(({ player }) => player?.playerId === playerId);
      if (!own?.player) return [];
      const { champion, kills, deaths, assists } = own.player;
      return [
        {
          matchId: match.matchId,
          editionId: edition.editionId,
          editionName: edition.name,
          editionType: edition.type,
          editionDate: edition.date,
          seasonId: edition.seasonId,
          durationSeconds: match.durationSeconds,
          team: own.team,
          result: own.team === match.winnerTeam ? 'win' : 'loss',
          champion,
          kills,
          deaths,
          assists,
        },
      ];
    }),
  );
  return playerHistory(
    played,
    Object.entries(editions).flatMap(([editionId, { matches }]) =>
      matches.map((match) => ({ ...match, editionId })),
    ),
    editions['e-2']?.teamColors ?? [],
  );
}

/** Les dix joueurs de chaque match inventé. */
export const demoGames = (
  editions: Readonly<Record<string, EditionPageData>>,
): Record<string, OpenedGame> =>
  Object.fromEntries(
    Object.values(editions).flatMap(({ matches, cards }) =>
      matches.map((match) => [
        match.matchId,
        { players: match, tiers: new Map(cards?.map((card) => [card.playerId, card.tier])) },
      ]),
    ),
  );
