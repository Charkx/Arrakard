import type { Reading } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  desiredRoleKey,
  sortRegistered,
  type RegisteredPlayer,
} from '../../shared/registration/registration.ts';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';

/** Les inscrits d'une édition, comptés sur sa capacité si elle en a une. Rien tant que la base en ligne n'a pas la vue. */
export function Registered({
  registered,
  capacity,
}: {
  readonly registered: Reading<readonly RegisteredPlayer[] | null>;
  readonly capacity: number | null;
}) {
  const { t } = useI18n();
  if (registered.status === 'ready' && registered.data === null) return null;
  const players =
    registered.status === 'ready' && registered.data !== null
      ? sortRegistered(registered.data)
      : null;

  const title = () => {
    if (players === null) return t('registration.list.label');
    const n = players.length;
    return capacity === null
      ? t('registration.list.title', { n })
      : t('registration.list.titleOf', { n, capacity });
  };

  return (
    <section>
      <SectionTitle>{title()}</SectionTitle>
      <LoadArea
        part
        quiet
        status={registered.status}
        error={t('registration.list.error')}
        onRetry={registered.retry}
        loading={<EmptyBlock size="small" />}
      >
        {players?.length === 0 && <p className="ev-note">{t('registration.list.empty')}</p>}
        {players !== null && players.length > 0 && (
          <ul className="ak-tiles ev-registered" aria-label={t('registration.list.label')}>
            {players.map((player, i) => (
              // Sans carte, rien n'est unique : deux comptes Discord peuvent porter le même nom.
              <PlayerTile
                key={player.playerId ?? `sans carte ${String(i)}`}
                {...player}
                playedRole={player.role === 'FILL' ? undefined : player.role}
                detail={[t(desiredRoleKey(player.role)), player.teamTag]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))}
          </ul>
        )}
      </LoadArea>
    </section>
  );
}
