import { LEADERBOARD_MIN_GAMES } from '@arrakis/backend/domain';
import { useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { Banner, EmptyBanner, SeasonLinks } from './Banner.tsx';
import { MyReview } from './MyReview.tsx';
import { Podium, RoleLeaders } from './Podium.tsx';
import { Ranking } from './Ranking.tsx';
import { Rewards } from './Rewards.tsx';
import { seasonRanking, type SeasonPageData, type SeasonSummary } from './season.ts';
import './season.css';

const loadSeasonPage = (source: DataSource, seasonId: string | null): Promise<SeasonPageData> =>
  source.loadSeasonPage(seasonId);

/** La page d'une saison (cas d'usage V1, V8 et V12), au design de la maquette V2. */
export function SeasonPage() {
  const { t } = useI18n();
  const { seasonId = null } = useParams();
  const loaded = useLoaded(loadSeasonPage, seasonId);
  const season = loaded.status === 'ready' ? loaded.data.season : null;
  usePageTitle(season?.name ?? t('nav.seasons'));

  return (
    <LoadArea
      className="season-page"
      status={loaded.status}
      error={t('season.error')}
      onRetry={loaded.retry}
      header={loaded.status !== 'ready' && <EmptyBanner />}
      loading={
        <>
          <EmptyBlock />
          <EmptyBlock size="large" />
        </>
      }
    >
      {loaded.status === 'ready' &&
        (season !== null && loaded.data.players.length > 0 ? (
          <Season data={loaded.data} season={season} />
        ) : (
          <NothingPlayed {...loaded.data} />
        ))}
    </LoadArea>
  );
}

function Season({
  data,
  season,
}: {
  readonly data: SeasonPageData;
  readonly season: SeasonSummary;
}) {
  const { t } = useI18n();
  const { players, teamColors } = data;
  const ranked = seasonRanking(players, season);
  return (
    <>
      <Banner data={data} season={season} ranked={ranked} />
      {ranked.length > 0 && (
        <div className="season-top">
          <Podium label={t('lb.podium')} ranked={ranked} season={season} teamColors={teamColors} />
          <RoleLeaders ranked={ranked} />
        </div>
      )}
      <MyReview season={season} players={players} teamColors={teamColors} />
      <Ranking season={season} players={players} teamColors={teamColors} />
      <Rewards {...data} season={season} />
    </>
  );
}

/** Une saison sans note, une adresse inconnue, ou aucune saison. */
function NothingPlayed({ seasons, season, teamColors, events, previous }: SeasonPageData) {
  const { t } = useI18n();
  const minGames = t('season.start.minGames', { n: LEADERBOARD_MIN_GAMES });
  const podium = previous ? seasonRanking(previous.players, previous.season) : [];
  return (
    <>
      <header>
        <h1 className="page-title">{season?.name ?? t('nav.seasons')}</h1>
        {seasons.length > 0 && <SeasonLinks seasons={seasons} current={season} />}
      </header>
      {seasons.length === 0 ? (
        <EmptyState title={t('season.none')}>{t('season.none.message')}</EmptyState>
      ) : season === null ? (
        <EmptyState title={t('season.unknown')}>{t('season.unknown.message')}</EmptyState>
      ) : season.closed ? (
        <Block>
          <p className="empty-state">{t('season.cards.none')}</p>
        </Block>
      ) : (
        <Block>
          <div className="season-start">
            <h2>
              {events?.next == null
                ? t('season.start')
                : t('season.start.after', { event: events.next })}
            </h2>
            <p>
              {minGames}
              {podium.length > 0 && ` ${t('season.start.previous')}`}
            </p>
            {previous && podium.length > 0 && (
              <>
                <Podium
                  label={t('season.start.podium', { season: previous.season.name })}
                  ranked={podium}
                  season={previous.season}
                  teamColors={teamColors}
                />
                <Button to={`/seasons/${previous.season.seasonId}`}>
                  {t('season.start.final', { season: previous.season.name })}
                </Button>
              </>
            )}
          </div>
        </Block>
      )}
    </>
  );
}
