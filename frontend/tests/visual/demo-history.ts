import { playerTitles } from '@arrakis/backend/domain';
import type { EditionMatch, EditionPageData, MatchPlayer } from '#src/features/edition/edition.ts';
import {
  playerHistory,
  type HistorySeries,
  type OpenedGame,
} from '#src/features/player/history.ts';
import type { PlayedMatch, PlayerPageData, PlayerStory } from '#src/features/player/player.ts';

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

type Editions = Readonly<Record<string, EditionPageData>>;

/** Les parties d'un joueur, tirées des éditions inventées : sa page et son historique s'accordent. */
export const demoMatches = (editions: Editions, playerId: string): PlayedMatch[] =>
  Object.values(editions).flatMap(({ edition, matches }) =>
    matches.flatMap((match): PlayedMatch[] => {
      const sides = match.lines.flatMap(({ role, a, b }) => [
        { role, player: a, team: match.teamA },
        { role, player: b, team: match.teamB },
      ]);
      const own = sides.find(({ player }) => player?.playerId === playerId);
      if (!own?.player) return [];
      const { champion, kills, deaths, assists, gold } = own.player;
      return [
        {
          matchId: match.matchId,
          matchNumber: match.matchNumber,
          matchday: match.matchday,
          role: own.role,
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
          gold: gold ?? 0,
        },
      ];
    }),
  );

/** Ses titres, et les dix joueurs de chaque match inventé. */
export const demoStory = (
  editions: Editions,
  { matches: games, teams, badges = [] }: Pick<PlayerPageData, 'matches' | 'teams' | 'badges'>,
): PlayerStory => ({
  titles: playerTitles(
    {
      games,
      matches: Object.entries(editions).flatMap(([editionId, { matches }]) =>
        matches.map((match) => ({ ...match, editionId })),
      ),
      attended: badges
        .filter(({ editionType }) => editionType === 'external_lan')
        .map((badge) => ({ ...badge, arrakisWon: badge.kind === 'champion' })),
    },
    teams,
  ).map(({ editionId, seasonId, teamTag }) => ({
    editionId,
    seasonId,
    teamTag,
    name: [...games, ...badges].find((source) => source.editionId === editionId)?.editionName ?? '',
  })),
  lineups: Object.values(editions).flatMap(({ matches }) =>
    matches.flatMap(({ matchId, teamA, teamB, winnerTeam, lines }) =>
      lines.flatMap(({ role, a, b }) =>
        (['A', 'B'] as const).flatMap((side) => {
          const player = side === 'A' ? a : b;
          if (player === null) return [];
          const { playerId, nickname } = player;
          const hasWon = (side === 'A') === (winnerTeam === teamA);
          const team = side === 'A' ? teamA : teamB;
          return { matchId, side, playerId, nickname, team, role, result: hasWon ? 'win' : 'loss' };
        }),
      ),
    ),
  ),
});

/** L'historique d'un joueur, tiré des éditions inventées : ses liens y mènent vraiment. */
export function demoHistory(editions: Editions, playerId: string): HistorySeries[] {
  return playerHistory(
    demoMatches(editions, playerId),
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
