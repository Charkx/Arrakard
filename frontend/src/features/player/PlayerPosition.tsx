import {
  LEADERBOARD_MIN_GAMES,
  leaderboardPosition,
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

/** Les joueurs de la saison en cours, ou d'une saison close. */
const loadRanked = async (source: DataSource, closedSeasonId: string | null) =>
  closedSeasonId === null
    ? (await source.loadLeaderboard()).entries
    : (await source.loadAlbum(closedSeasonId)).players;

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
        <Position entries={loaded.data} playerId={playerId} isClosed={closedSeasonId !== null} />
      )}
    </LoadArea>
  );
}

function Position({
  entries,
  playerId,
  isClosed,
}: {
  readonly entries: readonly LeaderboardPlayer[];
  readonly playerId: string;
  readonly isClosed: boolean;
}) {
  const { t } = useI18n();

  // Le rang, les voisins et la moyenne viennent du domaine ; la page les affiche.
  const position = leaderboardPosition(entries, playerId);
  if (position === null) {
    return (
      <p className="pp-message">
        {t(isClosed ? 'position.unranked.closed' : 'position.unranked', {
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
          <Neighbour player={above} />
        </Row>
      )}
      {below && (
        <Row label={t('position.below')}>
          <Neighbour player={below} />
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

function Neighbour({ player }: { readonly player: LeaderboardPlayer }) {
  return (
    <>
      <PlayerName nickname={player.nickname}>
        <Link to={`/player/${player.playerId}`}>{player.nickname}</Link>
      </PlayerName>
      <span className="pp-neighbour-rating">· {player.rating}</span>
    </>
  );
}
