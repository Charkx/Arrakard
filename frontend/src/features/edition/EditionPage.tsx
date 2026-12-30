import {
  awaitsResults,
  bannerPatternOf,
  editionStatus,
  isExternal,
  isLeague,
  registrationsListed,
  registrationsOpen,
  teamsAreRosters,
  type EditionStatus,
} from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useRegistrations } from '../../data/use-registration.ts';
import { EditionBanner } from '../../shared/banner/EditionBanner.tsx';
import { Countdown } from '../../shared/components/Countdown.tsx';
import { useEveryMinute, useStartTimeText } from '../../shared/edition-start.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { TeamLink } from '../../shared/identity/TeamLink.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { KeyFigures, type KeyFigure } from '../../shared/layout/KeyFigures.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { TagMatchup } from '../../shared/matchup/TagMatchup.tsx';
import { RegistrationPanel } from '../../shared/registration/RegistrationPanel.tsx';
import { todayInParis } from '../../shared/today.ts';
import { winnerLabel } from '../../shared/winner-label.ts';
import { usePageTitle } from '../../shared/page-title.ts';
import { ChampionLineup } from './ChampionLineup.tsx';
import {
  attendance,
  externalAddress,
  finalOf,
  ratedChampionLineup,
  ratedEditionTeams,
  type EditionPageData,
} from './edition.ts';
import { Format } from './Format.tsx';
import { leaderOf, leagueTable, type LeagueTableRow } from '../../shared/league-table.ts';
import {
  currentMatchday,
  nextScheduledMatch,
  useKickoffText,
  type ScheduledMatch,
} from '../../shared/scheduled-matches.ts';
import { LeagueTable } from './LeagueTable.tsx';
import { Matches } from './Matches.tsx';
import { Participants } from './Participants.tsx';
import { Registered } from './Registered.tsx';
import { Standings } from './Standings.tsx';
import { Teams } from './Teams.tsx';
import './edition.css';

const loadEdition = (source: DataSource, editionId: string): Promise<EditionPageData | null> =>
  source.loadEdition(editionId);

/** La page d'une édition (cas d'usage V4), au design de la maquette V2. Adresse de la v1 : /event/:id. */
export function EditionPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const loaded = useLoaded(loadEdition, id);
  usePageTitle(
    loaded.status !== 'ready'
      ? t('edition.title')
      : (loaded.data?.edition.name ?? t('edition.notFound')),
  );

  return (
    <LoadArea
      className="lb-page"
      status={loaded.status}
      error={t('edition.error')}
      onRetry={loaded.retry}
      header={
        loaded.status !== 'ready' && (
          <header>
            <Trail
              parent={{ to: '/events', label: t('nav.editions') }}
              current={t('edition.title')}
            />
            {loaded.status === 'loading' && (
              <>
                <EmptyBlock size="banner" />
                <p className="ev-meta">{'\u00a0'}</p>
              </>
            )}
            <h1 className="ev-title">{t('edition.title')}</h1>
          </header>
        )
      }
      loading={<EmptyBlock size="large" />}
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <NotFound
            title={t('edition.notFound')}
            message={t('edition.notFound.message')}
            back={t('edition.toLeaderboard')}
          />
        ) : (
          <Edition data={loaded.data} />
        ))}
    </LoadArea>
  );
}

function Edition({ data }: { readonly data: EditionPageData }) {
  const { t } = useI18n();
  const { edition, matches, standings, participants } = data;
  // Affiché, jamais enregistré : la règle est celle du domaine (ADR 0013, ADR 0027).
  const today = todayInParis();
  const status = editionStatus(edition, today);
  useEveryMinute(edition.startTime !== null && awaitsResults(edition, today));
  // Le jour même, seulement avec une heure de début, et jusqu'aux premiers résultats.
  const countsDown =
    status === 'upcoming' ||
    (edition.date === today && edition.startTime !== null && awaitsResults(edition, today));
  const open = registrationsOpen(edition, today);
  // Le jour de la soirée, la liste reste sans le bouton (ADR 0054).
  const listed = registrationsListed(edition, today);
  const { registered, offered, mine, full, actions } = useRegistrations(edition, { listed, open });
  const league = leagueTable(data, today);
  // Terminée, une ligue n'a plus de match à venir : un oubli de saisie n'en annonce pas. Ceux
  // qu'un admin a annulés ou déclarés forfait restent (ADR 0064).
  const scheduled =
    status === 'completed'
      ? data.scheduledMatches.filter(({ ruling }) => ruling !== null)
      : data.scheduledMatches;
  const hasResults =
    matches.length > 0 || standings.length > 0 || league.length > 0 || scheduled.length > 0;
  const lineup = status === 'completed' ? ratedChampionLineup(data) : null;

  return (
    <>
      <header>
        <Trail parent={{ to: '/events', label: t('nav.editions') }} current={edition.name} />
        <EditionBanner pattern={bannerPatternOf(edition)} />
        <p className="ev-meta">
          <span>{t(`edition.type.${edition.type}`)}</span>
          <span className={`ev-status-${status}`}>
            {offered && registered.status === 'ready' && !full
              ? t('registration.open')
              : t(`edition.status.${status}`)}
          </span>
          {edition.streamed && <span className="ev-streamed">{t('edition.streamed')}</span>}
        </p>
        <h1 className="ev-title">{edition.name}</h1>
        <About data={data} status={status} today={today} />
        {edition.description && <p className="ev-description">{edition.description}</p>}
        {countsDown && <Countdown className="ev-countdown" edition={edition} />}
        {offered && <RegistrationPanel mine={mine} full={full} actions={actions} />}
        {status === 'completed' && <Summary data={data} />}
        {status === 'ongoing' && isLeague(edition.type) && (
          <LeagueSummary league={league} matches={matches} scheduled={scheduled} />
        )}
        <Links url={edition.url} lastRecapId={data.lastRecapId} />
      </header>

      {listed && <Registered registered={registered} capacity={edition.capacity} />}

      {lineup && (
        <ChampionLineup
          lineup={lineup}
          isRoster={teamsAreRosters(edition.type)}
          cardsUnread={data.cards === null}
          season={edition}
          teamColors={data.teamColors}
        />
      )}

      {isExternal(edition.type) ? (
        // À venir et sans participant, il n'y a rien à montrer, comme sans match.
        (participants.length > 0 || status !== 'upcoming') && (
          <Participants {...data} season={edition} />
        )
      ) : hasResults ? (
        <Results data={data} league={league} scheduled={scheduled} />
      ) : (
        status !== 'upcoming' && (
          <Block>
            <p className="empty-state">{t('edition.noMatch')}</p>
          </Block>
        )
      )}
    </>
  );
}

/** La date et l'heure de début, le lieu, le sous-titre ; une fois l'édition terminée, combien l'ont jouée. */
function About({
  data: { edition, matches },
  status,
  today,
}: {
  readonly data: EditionPageData;
  readonly status: EditionStatus;
  readonly today: string;
}) {
  const { t, language } = useI18n();
  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    // Le jour de la semaine sert à prévoir sa soirée, plus une fois qu'elle est passée.
    ...(status === 'upcoming' && { weekday: 'long' }),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${edition.date}T00:00:00Z`));
  const startTime = useStartTimeText(today)(edition);
  const played = status === 'completed' && matches.length > 0;

  return (
    <p className="ev-about">
      {[
        startTime === null ? date : t('edition.dateAndTime', { date, time: startTime }),
        edition.location,
        edition.subtitle,
        played ? t('edition.attendance', { ...attendance(matches) }) : null,
      ]
        .filter(Boolean)
        .join(' · ')}
    </p>
  );
}

/** Les chiffres clés d'une édition terminée : seulement ceux qu'on connaît. */
function Summary({
  data: { edition, matches, eventMvpProfileId, topRiser },
}: {
  readonly data: EditionPageData;
}) {
  const { t } = useI18n();
  const winner = winnerLabel({ ...edition, finalGames: matches }, t('community.name'));
  const final = finalOf(matches);
  const figures: KeyFigure[] = [
    ...(winner === null ? [] : [{ label: t('edition.winner'), value: winner }]),
    ...(final === null ? [] : [{ label: t('edition.final'), value: final }]),
    ...(edition.eventMvp === null
      ? []
      : [
          {
            label: t('edition.mvp'),
            value: (
              <span className="ev-figure-mvp">
                <ProfileLink profileId={eventMvpProfileId}>{edition.eventMvp}</ProfileLink>
              </span>
            ),
          },
        ]),
    ...(topRiser === null
      ? []
      : [
          {
            label: t('edition.topRiser'),
            value: (
              <>
                <ProfileLink profileId={topRiser.profileId}>{topRiser.nickname}</ProfileLink>{' '}
                <span className="ev-figure-gain">+{topRiser.gain}</span>
              </>
            ),
          },
        ]),
  ];
  return <Figures figures={figures} />;
}

/** Le pseudo d'un joueur, qui mène à son profil ; du texte s'il n'en a pas. */
function ProfileLink({
  profileId,
  children,
}: {
  readonly profileId: string | null;
  readonly children: ReactNode;
}) {
  if (profileId === null) return children;
  return (
    <Link className="ev-profile-link" to={`/player/${profileId}`}>
      {children}
    </Link>
  );
}

/** Où aller depuis l'édition : son dernier récap, et le lien saisi par l'admin. */
function Links({
  url,
  lastRecapId,
}: { readonly url: string | null } & Pick<EditionPageData, 'lastRecapId'>) {
  const { t } = useI18n();
  const external = externalAddress(url);
  if (external === null && lastRecapId === null) return null;
  return (
    <p className="ev-links">
      {lastRecapId !== null && <Link to={`/recap/${lastRecapId}`}>{t('edition.toRecap')}</Link>}
      {external !== null && (
        <a href={external.href} target="_blank" rel="noreferrer">
          {t('edition.externalSite', { site: external.host })}
        </a>
      )}
    </p>
  );
}

/** Les chiffres clés d'une ligue en cours : son leader, sa journée en cours, son prochain match. */
function LeagueSummary({
  league,
  matches,
  scheduled,
}: {
  readonly league: readonly LeagueTableRow[];
  readonly matches: EditionPageData['matches'];
  readonly scheduled: readonly ScheduledMatch[];
}) {
  const { t } = useI18n();
  const writeKickoff = useKickoffText();
  const leader = leaderOf(league);
  const next = nextScheduledMatch(scheduled);
  const matchday = currentMatchday(next, matches);
  const figures: KeyFigure[] = [
    ...(leader === null
      ? []
      : [
          {
            label: t('edition.leader'),
            value: (
              <TeamLink teamId={leader.permanent?.id}>
                {leader.permanent?.name ?? leader.team}
              </TeamLink>
            ),
            detail: t('edition.leader.record', { wins: leader.wins, losses: leader.losses }),
          },
        ]),
    ...(matchday === null ? [] : [{ label: t('edition.currentMatchday'), value: matchday }]),
    ...(next === null
      ? []
      : [
          {
            label: t('edition.nextMatch'),
            value: <TagMatchup teams={next.teams} />,
            detail: writeKickoff(next.startsAt),
          },
        ]),
  ];
  return <Figures figures={figures} />;
}

function Figures({ figures }: { readonly figures: readonly KeyFigure[] }) {
  if (figures.length === 0) return null;
  return (
    <div className="ev-figures">
      <KeyFigures figures={figures} />
    </div>
  );
}

/** Les onglets d'une édition : un onglet sans contenu ne paraît pas. */
function Results({
  data,
  league,
  scheduled,
}: {
  readonly data: EditionPageData;
  readonly league: readonly LeagueTableRow[];
  readonly scheduled: readonly ScheduledMatch[];
}) {
  const { t } = useI18n();
  const { edition, matches, standings } = data;
  const inMatchdays = isLeague(edition.type);
  const isInhouse = edition.type === 'inhouse';
  // Une ligue dure plusieurs soirées : le même classement y porte un autre nom (glossaire).
  const standingsName = t(inMatchdays ? 'edition.standings.league' : 'edition.standings');
  // Une équipe d'un soir peut porter le nom d'une équipe permanente : sa couleur n'est pas la sienne.
  const colors = teamsAreRosters(edition.type) ? data.teamColors : [];
  // L'onglet vit dans l'adresse : un lien partagé garde la vue (ADR 0019).
  const [params, setParams] = useSearchParams();
  const tabs = [
    ...(matches.length > 0 || scheduled.length > 0
      ? [
          {
            id: 'matches',
            label: t(inMatchdays ? 'edition.tab.matchdays' : 'edition.matches'),
            content: (
              <Matches
                matches={matches}
                scheduled={scheduled}
                streamed={edition.streamed}
                type={edition.type}
                inMatchdays={inMatchdays}
                colors={colors}
                cards={data.cards}
              />
            ),
          },
        ]
      : []),
    ...(standings.length > 0 || league.length > 0
      ? [
          {
            id: 'standings',
            label: t('edition.tab.standings'),
            content: (
              <div className="ev-matchdays">
                {league.length > 0 && (
                  <Block>
                    <LeagueTable rows={league} />
                  </Block>
                )}
                {standings.length > 0 && (
                  <section aria-label={standingsName}>
                    {league.length > 0 && <SectionTitle>{standingsName}</SectionTitle>}
                    <Block>
                      <Standings rows={standings} name={standingsName} />
                    </Block>
                  </section>
                )}
              </div>
            ),
          },
        ]
      : []),
    ...(matches.length > 0
      ? [
          {
            id: 'teams',
            label: t(isInhouse ? 'edition.tab.teams.night' : 'edition.tab.teams'),
            content: (
              <Teams
                teams={ratedEditionTeams(data)}
                isInhouse={isInhouse}
                colors={colors}
                cardsUnread={data.cards === null}
              />
            ),
          },
        ]
      : []),
    ...(edition.scoring === null
      ? []
      : [
          {
            id: 'format',
            label: t('edition.tab.format'),
            content: <Format scoring={edition.scoring} type={edition.type} />,
          },
        ]),
  ];
  const [first] = tabs;
  const selected = tabs.find((tab) => tab.id === params.get('tab')) ?? first;
  if (selected === undefined) return null;

  return (
    <Tabs
      label={t('edition.tabs', { name: edition.name })}
      tabs={tabs}
      selected={selected.id}
      onSelect={(id) => {
        setParams(id === first?.id ? {} : { tab: id }, { replace: true });
      }}
    >
      {selected.content}
    </Tabs>
  );
}
