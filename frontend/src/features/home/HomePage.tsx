import { registrationsOpen, type LiveStream } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useCardDetails } from '../../data/use-card-details.ts';
import { useRegistrations } from '../../data/use-registration.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Countdown } from '../../shared/components/Countdown.tsx';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useEveryMinute, useStartTimeText } from '../../shared/edition-start.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { initialsOf } from '../../shared/identity/initials.ts';
import { cardTeam } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { TagMatchup } from '../../shared/matchup/TagMatchup.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { RegistrationPanel } from '../../shared/registration/RegistrationPanel.tsx';
import { daysToSeasonEnd, todayInParis } from '../../shared/today.ts';
import { usePageTitle } from '../../shared/page-title.ts';
import {
  nextScheduledMatch,
  useKickoffText,
  type ScheduledMatch,
} from '../../shared/scheduled-matches.ts';
import {
  announcedEditions,
  tierOfMvp,
  topThree,
  type HomeAgenda,
  type HomeData,
  type HomeEdition,
  type HomePlayer,
} from './home.ts';
import { HomeModules } from './HomeModules.tsx';
import { LastRecap } from './LastRecap.tsx';
import { agendaWithNext, streamedOn, useLive } from './live.ts';
import { LiveNow } from './LiveNow.tsx';
import './home.css';

const loadHome = (source: DataSource): Promise<HomeData> => source.loadHome();

/** L'accueil (cas d'usage V7), au design de la maquette V2 (`hub`). */
export function HomePage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadHome, null);
  // Demandé à part : l'accueil s'affiche sans l'attendre, et ne dit rien d'un échec.
  const live = useLive(
    loaded.status === 'ready' && streamedOn(loaded.data, todayInParis()).length > 0,
  );
  usePageTitle(t('home.title'));

  return (
    <LoadArea
      className="home"
      status={loaded.status}
      error={t('home.error')}
      onRetry={loaded.retry}
      // La maquette n'a pas de titre de page : il existe pour les lecteurs d'écran.
      header={<h1 className="sr-only">{t('home.title')}</h1>}
      loading={
        <>
          <EmptyBlock />
          <EmptyBlock />
        </>
      }
    >
      {loaded.status === 'ready' && <Home data={loaded.data} live={live} />}
    </LoadArea>
  );
}

function Home({ data, live }: { readonly data: HomeData; readonly live: readonly LiveStream[] }) {
  const { editions, players, plannedEndDate, lastRecap, scheduledMatches } = data;
  // Affiché, jamais enregistré : la règle est celle du domaine (ADR 0013, ADR 0027).
  const today = todayInParis();
  const { nextEdition, agenda } = announcedEditions(editions, today);
  useEveryMinute(nextEdition !== null && nextEdition.startTime !== null);
  const top3 = topThree(players);

  return (
    <>
      <div className="home-hero">
        {live.length > 0 ? (
          <LiveNow live={live} editions={streamedOn(data, today)} />
        ) : (
          <>
            {nextEdition === null ? (
              <NoNextEdition />
            ) : (
              <NextEdition edition={nextEdition} today={today} />
            )}
            {top3.length > 0 && <TopThree {...data} players={top3} />}
          </>
        )}
      </div>
      <div className="home-columns">
        {lastRecap !== null && (
          <LastRecap recap={lastRecap} mvpTier={tierOfMvp(lastRecap, players)} today={today} />
        )}
        <Agenda
          agenda={live.length === 0 ? agenda : agendaWithNext(agenda, nextEdition, today)}
          scheduled={scheduledMatches}
          seasonEndsIn={daysToSeasonEnd(plannedEndDate, today)}
          today={today}
        />
      </div>
      <HomeModules data={data} today={today} />
    </>
  );
}

/** La prochaine édition : ce qu'elle est, dans combien de jours, et de quoi s'y inscrire. */
function NextEdition({
  edition,
  today,
}: {
  readonly edition: HomeEdition;
  readonly today: string;
}) {
  const { t } = useI18n();
  const writeDate = useDateText(today);
  const { editionId, name, subtitle, streamed, date } = edition;
  const startTime = useStartTimeText(today)(edition);
  const day = writeDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
  const dateText =
    startTime === null ? day : t('edition.dateAndTime', { date: day, time: startTime });
  const about = [subtitle, streamed ? t('edition.streamed') : null].filter(Boolean).join(' · ');

  return (
    <section className="home-next" aria-label={name}>
      <p className="home-next-date">
        {/* Le jour même, elle n'est plus « prochaine » : la date suffit. */}
        {date === today ? dateText : t('home.next', { date: dateText })}
      </p>
      <h2 className="home-next-name">
        <Link to={`/event/${editionId}`}>{name}</Link>
      </h2>
      {about !== '' && <p className="home-next-about">{about}</p>}
      <Countdown className="home-next-countdown" edition={edition} />
      <div className="home-actions">
        <Registration edition={edition} today={today} />
        <AllEditions />
      </div>
    </section>
  );
}

/** S'inscrire, ou un lien vers la page de l'édition quand on ne peut pas s'y inscrire en ligne. */
function Registration({
  edition,
  today,
}: {
  readonly edition: HomeEdition;
  readonly today: string;
}) {
  const { t } = useI18n();
  const open = registrationsOpen(edition, today);
  const { offered, mine, full, actions } = useRegistrations(edition, { listed: open, open });
  if (!offered) {
    return <Button to={`/event/${edition.editionId}`}>{t('home.next.open')}</Button>;
  }
  return <RegistrationPanel mine={mine} full={full} actions={actions} />;
}

function NoNextEdition() {
  const { t } = useI18n();
  return (
    <section className="home-next" aria-label={t('home.next.none')}>
      <h2 className="home-next-name">{t('home.next.none')}</h2>
      <p className="home-next-about">{t('home.next.none.message')}</p>
      <div className="home-actions">
        <AllEditions />
      </div>
    </section>
  );
}

function AllEditions() {
  const { t } = useI18n();
  return (
    <Link className="home-all" to="/events">
      {t('home.allEditions')}
    </Link>
  );
}

/** La taille des cartes, de la première à la troisième (celle de la maquette). */
const CARD_SCALES = [0.64, 0.58, 0.58] as const;

/** Les cartes des trois premiers du classement. Sur téléphone, la première seulement. */
function TopThree({
  players,
  seasonName,
  teamColors,
}: Pick<HomeData, 'seasonName' | 'teamColors'> & { readonly players: readonly HomePlayer[] }) {
  const { t } = useI18n();
  const details = useCardDetails(players.map((player) => player.playerId));
  return (
    <section className="home-top3" aria-label={t('home.top3')}>
      <ol className="home-cards">
        {players.map((player, index) => (
          <li key={player.playerId} className={`home-card home-card-${String(index + 1)}`}>
            <Link
              to={`/player/${player.playerId}`}
              aria-label={t('lb.openProfile', { name: player.nickname })}
            >
              <PlayerCard
                playerId={player.playerId}
                nickname={player.nickname}
                initials={initialsOf(player.nickname)}
                rating={player.rating}
                tier={player.tier}
                team={cardTeam(teamColors, player.teamTag)}
                season={seasonName}
                role={player.role}
                impact={player.impact}
                consistency={player.consistency}
                clutch={player.clutch}
                games={player.games}
                {...details.get(player.playerId)}
                scale={CARD_SCALES[index] ?? CARD_SCALES[2]}
              />
            </Link>
          </li>
        ))}
      </ol>
      <h2>
        <Link to="/leaderboard">
          {t('home.top3')} <span aria-hidden="true">→</span>
        </Link>
      </h2>
    </section>
  );
}

/** Les éditions en cours, celles qui suivent la prochaine, et la fin prévue de la saison. */
function Agenda({
  agenda: { ongoing, following },
  scheduled,
  seasonEndsIn,
  today,
}: {
  readonly agenda: HomeAgenda;
  readonly scheduled: readonly ScheduledMatch[];
  readonly seasonEndsIn: number | null;
  readonly today: string;
}) {
  const { t } = useI18n();
  return (
    <section className="home-agenda" aria-label={t('home.agenda')}>
      <Block>
        <ModuleTitle level={2}>{t('home.agenda')}</ModuleTitle>
        <div className="home-agenda-lists">
          {ongoing.length > 0 && (
            <AgendaList
              title={t('edition.status.ongoing')}
              editions={ongoing}
              today={today}
              isOngoing
              scheduled={scheduled}
            />
          )}
          <AgendaList
            title={t('home.agenda.following')}
            editions={following}
            today={today}
            action={<Link to="/events">{t('home.agenda.calendar')}</Link>}
          />
        </div>
        {seasonEndsIn !== null && (
          <p className="home-season-end">
            {seasonEndsIn === 0
              ? t('home.seasonEnd.today')
              : t(seasonEndsIn === 1 ? 'home.seasonEnd.one' : 'home.seasonEnd.other', {
                  n: seasonEndsIn,
                })}
            <Link to="/album">{t('home.seasonEnd.album')}</Link>
          </p>
        )}
      </Block>
    </section>
  );
}

function AgendaList({
  title,
  editions,
  today,
  isOngoing = false,
  scheduled = [],
  action,
}: {
  readonly title: string;
  readonly editions: readonly HomeEdition[];
  readonly today: string;
  readonly isOngoing?: boolean;
  /** Les matchs à venir : le prochain de chaque édition s'affiche sous elle. */
  readonly scheduled?: readonly ScheduledMatch[];
  readonly action?: ReactNode;
}) {
  const { t } = useI18n();
  const writeDate = useDateText(today);
  const writeStartTime = useStartTimeText(today);
  return (
    <div>
      <div className="home-agenda-head">
        <h3 className={isOngoing ? 'home-ongoing' : undefined}>{title}</h3>
        {action}
      </div>
      {editions.length === 0 ? (
        <p className="home-agenda-empty">{t('home.agenda.empty')}</p>
      ) : (
        <ul className="home-agenda-list" aria-label={title}>
          {editions.map(({ editionId, name, type, streamed, date, startTime }) => (
            <li key={editionId}>
              <div>
                <Link to={`/event/${editionId}`}>{name}</Link>
                <span className="home-agenda-detail">
                  {[
                    writeStartTime({ date, startTime }),
                    t(`edition.type.${type}`),
                    streamed ? 'Twitch' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <NextMatch matches={scheduled.filter((match) => match.editionId === editionId)} />
              </div>
              <time className="home-agenda-detail" dateTime={date}>
                {writeDate(date, { day: 'numeric', month: 'short' })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Le prochain match d'une ligue en cours : « J3 · ARK vs SAL · ven. 18 déc., 21:00 ». */
function NextMatch({ matches }: { readonly matches: readonly ScheduledMatch[] }) {
  const { t } = useI18n();
  const writeKickoff = useKickoffText();
  const next = nextScheduledMatch(matches);
  if (next === null) return null;
  const { matchday, startsAt, teams } = next;
  return (
    <span className="home-agenda-detail home-next-match">
      {t('edition.matchday.short', { n: matchday })} ·{' '}
      <strong>
        <TagMatchup teams={teams} />
      </strong>{' '}
      · <time dateTime={startsAt}>{writeKickoff(startsAt)}</time>
    </span>
  );
}
