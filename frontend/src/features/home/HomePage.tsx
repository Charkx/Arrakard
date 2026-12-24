import { isEditionFull, registrationsOpen } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useRegistrations } from '../../data/use-registration.ts';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { initialsOf } from '../../shared/identity/initials.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { RegistrationPanel } from '../../shared/registration/RegistrationPanel.tsx';
import { daysUntil, todayInParis } from '../../shared/today.ts';
import {
  daysToSeasonEnd,
  homeAgenda,
  topThree,
  type HomeAgenda,
  type HomeData,
  type HomeEdition,
  type HomePlayer,
} from './home.ts';
import './home.css';

const loadHome = (source: DataSource): Promise<HomeData> => source.loadHome();

/** L'accueil (cas d'usage V7), au design de la maquette V2 (`hub`). */
export function HomePage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadHome, null);

  return (
    <div className="home">
      {/* La maquette n'a pas de titre de page : il existe pour les lecteurs d'écran. */}
      <h1 className="sr-only">{t('home.title')}</h1>
      {loaded.status === 'loading' && (
        <p className="empty-state home-message" role="status">
          {t('common.loading')}
        </p>
      )}
      {loaded.status === 'error' && (
        <p className="empty-state home-message" role="alert">
          {t('home.error')}
        </p>
      )}
      {loaded.status === 'ready' && <Home data={loaded.data} />}
    </div>
  );
}

function Home({ data: { editions, players, plannedEndDate } }: { readonly data: HomeData }) {
  // Affiché, jamais enregistré : la règle est celle du domaine (ADR 0013, ADR 0027).
  const today = todayInParis();
  const agenda = homeAgenda(editions, today);
  const top3 = topThree(players);

  return (
    <>
      <div className="home-hero">
        {agenda.nextEdition === null ? (
          <NoNextEdition />
        ) : (
          <NextEdition edition={agenda.nextEdition} today={today} />
        )}
        {top3.length > 0 && <TopThree players={top3} />}
      </div>
      {/* Le récap de la dernière édition (#121) viendra ici, à gauche de l'agenda. */}
      <div className="home-columns">
        <Agenda
          agenda={agenda}
          seasonEndsIn={daysToSeasonEnd(plannedEndDate, today)}
          today={today}
        />
      </div>
    </>
  );
}

/** Écrit une date (AAAA-MM-JJ), avec l'année quand ce n'est pas celle de `today`. */
function useDateText(today: string) {
  const { language } = useI18n();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  return (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, {
      ...options,
      ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
      timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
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
  const days = daysUntil(date, today);
  const about = [subtitle, streamed ? t('edition.streamed') : null].filter(Boolean).join(' · ');

  return (
    <section className="home-next" aria-label={name}>
      <p className="home-next-date">
        {t('home.next', {
          date: writeDate(date, { weekday: 'long', day: 'numeric', month: 'long' }),
        })}
      </p>
      <h2 className="home-next-name">
        <Link to={`/event/${editionId}`}>{name}</Link>
      </h2>
      {about !== '' && <p className="home-next-about">{about}</p>}
      {/* En jours seulement : une édition n'a pas d'heure. */}
      <p className="home-next-countdown">
        {t(days === 1 ? 'edition.countdown.one' : 'edition.countdown.other', { n: days })}
      </p>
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
  const { registered, mine, actions } = useRegistrations(edition.editionId, { listed: open, open });
  // Sans la vue des inscrits, la base en ligne ne sait pas encore inscrire (ADR 0054).
  if (!open || (registered.status === 'ready' && registered.data === null)) {
    return (
      <Link className="home-open" to={`/event/${edition.editionId}`}>
        {t('home.next.open')}
      </Link>
    );
  }
  const count = registered.status === 'ready' ? registered.data?.length : undefined;
  return (
    <RegistrationPanel
      // Tant qu'on ne sait pas si elle est pleine, le bouton attend, à sa place.
      mine={registered.status === 'loading' ? { status: 'loading' } : mine}
      full={count !== undefined && isEditionFull(count, edition.capacity)}
      actions={actions}
    />
  );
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
function TopThree({ players }: { readonly players: readonly HomePlayer[] }) {
  const { t } = useI18n();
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
                nickname={player.nickname}
                initials={initialsOf(player.nickname)}
                rating={player.rating}
                tier={player.tier}
                teamTag={player.teamTag}
                role={player.role}
                impact={player.impact}
                consistency={player.consistency}
                clutch={player.clutch}
                games={player.games}
                editionsPlayed={player.editionsPlayed}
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
  seasonEndsIn,
  today,
}: {
  readonly agenda: HomeAgenda;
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
  action,
}: {
  readonly title: string;
  readonly editions: readonly HomeEdition[];
  readonly today: string;
  readonly isOngoing?: boolean;
  readonly action?: ReactNode;
}) {
  const { t } = useI18n();
  const writeDate = useDateText(today);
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
          {editions.map(({ editionId, name, type, streamed, date }) => (
            <li key={editionId}>
              <div>
                <Link to={`/event/${editionId}`}>{name}</Link>
                <span className="home-agenda-detail">
                  {t(`edition.type.${type}`)}
                  {streamed && ' · Twitch'}
                </span>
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
