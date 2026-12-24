import type { Loaded } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  desiredRoleKey,
  sortRegistered,
  type RegisteredPlayer,
} from '../../shared/registration/registration.ts';
import { PlayerTile } from './PlayerTile.tsx';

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
    return <p className="ev-note">{t('registration.list.error')}</p>;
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
        <p className="ev-note">{t('registration.list.empty')}</p>
      ) : (
        <ul className="ev-tiles ev-registered" aria-label={t('registration.list.label')}>
          {players.map((player, i) => (
            // Sans carte, rien n'est unique : deux comptes Discord peuvent porter le même nom.
            <PlayerTile
              key={player.playerId ?? `sans carte ${String(i)}`}
              {...player}
              detail={[t(desiredRoleKey(player.role)), player.teamTag].filter(Boolean).join(' · ')}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
