import { computeTotals, mostPlayedChampions } from '@arrakis/backend/domain';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { PlayedMatch } from './player.ts';

/** L'onglet Statistiques : la saison active seulement, ses totaux et ses champions. */
export function StatisticsTab({
  seasonName,
  matches,
}: {
  /** La saison active ; null s'il n'y en a pas. */
  readonly seasonName: string | null;
  readonly matches: readonly PlayedMatch[];
}) {
  const { t } = useI18n();
  const inSeason = matches.filter((m) => m.seasonScope === 'active');
  if (inSeason.length === 0) {
    return (
      <Block>
        <p className="pp-message">
          {t(seasonName === null ? 'lb.season.none' : 'profile.noGames')}
        </p>
      </Block>
    );
  }
  // Affichés, jamais enregistrés : la règle est celle du domaine.
  const totals = computeTotals(inSeason);

  return (
    <div className="pp-panel">
      <section aria-label={t('profile.stats.totals')}>
        <SectionTitle>{t('profile.stats.totals')}</SectionTitle>
        <Block>
          <KeyFigures
            figures={[
              { label: t('profile.m.games'), value: totals.games },
              { label: t('profile.stats.wins'), value: totals.wins },
              { label: t('profile.stats.losses'), value: totals.losses },
              { label: t('profile.stats.kills'), value: totals.kills },
              { label: t('profile.stats.deaths'), value: totals.deaths },
              { label: t('profile.stats.assists'), value: totals.assists },
            ]}
          />
        </Block>
      </section>
      <section aria-label={t('profile.stats.champions')}>
        <SectionTitle>{t('profile.stats.champions')}</SectionTitle>
        <Block>
          <Champions matches={inSeason} />
        </Block>
      </section>
    </div>
  );
}

function Champions({ matches }: { readonly matches: readonly PlayedMatch[] }) {
  const { t, language } = useI18n();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const decimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <table className="pp-table" aria-label={t('profile.stats.champions')}>
      <thead>
        <tr>
          <th scope="col">{t('profile.col.champion')}</th>
          <th scope="col">{t('profile.m.games')}</th>
          <th scope="col">{t('profile.m.winrate')}</th>
          <th scope="col">{t('profile.m.kda')}</th>
        </tr>
      </thead>
      <tbody>
        {mostPlayedChampions(matches).map(({ champion, games, winrate, kda }) => (
          <tr key={champion}>
            <td>
              <span className="pp-champion">
                <ChampionIcon champion={champion} decorative />
                <span className="pp-champion-name">{champion}</span>
              </span>
            </td>
            <td>{games}</td>
            <td>{percent.format(winrate / 100)}</td>
            <td>{decimal.format(kda)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
