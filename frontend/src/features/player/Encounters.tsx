import { Link } from 'react-router-dom';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { playerPath, type ShownEncounter } from './player.ts';

/** Combien de rencontres la maquette montre. */
const SHOWN_ENCOUNTERS = 3;

/** « À ses côtés » ou « En face » : ceux qu'il a croisés le plus, et son bilan avec eux. */
export function Encounters({
  encounters,
  withRecord,
  seasonId,
}: {
  /** Les plus fréquentes d'abord. */
  readonly encounters: readonly ShownEncounter[];
  /** Montre aussi ses victoires et ses défaites avec chacun. */
  readonly withRecord: boolean;
  /** La saison choisie, que gardent les liens ; null : sa carrière. */
  readonly seasonId: string | null;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  return (
    <ul className="pp-encounters">
      {encounters
        .slice(0, SHOWN_ENCOUNTERS)
        .map(({ playerId, nickname, role, tier, hasProfile, games, wins, losses }) => (
          <li key={playerId}>
            <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={role} />
            <div>
              <b>
                {hasProfile ? (
                  <Link to={playerPath(playerId, seasonId)}>{nickname}</Link>
                ) : (
                  nickname
                )}
              </b>
              <span>{t(`history.games.${plural(games)}`, { n: games })}</span>
            </div>
            {withRecord && <strong>{t('history.record', { w: wins, l: losses })}</strong>}
          </li>
        ))}
    </ul>
  );
}
