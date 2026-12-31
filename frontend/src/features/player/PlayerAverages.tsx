import {
  averagesShift,
  longestWinStreak,
  playerAverages,
  type PlayerAverages as Averages,
} from '@arrakis/backend/domain';
import { useI18n, useOneDecimal, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { FigureRow } from './FigureRow.tsx';
import type { PlayedMatch } from './player.ts';

/** « En moyenne par partie » (glossaire). Un chiffre qu'on ne connaît pas n'a pas de ligne. */
export function PlayerAverages({
  averages,
  games,
  previous,
  withWinrate,
  withWinStreak,
}: {
  readonly averages: Averages;
  /** Les parties dont viennent ces moyennes. */
  readonly games: readonly PlayedMatch[];
  /** Sa saison d'avant, à laquelle comparer ; null pour la première, ou pour toute sa carrière. */
  readonly previous: { readonly name: string; readonly games: readonly PlayedMatch[] } | null;
  /** Montre aussi son pourcentage de victoires. */
  readonly withWinrate: boolean;
  readonly withWinStreak: boolean;
}) {
  const { t, language } = useI18n();
  const oneDecimal = useOneDecimal();
  const plural = usePluralForm();
  const percent = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  });
  const { killsPerGame, deathsPerGame, assistsPerGame, goldPerMinute, minutesPerGame } = averages;
  const before = previous && playerAverages(previous.games);
  const shift = before && averagesShift(averages, before);
  const winStreak = withWinStreak ? longestWinStreak(games) : 0;

  return (
    <>
      <dl className="pp-figures">
        <FigureRow label={t('play.killsDeathsAssists')}>
          {[killsPerGame, deathsPerGame, assistsPerGame].map(oneDecimal).join(' / ')}
        </FigureRow>
        <FigureRow label={t('profile.m.kda')}>
          {oneDecimal(averages.kda)}
          {shift && <Shift value={shift.kda} format={oneDecimal} />}
        </FigureRow>
        {withWinrate && (
          <FigureRow label={t('profile.stats.wins')}>
            {percent.format(averages.winrate / 100)}
            {shift && (
              <Shift
                value={shift.winrate}
                format={(n) => t(`play.shift.points.${plural(n)}`, { n })}
              />
            )}
          </FigureRow>
        )}
        {winStreak > 0 && <FigureRow label={t('records.winStreak')}>{winStreak}</FigureRow>}
        {goldPerMinute !== null && (
          <FigureRow label={t('play.goldPerMinute')}>{goldPerMinute}</FigureRow>
        )}
        {minutesPerGame !== null && (
          <FigureRow label={t('play.duration')}>
            {t('play.duration.minutes', { n: minutesPerGame })}
          </FigureRow>
        )}
      </dl>
      {/* Sans écart à montrer, rien n'est en couleur. */}
      {previous && shift && (shift.kda !== 0 || shift.winrate !== 0) && (
        <p className="pp-legend">{t('play.shift.legend', { season: previous.name })}</p>
      )}
    </>
  );
}

/** Un écart, signé et coloré ; rien quand il est nul. */
function Shift({
  value,
  format,
}: {
  readonly value: number;
  /** Écrit l'écart sans son signe. */
  readonly format: (size: number) => string;
}) {
  if (value === 0) return null;
  return (
    <small className={value > 0 ? 'pp-up' : 'pp-down'}>
      {value > 0 ? '+' : '−'}
      {format(Math.abs(value))}
    </small>
  );
}
