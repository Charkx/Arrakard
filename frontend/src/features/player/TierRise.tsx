import type { Tier } from '@arrakis/backend/domain';
import { Button } from '../../shared/components/Button.tsx';
import { PlayerCard, type PlayerCardProps } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import type { SeenTier, TierRise } from './tier-rise.ts';

/**
 * La carte du profil. Pendant une montée de palier, l'ancienne carte la recouvre, et la
 * nouvelle la remplace de bas en haut. L'ancienne est un décor : ni lue, ni atteinte au clavier.
 */
export function RisingCard({
  card,
  rise,
  oldLook,
}: {
  readonly card: PlayerCardProps;
  readonly rise: TierRise | null;
  /** Le titre et le fond que l'ancien palier permettait. */
  readonly oldLook: Pick<PlayerCardProps, 'title' | 'background'>;
}) {
  const showsOldCard = rise?.showsOldCard === true;
  // Sans ancienne carte, rien ne doit découper la nouvelle : elle se voit en entier.
  const state = showsOldCard ? (rise.isPlaying ? ' is-behind is-playing' : ' is-behind') : '';
  return (
    <div className={`pp-rising${state}`}>
      <div className="pp-rising-new">
        <PlayerCard {...card} />
      </div>
      {showsOldCard && (
        <>
          <div className="pp-rising-old" aria-hidden="true" inert>
            <PlayerCard {...card} {...oldLook} tier={rise.from.tier} rating={rise.from.rating} />
          </div>
          <div className={`pp-rising-line ak-tier--${card.tier}`} />
        </>
      )}
    </div>
  );
}

/** « Tu passes Or ». Sa place est gardée dès le début : rien ne saute quand le texte arrive. */
export function TierRiseMessage({
  from,
  tier,
  rating,
  isAnnounced,
  onClose,
}: {
  readonly from: SeenTier;
  readonly tier: Tier;
  readonly rating: number;
  readonly isAnnounced: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useI18n();
  const text = (
    <>
      <p className="pp-rise-title">
        {t('tierRise.title')} <TierLabel tier={tier} />
      </p>
      <p>{t('tierRise.rating', { from: from.rating, to: rating })}</p>
    </>
  );
  return (
    <div className={isAnnounced ? 'pp-rise' : 'pp-rise is-awaited'}>
      <div>
        <div role="status">{isAnnounced && text}</div>
        {!isAnnounced && <div aria-hidden="true">{text}</div>}
      </div>
      <Button variant="quiet" onClick={onClose}>
        {t('tierRise.close')}
      </Button>
    </div>
  );
}
