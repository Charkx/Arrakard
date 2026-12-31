import { mostPlayedChampions } from '@arrakis/backend/domain';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { PlayedMatch } from './player.ts';

/** Combien de champions la maquette montre. */
const SHOWN_CHAMPIONS = 4;

/** « Ses champions » : les plus joués sur ces parties. */
export function PlayedChampions({
  games,
  withRecord,
}: {
  readonly games: readonly PlayedMatch[];
  /** Montre aussi ses victoires et ses défaites avec chacun. */
  readonly withRecord: boolean;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  return (
    <ul className="pp-champions">
      {mostPlayedChampions(games)
        .slice(0, SHOWN_CHAMPIONS)
        .map(({ champion, games: count, wins, losses }) => (
          <li key={champion}>
            <ChampionIcon champion={champion} decorative />
            <div>
              <b>{champion}</b>
              <span>{t(`history.games.${plural(count)}`, { n: count })}</span>
            </div>
            {withRecord && <strong>{t('history.record', { w: wins, l: losses })}</strong>}
          </li>
        ))}
    </ul>
  );
}
