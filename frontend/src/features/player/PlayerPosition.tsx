import {
  LEADERBOARD_MIN_GAMES,
  seasonPosition,
  type LeaderboardPlayer,
} from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { playerPath } from './player.ts';

/** Les joueurs de la saison en cours, ou d'une saison close. */
const loadRanked = async (
  source: DataSource,
  closedSeasonId: string | null,
): Promise<readonly LeaderboardPlayer[]> =>
  closedSeasonId === null
    ? (await source.loadLeaderboard()).entries
    : (await source.loadSeasonPage(closedSeasonId)).players;

/**
 * La position du joueur au classement. Elle se charge à part : si le classement
 * ne répond pas, le reste du profil s'affiche quand même.
 */
export function PlayerPosition({
  playerId,
  closedSeasonId,
}: {
  readonly playerId: string;
  /** Null : la saison en cours. */
  readonly closedSeasonId: string | null;
}) {
  const { t } = useI18n();
  const loaded = useLoaded(loadRanked, closedSeasonId);

  return (
    <LoadArea
      part
      quiet
      status={loaded.status}
      error={t('lb.error')}
      onRetry={loaded.retry}
      loading={<EmptyBlock size="small" />}
    >
      {loaded.status === 'ready' && (
        <Position entries={loaded.data} playerId={playerId} closedSeasonId={closedSeasonId} />
      )}
    </LoadArea>
  );
}

function Position({
  entries,
  playerId,
  closedSeasonId,
}: {
  readonly entries: readonly LeaderboardPlayer[];
  readonly playerId: string;
  readonly closedSeasonId: string | null;
}) {
  const { t } = useI18n();

  // Le rang, les voisins et la moyenne viennent du domaine ; la page les affiche.
  const position = seasonPosition(entries, playerId, { isClosed: closedSeasonId !== null });
  if (position === null) {
    return (
      <p className="pp-message">
        {t(closedSeasonId === null ? 'position.unranked' : 'position.unranked.closed', {
          n: LEADERBOARD_MIN_GAMES,
        })}
      </p>
    );
  }

  const above = entries.find((entry) => entry.playerId === position.aboveId);
  const below = entries.find((entry) => entry.playerId === position.belowId);
  return (
    <dl className="pp-standing">
      <Row label={t('position.rank')}>
        {position.rank} / {position.rankedCount}
      </Row>
      {above && (
        <Row label={t('position.above')}>
          <Neighbour player={above} closedSeasonId={closedSeasonId} />
        </Row>
      )}
      {below && (
        <Row label={t('position.below')}>
          <Neighbour player={below} closedSeasonId={closedSeasonId} />
        </Row>
      )}
      <Row label={t('position.tierAverage')}>{position.tierAverage}</Row>
    </dl>
  );
}

function Row({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Un voisin de classement : son lien reste dans la saison du classement. */
function Neighbour({
  player,
  closedSeasonId,
}: {
  readonly player: LeaderboardPlayer;
  readonly closedSeasonId: string | null;
}) {
  return (
    <>
      <PlayerName nickname={player.nickname}>
        {/* Un joueur archivé n'a plus de page. */}
        {player.archived ? (
          player.nickname
        ) : (
          <Link to={playerPath(player.playerId, closedSeasonId)}>{player.nickname}</Link>
        )}
      </PlayerName>
      <span className="pp-neighbour-rating">· {player.rating}</span>
    </>
  );
}
