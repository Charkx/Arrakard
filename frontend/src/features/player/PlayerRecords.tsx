import {
  LEADERBOARD_MIN_GAMES,
  longestWinStreak,
  playerRecords,
  recordSeason,
} from '@arrakis/backend/domain';
import { useI18n, useOneDecimal } from '../../shared/i18n/i18n.tsx';
import { FigureRow } from './FigureRow.tsx';
import { stepsIn, toldIn, type PlayerPageData } from './player.ts';

/** « Ses records » (glossaire), d'une saison à l'autre. Un record qui ne se lit pas n'a pas de ligne. */
export function PlayerRecords({ player }: { readonly player: PlayerPageData }) {
  const { t, language } = useI18n();
  const oneDecimal = useOneDecimal();
  const percent = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  });
  const { seasons, matches, timeline } = player;
  const records = playerRecords(
    seasons.toReversed().map((season) =>
      recordSeason({
        seasonId: season.seasonId,
        games: toldIn(player, season).games,
        ratings: stepsIn(timeline, [season]).map(({ rating }) => rating),
        rank: season.ranking && (season.ranking.position?.rank ?? null),
      }),
    ),
  );
  // Le winrate se lit toujours : s'il manque, aucune saison n'a assez de parties.
  const hasRecords = records.winrate !== null;
  const winStreak = longestWinStreak(matches);
  const nameOf = new Map(seasons.map(({ seasonId, name }) => [seasonId, name]));
  const shown = {
    bestRating: String,
    rank: (rank: number) => t(rank === 1 ? 'records.rank.first' : 'records.rank.value', { rank }),
    winrate: (winrate: number) => percent.format(winrate / 100),
    kda: oneDecimal,
  };

  return (
    <>
      {(hasRecords || winStreak > 0) && (
        <dl className="pp-figures">
          {(['bestRating', 'rank', 'winrate', 'kda'] as const).map((kind) => {
            const record = records[kind];
            return (
              record && (
                <FigureRow key={kind} label={t(`records.${kind}`)}>
                  {shown[kind](record.value)} <small>{nameOf.get(record.seasonId)}</small>
                </FigureRow>
              )
            );
          })}
          {winStreak > 0 && <FigureRow label={t('records.winStreak')}>{winStreak}</FigureRow>}
        </dl>
      )}
      {!hasRecords && (
        <p className="pp-note-line">{t('records.none', { n: LEADERBOARD_MIN_GAMES })}</p>
      )}
    </>
  );
}
