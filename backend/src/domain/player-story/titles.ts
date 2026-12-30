import { editionWinner, type FinalGame } from '../edition/final.ts';
import { teamKey } from '../match/entry.ts';
import { compareStrings } from '../projection/played.ts';
import type { NamedPermanentTeam } from '../team/permanent.ts';
import { permanentTeamIn, type StoryEdition, type StoryGame } from './story.ts';

/** Un match publié d'une édition où le joueur a joué, avec ou sans lui. */
export interface TitleMatch extends FinalGame {
  readonly editionId: string;
}

/** Un titre gagné (glossaire) : l'édition d'où il vient. */
export interface PlayerTitle extends StoryEdition {
  /** L'équipe permanente avec qui il l'a gagné ; null avec une équipe d'un soir. */
  readonly teamTag: string | null;
}

/** Un événement externe déjà passé dont le joueur était un participant. */
export interface AttendedEdition extends StoryEdition {
  /** La victoire que l'admin déclare. */
  readonly arrakisWon: boolean;
}

/** De quoi trouver les titres d'un joueur. */
export interface TitleFacts {
  readonly games: readonly StoryGame[];
  /** Tous les matchs publiés de ces éditions : la finale peut se jouer sans lui. */
  readonly matches: readonly TitleMatch[];
  readonly attended?: readonly AttendedEdition[];
}

/** Les titres gagnés d'un joueur, du plus récent au premier. Leur règle est dans l'ADR 0081. */
export function playerTitles(
  { games, matches, attended = [] }: TitleFacts,
  teams: readonly NamedPermanentTeam[],
): PlayerTitle[] {
  const matchesOf = Map.groupBy(matches, ({ editionId }) => editionId);
  const played = [...Map.groupBy(games, ({ editionId }) => editionId)].flatMap(
    ([editionId, own]) => {
      const winner = editionWinner(matchesOf.get(editionId) ?? []);
      const game = own.find((g) => winner !== null && isPlayedFor(winner, g, teams));
      return game === undefined
        ? []
        : toTitle(game, permanentTeamIn(teams, game, game.team)?.tag ?? null);
    },
  );
  const external = attended
    .filter(({ arrakisWon }) => arrakisWon)
    .map((edition) => toTitle(edition, null));
  return [...played, ...external].sort(
    (a, b) =>
      compareStrings(b.editionDate, a.editionDate) || compareStrings(b.editionId, a.editionId),
  );
}

/**
 * Ce match a-t-il été joué pour cette équipe, écrite par son tag ou par son nom ? Le badge
 * « Champion » passe par `isSameTeam`, qui demande les anciens noms ; la page ne les lit pas, et ses
 * matchs portent déjà les noms actuels.
 */
function isPlayedFor(
  winner: string,
  game: StoryGame,
  teams: readonly NamedPermanentTeam[],
): boolean {
  if (teamKey(game.team) === teamKey(winner)) return true;
  const team = permanentTeamIn(teams, game, winner);
  return team !== undefined && permanentTeamIn(teams, game, game.team) === team;
}

const toTitle = (
  { editionId, editionType, editionDate, seasonId }: StoryEdition,
  teamTag: string | null,
): PlayerTitle => ({
  editionId,
  editionType,
  editionDate,
  seasonId,
  teamTag,
});
