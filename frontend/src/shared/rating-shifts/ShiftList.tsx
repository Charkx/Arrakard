import { changesTier, ratingChange } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import { TierLabel } from '../identity/TierLabel.tsx';
import type { PlayerShift } from './rating-shifts.ts';
import './rating-shifts.css';

/** L'avant/après de chaque joueur, dans l'ordre reçu : une note de patch, ou une simulation. */
export function ShiftList({
  shifts,
  labelledBy,
}: {
  readonly shifts: readonly PlayerShift[];
  /** L'identifiant du titre qui nomme la liste. */
  readonly labelledBy: string;
}) {
  return (
    <ul className="shift-list" aria-labelledby={labelledBy}>
      {shifts.map((shift) => (
        <ShiftRow key={shift.playerId} shift={shift} />
      ))}
    </ul>
  );
}

function ShiftRow({ shift }: { readonly shift: PlayerShift }) {
  const { t } = useI18n();
  const { playerId, nickname, teamTag, ratingBefore, ratingAfter, tierAfter } = shift;
  const role = t(`lb.role.${shift.dominantRole}`);
  const gap = ratingChange(shift);
  const newTier = changesTier(shift) ? tierAfter : null;
  return (
    <li>
      <PlayerAvatar
        playerId={playerId}
        nickname={nickname}
        tier={tierAfter}
        role={shift.dominantRole}
      />
      <div className="shift-player">
        <PlayerName nickname={nickname}>
          <Link to={`/player/${playerId}`}>{nickname}</Link>
        </PlayerName>
        <span className="shift-place">{teamTag === null ? role : `${role} · ${teamTag}`}</span>
      </div>
      <div className="shift-ratings">
        <span className="shift-gap">
          <Rating when={t('patch.before')} rating={ratingBefore} className="shift-old" />
          <span aria-hidden="true">→</span>
          <Rating when={t('patch.after')} rating={ratingAfter} className="shift-new" />
          {gap !== null && <Gap gap={gap} />}
        </span>
        {newTier !== null && (
          <span>
            <span className="sr-only">{t('patch.newTier')} </span>
            <TierLabel tier={newTier} />
          </span>
        )}
      </div>
    </li>
  );
}

function Rating({
  when,
  rating,
  className,
}: {
  readonly when: string;
  readonly rating: number | null;
  readonly className: string;
}) {
  const { t } = useI18n();
  return (
    <span>
      <span className="sr-only">{when} </span>
      <span className={rating === null ? 'shift-unrated' : className}>
        {rating ?? t('patch.unrated')}
      </span>
    </span>
  );
}

/** L'écart signé et coloré ; un tiret quand la note ne bouge pas. */
function Gap({ gap }: { readonly gap: number }) {
  if (gap === 0) return <span className="shift-still">–</span>;
  return (
    <strong className={gap > 0 ? 'shift-up' : 'shift-down'}>
      {gap > 0 ? '+' : ''}
      {gap}
    </strong>
  );
}
