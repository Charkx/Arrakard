import type { Tier } from '@arrakis/backend/domain';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import type { ShownFormerPlayer } from './team.ts';

/** Les anciens joueurs (glossaire) : leur rôle, leurs saisons et leurs parties pour l'équipe. */
export function FormerPlayers({
  players,
  tiers,
  hasProfile,
}: {
  readonly players: readonly ShownFormerPlayer[];
  readonly tiers: ReadonlyMap<string, Tier>;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  if (players.length === 0) return null;
  return (
    <section aria-label={t('team.former')}>
      <SectionTitle>{t('team.former')}</SectionTitle>
      <ul className="ak-tiles">
        {players.map(({ playerId, nickname, role, games, seasons }) => (
          <PlayerTile
            key={playerId}
            playerId={hasProfile(playerId) ? playerId : null}
            nickname={nickname}
            role={role}
            detail={[
              t(`lb.role.${role}`),
              seasons.join(', '),
              t(`history.games.${form(games)}`, { n: games }),
            ]
              .filter(Boolean)
              .join(' · ')}
            // Sa note est celle d'aujourd'hui, souvent dans une autre équipe : sa page la donne.
            rating={null}
            tier={tiers.get(playerId) ?? null}
          />
        ))}
      </ul>
    </section>
  );
}
