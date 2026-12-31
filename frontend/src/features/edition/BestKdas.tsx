import { bestKdas, exactKda } from '@arrakis/backend/domain';
import { useI18n, useOneDecimal, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerLink, type HasProfile } from '../../shared/identity/PlayerLink.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { performancesOf, type EditionMatch, type TeamPlayer } from './edition.ts';

/** Combien de joueurs la boîte nomme. */
const SHOWN_PLAYERS = 4;

/** Les meilleurs KDA de l'édition, sur toutes les parties de chacun. */
export function BestKdas({
  matches,
  players,
  hasProfile,
}: {
  readonly matches: readonly EditionMatch[];
  /** Les joueurs de l'édition, par identifiant. */
  readonly players: ReadonlyMap<string, TeamPlayer>;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  const oneDecimal = useOneDecimal();
  const form = usePluralForm();
  return (
    <>
      <ModuleTitle level={2}>{t('edition.bestKdas')}</ModuleTitle>
      <ul className="ev-people" aria-label={t('edition.bestKdas')}>
        {bestKdas(matches.flatMap(performancesOf), SHOWN_PLAYERS).map(
          ({ playerId, games, ...totals }) => {
            const { nickname = '', role = null, card } = players.get(playerId) ?? {};
            return (
              <li key={playerId}>
                <PlayerAvatar
                  playerId={playerId}
                  nickname={nickname}
                  tier={card?.tier ?? null}
                  role={role}
                />
                <div>
                  <PlayerName nickname={nickname}>
                    <PlayerLink playerId={playerId} nickname={nickname} hasProfile={hasProfile} />
                  </PlayerName>
                  <span>{t(`history.games.${form(games)}`, { n: games })}</span>
                </div>
                <b>
                  {oneDecimal(exactKda(totals))} {t('series.col.ratio')}
                </b>
              </li>
            );
          },
        )}
      </ul>
    </>
  );
}
