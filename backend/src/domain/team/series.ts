import type { EditionType } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';
import { toSeries, type PlayedSeries, type SeriesGame } from '../series/series.ts';
import { permanentTeam, type NamedPermanentTeam } from './permanent.ts';

/** Un match publié d'une ligue ou d'un tournoi ; ses équipes y sont écrites par leur tag ou leur nom actuel. */
export interface TeamGame extends SeriesGame {
  readonly isFinal: boolean;
  readonly editionId: string;
  readonly editionType: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
}

/** Une série vue par une équipe permanente : elle vient toujours la première dans `teams`. */
export interface TeamSeries<G extends TeamGame = TeamGame> extends PlayedSeries<G> {
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
}

/** Les séries d'une équipe (ADR 0074), de la plus récente à la première. */
export function teamSeries<G extends TeamGame>(
  team: NamedPermanentTeam,
  games: readonly G[],
  teams: readonly NamedPermanentTeam[],
): TeamSeries<G>[] {
  /** Le tag est unique : une équipe écrite par son nom puis par son tag reste la même. */
  const tagOf = (text: string) => permanentTeam(teams, text)?.tag ?? text;
  const own = games.flatMap((game): G[] => {
    const [a, b] = [tagOf(game.teams[0]), tagOf(game.teams[1])];
    if (a !== team.tag && b !== team.tag) return [];
    const matchup = a === team.tag ? ([a, b] as const) : ([b, a] as const);
    return [{ ...game, teams: matchup, winnerTeam: tagOf(game.winnerTeam) }];
  });
  return [...Map.groupBy(own, ({ editionId }) => editionId).values()]
    .flatMap((played) => {
      const [edition] = played;
      if (edition === undefined) return [];
      const { editionId, editionType, editionDate } = edition;
      return toSeries(editionType, played)
        .toReversed()
        .map((series) => ({ ...series, editionId, editionDate }));
    })
    .sort(
      (a, b) =>
        compareStrings(b.editionDate, a.editionDate) || compareStrings(b.editionId, a.editionId),
    );
}
