import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { CardLink } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { daysToSeasonEnd, todayInParis } from '../../shared/today.ts';
import type { LeaderboardEntry } from '../leaderboard/leaderboard.ts';
import { albumCards, type AlbumData, type AlbumReward, type AlbumSeason } from './album.ts';
import './album.css';

const loadAlbum = (source: DataSource, seasonId: string | null): Promise<AlbumData> =>
  source.loadAlbum(seasonId);

/** L'album d'une saison : ses récompenses, puis toutes ses cartes (cas d'usage V8). */
export function AlbumPage() {
  const { t } = useI18n();
  const { seasonId = null } = useParams();
  const loaded = useLoaded(loadAlbum, seasonId);
  const season = loaded.status === 'ready' ? loaded.data.season : null;
  const title = season === null ? t('album.title') : t('album.title.of', { season: season.name });
  usePageTitle(title);

  return (
    <LoadArea
      status={loaded.status}
      error={t('album.error')}
      onRetry={loaded.retry}
      header={
        <header>
          <h1 className="page-title">{title}</h1>
        </header>
      }
      loading={
        <>
          <EmptyBlock size="large" />
          <EmptyBlock size="large" />
        </>
      }
    >
      {loaded.status === 'ready' && <Album {...loaded.data} />}
    </LoadArea>
  );
}

function Album({ seasons, season, players, rewards, winnerNames }: AlbumData) {
  const { t } = useI18n();
  if (seasons.length === 0) {
    return <Empty title={t('album.none')}>{t('album.none.message')}</Empty>;
  }
  return (
    <>
      {season !== null && (
        <Intro season={season} noneClosed={!seasons.some(({ closed }) => closed)} />
      )}
      <SeasonLinks seasons={seasons} current={season} />
      {season === null ? (
        <Empty title={t('album.unknown')}>{t('album.unknown.message')}</Empty>
      ) : (
        <>
          {rewards !== null && (
            <Rewards
              rewards={rewards}
              closed={season.closed}
              players={players}
              winnerNames={winnerNames}
            />
          )}
          <Cards players={players} closed={season.closed} />
        </>
      )}
    </>
  );
}

function Empty({ title, children }: { readonly title: string; readonly children: string }) {
  return (
    <Block>
      <div className="empty-state">
        <strong>{title}</strong>
        {children}
      </div>
    </Block>
  );
}

/** Ce que montre l'album : une saison close, ou l'aperçu de celle en cours. */
function Intro({
  season,
  noneClosed,
}: {
  readonly season: AlbumSeason;
  readonly noneClosed: boolean;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const today = todayInParis();
  const dateText = useDateText(today);

  if (season.closed) return <p className="album-intro">{t('album.closed')}</p>;

  const days = daysToSeasonEnd(season.plannedEndDate, today);
  const preview =
    days === null || season.plannedEndDate === null
      ? t('album.preview')
      : days === 0
        ? t('album.preview.today')
        : t(`album.preview.${form(days)}`, {
            date: dateText(season.plannedEndDate, { day: 'numeric', month: 'long' }),
            n: days,
          });
  return (
    <p className="album-intro">
      {preview} {t('album.preview.then')}
      {noneClosed && ` ${t('album.noneClosed')}`}
    </p>
  );
}

function SeasonLinks({
  seasons,
  current,
}: {
  readonly seasons: readonly AlbumSeason[];
  readonly current: AlbumSeason | null;
}) {
  const { t } = useI18n();
  // Une seule saison, déjà ouverte : il n'y a rien à choisir.
  if (seasons.length === 1 && current !== null) return null;
  return (
    <nav className="album-seasons" aria-label={t('album.seasons')}>
      {seasons.map(({ seasonId, name }) => (
        <Link
          key={seasonId}
          className="ak-tab"
          to={`/album/${seasonId}`}
          aria-current={seasonId === current?.seasonId ? 'page' : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}

type SoloReward = Exclude<AlbumReward, { kind: 'bestDuo' }>;

function Rewards({
  rewards,
  closed,
  players,
  winnerNames,
}: Pick<AlbumData, 'players' | 'winnerNames'> & {
  readonly rewards: readonly AlbumReward[];
  readonly closed: boolean;
}) {
  const { t } = useI18n();
  const entryOf = (playerId: string) => players.find((player) => player.playerId === playerId);
  const nameOf = (playerId: string) =>
    winnerNames.get(playerId) ?? entryOf(playerId)?.nickname ?? '';
  const solo = rewards.filter((reward): reward is SoloReward => reward.kind !== 'bestDuo');
  const duo = rewards.find((reward) => reward.kind === 'bestDuo');

  return (
    <section className="album-section">
      <SectionTitle>{t('album.rewards')}</SectionTitle>
      {rewards.length === 0 && (
        <Block>
          <p className="empty-state">{t('album.rewards.none')}</p>
        </Block>
      )}
      {solo.length > 0 && (
        <ul className="album-rewards">
          {solo.map((reward) => (
            <li key={reward.kind}>
              <Block>
                <Reward
                  reward={reward}
                  closed={closed}
                  nickname={nameOf(reward.playerId)}
                  entry={entryOf(reward.playerId)}
                />
              </Block>
            </li>
          ))}
        </ul>
      )}
      {duo && (
        <Block>
          <Duo
            duo={duo}
            partners={duo.playerIds.map((playerId) => ({
              playerId,
              nickname: nameOf(playerId),
              entry: entryOf(playerId),
            }))}
          />
        </Block>
      )}
    </section>
  );
}

function Reward({
  reward,
  closed,
  nickname,
  entry,
}: {
  readonly reward: SoloReward;
  readonly closed: boolean;
  readonly nickname: string;
  /** Sa carte de la saison ; absente pour un MVP sans match qui compte dans la note. */
  readonly entry: LeaderboardEntry | undefined;
}) {
  const { t } = useI18n();
  return (
    <div className="album-reward">
      <h3 className="album-label">{t(`album.reward.${reward.kind}`)}</h3>
      {entry ? (
        <>
          <CardLink player={entry} card={entry} teamTag={entry.teamTag} />
          <strong className="album-winner">{nickname}</strong>
        </>
      ) : (
        <Link className="album-winner" to={`/player/${reward.playerId}`}>
          {nickname}
        </Link>
      )}
      <RewardDetail reward={reward} closed={closed} entry={entry} />
    </div>
  );
}

/** Ce qui a fait gagner la récompense, en une ligne. */
function RewardDetail({
  reward,
  closed,
  entry,
}: {
  readonly reward: SoloReward;
  readonly closed: boolean;
  readonly entry: LeaderboardEntry | undefined;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const detail = (() => {
    switch (reward.kind) {
      case 'mostImproved':
        return `${String(reward.ratingBefore)} → ${String(reward.ratingAfter)}`;
      case 'mostEventMvps':
        return t(`album.mvps.${form(reward.titles)}`, { n: reward.titles });
      case 'seasonChampion':
        return entry && t(`album.champion.${closed ? 'closed' : 'preview'}`, { n: entry.rating });
      case 'breakthrough':
        return (
          entry &&
          t(`album.breakthrough.${form(entry.editionsPlayed)}`, {
            rating: entry.rating,
            n: entry.editionsPlayed,
          })
        );
    }
  })();
  return detail === undefined ? null : <p className="album-detail">{detail}</p>;
}

function Duo({
  duo,
  partners,
}: {
  readonly duo: Extract<AlbumReward, { kind: 'bestDuo' }>;
  readonly partners: readonly {
    readonly playerId: string;
    readonly nickname: string;
    readonly entry: LeaderboardEntry | undefined;
  }[];
}) {
  const { t, language } = useI18n();
  const describe = useCardDetail();
  const winrate = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  }).format(duo.wins / duo.games);
  return (
    <div className="album-duo">
      <h3 className="album-label">{t('album.reward.bestDuo')}</h3>
      <ul className="ak-tiles">
        {partners.map(({ playerId, nickname, entry }) => (
          <PlayerTile
            key={playerId}
            playerId={playerId}
            nickname={nickname}
            detail={entry ? describe(entry) : ''}
            rating={entry?.rating ?? null}
            tier={entry?.tier ?? null}
          />
        ))}
      </ul>
      <p className="album-detail">{t('album.duo', { games: duo.games, winrate })}</p>
    </div>
  );
}

/** « Mid · PHA » : le rôle, et l'équipe d'aujourd'hui s'il en a une. */
function useCardDetail() {
  const { t } = useI18n();
  return ({ role, teamTag }: LeaderboardEntry) =>
    teamTag === null ? t(`lb.role.${role}`) : `${t(`lb.role.${role}`)} · ${teamTag}`;
}

function Cards({ players, closed }: Pick<AlbumData, 'players'> & { readonly closed: boolean }) {
  const { t } = useI18n();
  const describe = useCardDetail();
  const title = t(closed ? 'album.cards.closed' : 'album.cards.preview');
  return (
    <section className="album-section">
      <SectionTitle>{title}</SectionTitle>
      {players.length === 0 ? (
        <Block>
          <p className="empty-state">{t('album.cards.none')}</p>
        </Block>
      ) : (
        <>
          <p className="album-note">{t('album.cards.team')}</p>
          <ul className="ak-tiles" aria-label={title}>
            {albumCards(players).map((entry) => (
              <PlayerTile
                key={entry.playerId}
                playerId={entry.playerId}
                nickname={entry.nickname}
                detail={describe(entry)}
                rating={entry.rating}
                tier={entry.tier}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
