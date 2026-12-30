import type { Role } from '@arrakis/backend/domain';
import { Link, useSearchParams } from 'react-router-dom';
import { useLostFocus } from '../../shared/focus.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import { recapPath, type RecapData } from '../../shared/recap/recap.ts';
import { RecapPlayers, useNewcomerCountText } from '../../shared/recap/RecapParts.tsx';
import { todayInParis } from '../../shared/today.ts';

/** Combien de joueurs se voient d'abord dans chaque liste. */
const SHOWN_PLAYERS = 4;

/**
 * Le récap d'une publication de l'édition (ADR 0080) : celui que l'adresse désigne, sinon le
 * dernier. Une ligue en a un par publication : on passe de l'un à l'autre.
 */
export function EditionRecap({
  recaps,
  roleOf,
  hasProfile,
}: {
  /** Du plus récent au plus ancien, au moins un. */
  readonly recaps: readonly RecapData[];
  readonly roleOf: (playerId: string) => Role | null;
  readonly hasProfile: HasProfile;
}) {
  const [params] = useSearchParams();
  const asked = recaps.findIndex(({ publicationId }) => publicationId === params.get('recap'));
  const index = Math.max(0, asked);
  const recap = recaps[index];
  if (recap === undefined) return null;
  return (
    <div className="ev-recap">
      <RecapPlayers
        recap={recap}
        shown={SHOWN_PLAYERS}
        inModule
        roleOf={roleOf}
        hasProfile={hasProfile}
      />
      <NewcomerCount recap={recap} />
      {recaps.length > 1 && (
        <RecapPager
          recap={recap}
          number={recaps.length - index}
          total={recaps.length}
          older={recaps[index + 1]}
          newer={recaps[index - 1]}
        />
      )}
    </div>
  );
}

function NewcomerCount({ recap }: { readonly recap: RecapData }) {
  const text = useNewcomerCountText(recap);
  return text === null ? null : <p className="ev-recap-newcomers">{text}</p>;
}

/** Lequel est montré, et le lien vers celui d'avant et celui d'après. */
function RecapPager({
  recap,
  number,
  total,
  older,
  newer,
}: {
  readonly recap: RecapData;
  /** 1 pour le premier publié. */
  readonly number: number;
  readonly total: number;
  readonly older: RecapData | undefined;
  readonly newer: RecapData | undefined;
}) {
  const { t } = useI18n();
  // Au premier et au dernier récap, le lien cliqué disparaît.
  const position = useLostFocus<HTMLParagraphElement>(recap.publicationId);
  const writeDate = useDateText(todayInParis());
  const date = writeDate(todayInParis(new Date(recap.publishedAt)), {
    day: 'numeric',
    month: 'long',
  });
  return (
    <nav className="ev-recap-pager" aria-label={t('edition.recaps')}>
      <p ref={position} aria-live="polite">
        {t('edition.recap.position', { n: number, total, date })}
      </p>
      {/* `replace` : passer d'un récap à l'autre n'allonge pas l'historique du navigateur. */}
      {older && (
        <Link to={recapPath(older)} replace>
          {t('edition.recap.older')}
        </Link>
      )}
      {newer && (
        <Link to={recapPath(newer)} replace>
          {t('edition.recap.newer')}
        </Link>
      )}
    </nav>
  );
}
