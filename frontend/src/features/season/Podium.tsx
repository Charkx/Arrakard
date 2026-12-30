import { ROLES } from '@arrakis/backend/domain';
import { useCardDetailsIn } from '../../data/use-card-details-in.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerLink } from '../../shared/identity/PlayerLink.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import type { RankedPlayer, SeasonSummary } from './season.ts';
import { SeasonCard } from './SeasonCard.tsx';

/** La taille des cartes, du premier au troisième (celle de la maquette). */
const SCALES = [0.62, 0.52, 0.52] as const;

/** Les cartes des trois premiers d'une saison. */
export function Podium({
  label,
  ranked,
  season,
  teamColors,
}: {
  readonly label: string;
  readonly ranked: readonly RankedPlayer[];
  readonly season: SeasonSummary;
  readonly teamColors: readonly TeamWithColor[];
}) {
  const top3 = ranked.slice(0, 3);
  const detailsOf = useCardDetailsIn(
    { seasonId: season.seasonId, seasonClosed: season.closed },
    top3.map(({ player }) => player.playerId),
  );
  return (
    <ol className="lb-podium" aria-label={label}>
      {top3.map(({ player, rank }, index) => (
        <li key={player.playerId} className={`lb-place lb-place-${String(index + 1)}`}>
          <span className="lb-place-rank">{rank}</span>
          <SeasonCard
            player={player}
            season={season}
            teamColors={teamColors}
            details={detailsOf(player.playerId)}
            scale={SCALES[index] ?? SCALES[2]}
          />
        </li>
      ))}
    </ol>
  );
}

/** Le mieux noté de chaque rôle ; un rôle sans joueur classé ne paraît pas. */
export function RoleLeaders({ ranked }: { readonly ranked: readonly RankedPlayer[] }) {
  const { t } = useI18n();
  const leaders = ROLES.flatMap(
    (role) => ranked.find(({ player }) => player.role === role)?.player ?? [],
  );
  return (
    <Block>
      <ModuleTitle level={2}>{t('season.roleLeaders')}</ModuleTitle>
      <ul className="season-role-leaders" aria-label={t('season.roleLeaders')}>
        {leaders.map(({ playerId, nickname, tier, role, rating, archived }) => (
          <li key={playerId}>
            <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={role} />
            <div>
              <PlayerName nickname={nickname}>
                <PlayerLink playerId={playerId} nickname={nickname} hasProfile={() => !archived} />
              </PlayerName>
              <span className="season-role">{t(`lb.role.${role}`)}</span>
            </div>
            <span className="season-leader-rating">{rating}</span>
          </li>
        ))}
      </ul>
    </Block>
  );
}
