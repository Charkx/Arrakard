import { Link } from 'react-router-dom';
import type { Loaded } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  desiredRoleKey,
  sortRegistered,
  type RegisteredPlayer,
} from '../../shared/registration/registration.ts';

/** Les inscrits d'une édition, comptés sur sa capacité si elle en a une. Rien tant que la base en ligne n'a pas la vue. */
export function Registered({
  registered,
  capacity,
}: {
  readonly registered: Loaded<readonly RegisteredPlayer[] | null>;
  readonly capacity: number | null;
}) {
  const { t } = useI18n();
  if (registered.status === 'loading') return null;
  if (registered.status === 'error') {
    return <p className="ev-registered-note">{t('registration.list.error')}</p>;
  }
  if (registered.data === null) return null;
  const players = sortRegistered(registered.data);
  const n = players.length;

  return (
    <section>
      <SectionTitle>
        {capacity === null
          ? t('registration.list.title', { n })
          : t('registration.list.titleOf', { n, capacity })}
      </SectionTitle>
      {n === 0 ? (
        <p className="ev-registered-note">{t('registration.list.empty')}</p>
      ) : (
        <ul className="ev-registered" aria-label={t('registration.list.label')}>
          {players.map((player, i) => (
            // Sans carte, rien n'est unique : deux comptes Discord peuvent porter le même nom.
            <RegisteredRow key={player.playerId ?? `sans carte ${String(i)}`} player={player} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RegisteredRow({
  player: { playerId, nickname, role, rating, tier, teamTag },
}: {
  readonly player: RegisteredPlayer;
}) {
  const { t } = useI18n();
  return (
    <li className={`ev-registrant ev-registrant--${tier ?? 'unrated'}`}>
      <PlayerAvatar nickname={nickname} tier={tier} />
      <div className="ev-registrant-text">
        <span data-part="name">
          <PlayerName nickname={nickname}>
            {playerId === null ? nickname : <Link to={`/player/${playerId}`}>{nickname}</Link>}
          </PlayerName>
        </span>
        <span data-part="role" className="ev-registrant-role">
          {[t(desiredRoleKey(role)), teamTag].filter(Boolean).join(' · ')}
        </span>
      </div>
      {rating !== null && (
        <span data-part="rating" className="ev-registrant-rating">
          {rating}
        </span>
      )}
    </li>
  );
}
