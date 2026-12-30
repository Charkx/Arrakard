import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { cardTeam } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { CardLink, SmallCard } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { daysToSeasonEnd, todayInParis } from '../../shared/today.ts';
import {
  albumCards,
  type AlbumCard,
  type AlbumData,
  type AlbumReward,
  type AlbumSeason,
} from './album.ts';
import { MyReview } from './MyReview.tsx';
import { useSeasonCardDetails } from '../../data/use-season-card-details.ts';
import type { SeasonCardDetails } from '../../shared/components/PlayerCard.tsx';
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

function Album({ seasons, season, players, teamColors, rewards, winners }: AlbumData) {
  const { t } = useI18n();
  if (seasons.length === 0) {
    return <EmptyState title={t('album.none')}>{t('album.none.message')}</EmptyState>;
  }
  return (
    <>
      {season !== null && (
        <Intro season={season} noneClosed={!seasons.some(({ closed }) => closed)} />
      )}
      <SeasonLinks seasons={seasons} current={season} />
      {season === null ? (
        <EmptyState title={t('album.unknown')}>{t('album.unknown.message')}</EmptyState>
      ) : (
        <>
          <MyReview season={season} players={players} teamColors={teamColors} />
          <Rewards
            rewards={rewards}
            season={season}
            players={players}
            teamColors={teamColors}
            winners={winners}
          />
          <Cards players={players} closed={season.closed} />
        </>
      )}
    </>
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

interface Winner {
  /** Null pour un joueur archivé : il n'a plus de page. */
  readonly profileId: string | null;
  readonly nickname: string;
  /** Sa carte de la saison ; absente pour un MVP sans match qui compte dans la note. */
  readonly card: AlbumCard | undefined;
}

function Rewards({
  rewards,
  season: { seasonId, name, closed },
  players,
  teamColors,
  winners,
}: Pick<AlbumData, 'players' | 'teamColors' | 'winners' | 'rewards'> & {
  readonly season: AlbumSeason;
}) {
  const { t } = useI18n();
  const winner = (playerId: string): Winner => {
    const card = players.find((player) => player.playerId === playerId);
    const { nickname, archived } = winners.get(playerId) ??
      card ?? { nickname: '', archived: true };
    return { profileId: archived ? null : playerId, nickname, card };
  };
  const solo = (rewards ?? []).filter((reward) => reward.kind !== 'bestDuo');
  const duo = rewards?.find((reward) => reward.kind === 'bestDuo');
  const withCard = solo.map((reward) => reward.playerId).filter((id) => winner(id).card);
  const detailsOf = useSeasonCardDetails(seasonId, [...new Set(withCard)]);

  return (
    <section className="album-section">
      <SectionTitle>{t('album.rewards')}</SectionTitle>
      {!rewards?.length && (
        <Block>
          <p className="empty-state">
            {t(rewards === null ? 'album.rewards.unavailable' : 'album.rewards.none')}
          </p>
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
                  winner={winner(reward.playerId)}
                  seasonName={name}
                  teamColors={teamColors}
                  details={detailsOf(reward.playerId)}
                />
              </Block>
            </li>
          ))}
        </ul>
      )}
      {duo && (
        <Block>
          <Duo duo={duo} partners={duo.playerIds.map(winner)} />
        </Block>
      )}
    </section>
  );
}

function Reward({
  reward,
  closed,
  winner: { profileId, nickname, card },
  seasonName,
  teamColors,
  details,
}: {
  readonly reward: SoloReward;
  readonly closed: boolean;
  readonly winner: Winner;
  readonly seasonName: string;
  readonly teamColors: AlbumData['teamColors'];
  readonly details: SeasonCardDetails | undefined;
}) {
  const { t } = useI18n();
  const shown = card && {
    player: card,
    card,
    team: cardTeam(teamColors, card.teamTag),
    season: seasonName,
    details,
  };
  return (
    <div className="album-reward">
      <h3 className="album-label">{t(`album.reward.${reward.kind}`)}</h3>
      {shown ? (
        <>
          {profileId === null ? <SmallCard {...shown} /> : <CardLink {...shown} />}
          <strong className="album-winner">{nickname}</strong>
        </>
      ) : profileId === null ? (
        <strong className="album-winner">{nickname}</strong>
      ) : (
        <Link className="album-winner" to={`/player/${profileId}`}>
          {nickname}
        </Link>
      )}
      <RewardDetail reward={reward} closed={closed} card={card} />
    </div>
  );
}

/** Ce qui a fait gagner la récompense, en une ligne. */
function RewardDetail({
  reward,
  closed,
  card,
}: {
  readonly reward: SoloReward;
  readonly closed: boolean;
  readonly card: AlbumCard | undefined;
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
        return card && t(`album.champion.${closed ? 'closed' : 'preview'}`, { n: card.rating });
      case 'mostGames':
        return card && t(`album.review.games.${form(card.games)}`, { n: card.games });
      case 'breakthrough':
        return (
          card &&
          t(`album.breakthrough.${form(card.editionsPlayed)}`, {
            rating: card.rating,
            n: card.editionsPlayed,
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
  readonly partners: readonly Winner[];
}) {
  const { t, language } = useI18n();
  const describe = useCardDetail();
  const winrate = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  }).format(duo.wins / duo.games);
  return (
    <div className="album-duo">
      <h3 className="album-label">{t('album.reward.bestDuo')}</h3>
      <ul className="ak-tiles" aria-label={t('album.reward.bestDuo')}>
        {partners.map(({ profileId, nickname, card }, i) => (
          <PlayerTile
            key={duo.playerIds[i]}
            playerId={profileId}
            nickname={nickname}
            detail={card ? describe(card) : ''}
            rating={card?.rating ?? null}
            tier={card?.tier ?? null}
            role={card?.role}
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
  return ({ role, teamTag }: AlbumCard) =>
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
                playerId={entry.archived ? null : entry.playerId}
                nickname={entry.nickname}
                detail={describe(entry)}
                rating={entry.rating}
                tier={entry.tier}
                role={entry.role}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
