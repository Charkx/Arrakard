import { CardLink, SmallCard } from '../../shared/player-cards/CardTile.tsx';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import { cardTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { SeasonPlayer, SeasonSummary } from './season.ts';

/** La carte d'un joueur dans une saison ; elle mène à sa page, sauf s'il est archivé. */
export function SeasonCard({
  player,
  season,
  teamColors,
  details,
  scale,
}: {
  readonly player: SeasonPlayer;
  readonly season: SeasonSummary;
  readonly teamColors: readonly TeamWithColor[];
  readonly details: CardDetails | undefined;
  readonly scale?: number;
}) {
  const Card = player.archived ? SmallCard : CardLink;
  return (
    <Card
      player={player}
      card={player}
      team={cardTeam(teamColors, player.teamTag)}
      season={season.name}
      details={details}
      scale={scale}
    />
  );
}
