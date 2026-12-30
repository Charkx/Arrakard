import {
  awaitsResults,
  editionStatus,
  finalBracket,
  isExternal,
  isLeague,
  isLeagueTeam,
  registrationsListed,
  registrationsOpen,
  teamKey,
  teamsAreRosters,
} from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useRegistrations } from '../../data/use-registration.ts';
import { useEveryMinute } from '../../shared/edition-start.ts';
import { focusArea } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { profileCheck } from '../../shared/identity/profile-check.ts';
import { permanentTeam } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Fold } from '../../shared/layout/Fold.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { Highlights } from '../../shared/highlights/Highlights.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { ModuleTitle, SectionTitle } from '../../shared/layout/Titles.tsx';
import { leagueTable, type LeagueTableRow } from '../../shared/league-table.ts';
import { seriesRows } from '../../shared/matchup/series-rows.ts';
import { usePageTitle } from '../../shared/page-title.ts';
import { comingMatches } from '../../shared/scheduled-matches.ts';
import { todayInParis } from '../../shared/today.ts';
import { Banner, EmptyBanner } from './Banner.tsx';
import { BestKdas } from './BestKdas.tsx';
import {
  editionHighlights,
  editionNightRecords,
  latestFirst,
  ratedEditionTeams,
  type EditionPageData,
} from './edition.ts';
import { EditionRecap } from './EditionRecap.tsx';
import { FinalBracket } from './FinalBracket.tsx';
import { Format } from './Format.tsx';
import { Matches } from './Matches.tsx';
import { Neighbors } from './Neighbors.tsx';
import { Participants } from './Participants.tsx';
import { Registered } from './Registered.tsx';
import { Standings } from './Standings.tsx';
import { TeamTable } from './TeamTable.tsx';
import { Upcoming } from './Upcoming.tsx';
import './edition.css';

const loadEdition = (source: DataSource, editionId: string): Promise<EditionPageData | null> =>
  source.loadEdition(editionId);

/**
 * La page d'une édition (cas d'usage V4), au design de la maquette V2 : la soirée se revit, et son
 * récap y est (ADR 0080). Adresse de la v1 : /event/:id.
 */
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
      className="ev-page"
      status={loaded.status}
      error={t('edition.error')}
      onRetry={loaded.retry}
      header={loaded.status !== 'ready' && <EmptyBanner />}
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
          // D'un événement au suivant, la page repart de zéro : filtre et séries ouvertes.
          <Edition key={loaded.data.edition.editionId} data={loaded.data} />
        ))}
    </LoadArea>
  );
}

function Edition({ data }: { readonly data: EditionPageData }) {
  const { t } = useI18n();
  const { edition, matches, participants } = data;
  // Affiché, jamais enregistré : la règle est celle du domaine (ADR 0013, ADR 0027).
  const today = todayInParis();
  const status = editionStatus(edition, today);
  useEveryMinute(edition.startTime !== null && awaitsResults(edition, today));
  // Le jour de la soirée, la liste reste sans le bouton (ADR 0054).
  const listed = registrationsListed(edition, today);
  const registrations = useRegistrations(edition, {
    listed,
    open: registrationsOpen(edition, today),
  });
  const league = leagueTable(data, today);
  // Une équipe d'un soir peut porter le nom d'une équipe permanente : sa couleur n'est pas la sienne.
  const colors = teamsAreRosters(edition.type) ? data.teamColors : [];
  const nameOf = (team: string) => permanentTeam(colors, team)?.name ?? team;
  const hasResults =
    matches.length > 0 ||
    data.standings.length > 0 ||
    league.length > 0 ||
    // Terminée, une ligue n'a plus de match à venir ; ceux qu'un admin a annulés ou déclarés
    // forfait restent (ADR 0064).
    data.scheduledMatches.some(({ ruling }) => ruling !== null) ||
    (status !== 'completed' && comingMatches(data.scheduledMatches).length > 0);

  return (
    <>
      <Banner
        data={data}
        status={status}
        today={today}
        league={league}
        colors={colors}
        nameOf={nameOf}
        registrations={registrations}
      />

      {listed && <Registered registered={registrations.registered} capacity={edition.capacity} />}

      {isExternal(edition.type) ? (
        // À venir et sans participant, il n'y a rien à montrer, comme sans match.
        (participants.length > 0 || status !== 'upcoming') && (
          <Participants {...data} season={edition} />
        )
      ) : hasResults ? (
        <Results
          data={data}
          isOver={status === 'completed'}
          league={league}
          colors={colors}
          nameOf={nameOf}
        />
      ) : (
        status !== 'upcoming' && (
          <Block>
            <p className="empty-state">{t('edition.noMatch')}</p>
          </Block>
        )
      )}
      <Neighbors editionId={edition.editionId} />
    </>
  );
}

/** Ce que l'édition a donné ; une partie sans contenu ne paraît pas. */
function Results({
  data,
  isOver,
  league,
  colors,
  nameOf,
}: {
  readonly data: EditionPageData;
  readonly isOver: boolean;
  readonly league: readonly LeagueTableRow[];
  readonly colors: EditionPageData['teamColors'];
  readonly nameOf: (team: string) => string;
}) {
  const { t } = useI18n();
  const { edition, matches, scheduledMatches, recaps } = data;
  const isInhouse = edition.type === 'inhouse';
  const teams = ratedEditionTeams(data);
  const players = new Map(
    teams.flatMap((team) => team.players.map((player) => [player.playerId, player] as const)),
  );
  const hasProfile = profileCheck(data);
  const cards = new Map(data.cards?.map((card) => [card.playerId, card]));
  const tierOf = (playerId: string) => cards.get(playerId)?.tier ?? null;
  const roleOf = (playerId: string) =>
    players.get(playerId)?.role ?? cards.get(playerId)?.role ?? null;

  const rows = seriesRows(edition.type, matches, colors);
  const lines = latestFirst(
    rows,
    scheduledMatches.filter(({ ruling }) => ruling !== null),
  );
  // Un oubli de saisie n'annonce pas de match dans une ligue terminée.
  const upcoming = isOver ? [] : comingMatches(scheduledMatches);
  const highlights = editionHighlights(matches);
  const bracket = isInhouse ? null : finalBracket(rows, league);

  const leagueStandings = league.length > 0 && (
    <Block>
      <ModuleTitle level={2}>
        {t(isOver ? 'edition.league.over' : 'edition.league.ongoing')}
      </ModuleTitle>
      <TeamTable
        name={t('edition.leagueStandings')}
        hasProfile={hasProfile}
        columns={[t('edition.col.series'), t('edition.col.games')]}
        rows={league.map((row) => ({
          ...row,
          difference: row.gameDifference,
          players: teams
            .filter(({ team }) => isLeagueTeam(row, team))
            .flatMap((team) => team.players)
            .filter((player, i, all) => all.findIndex((p) => p.playerId === player.playerId) === i),
        }))}
      />
    </Block>
  );
  const nightTeams = isInhouse && matches.length > 0 && (
    <Block>
      <ModuleTitle level={2}>{t('edition.nightTeams')}</ModuleTitle>
      <TeamTable
        name={t('edition.nightTeams')}
        hasProfile={hasProfile}
        columns={[t('edition.col.matches'), t('edition.col.killDifference')]}
        rows={editionNightRecords(matches).map(({ killDifference, ...row }) => ({
          ...row,
          permanent: undefined,
          difference: killDifference,
          players: teams.find(({ team }) => teamKey(team) === teamKey(row.team))?.players ?? [],
        }))}
      />
    </Block>
  );
  const kdas = matches.length > 0 && (
    <Block>
      <BestKdas matches={matches} players={players} hasProfile={hasProfile} />
    </Block>
  );
  const recap = recaps.length > 0 && (
    <Block>
      <EditionRecap recaps={recaps} roleOf={roleOf} hasProfile={hasProfile} />
    </Block>
  );
  // Une ligue en cours montre d'abord où elle en est : sa table est déjà en haut.
  const isOngoingLeague = isLeague(edition.type) && !isOver;
  const teamTable = isOngoingLeague ? false : leagueStandings || nightTeams;

  const matchesTitle = t(isInhouse ? 'edition.matches.all.games' : 'edition.matches.all.series');
  const sections: readonly PageSection[] = [
    {
      id: 'highlights',
      label: t('edition.jump.highlights'),
      title: t(isOver ? 'edition.highlights' : 'edition.highlights.ongoing'),
      content: highlights.length > 0 && (
        <Highlights
          highlights={highlights}
          nameOf={nameOf}
          tierOf={tierOf}
          hasProfile={hasProfile}
        />
      ),
    },
    {
      id: 'bracket',
      label: t('edition.jump.bracket'),
      title: t('edition.bracket'),
      content: bracket && <FinalBracket columns={bracket} colors={colors} />,
    },
  ];
  const history: PageSection = {
    id: 'series',
    label: t('edition.jump.series'),
    title: matchesTitle,
    action: <span className="ev-hint">{t('edition.matches.hint')}</span>,
    content: lines.length > 0 && (
      <Matches
        editionId={edition.editionId}
        type={edition.type}
        lines={lines}
        label={matchesTitle}
        colors={colors}
        tierOf={tierOf}
        hasProfile={hasProfile}
      />
    ),
  };

  return (
    <>
      <Jumps sections={[...sections, history]} />
      {isOngoingLeague && (
        <Pair>
          {leagueStandings}
          {upcoming.length > 0 && (
            <Block>
              <Upcoming matches={upcoming} streamed={edition.streamed} colors={colors} />
            </Block>
          )}
        </Pair>
      )}
      {sections.map((section) => (
        <Section key={section.id} {...section} />
      ))}
      <Pair>
        {teamTable || kdas}
        {/* Sans récap, les meilleurs KDA prennent sa place. */}
        {recap || (teamTable && kdas)}
      </Pair>
      <Section {...history} />
      <Points data={data} />
    </>
  );
}

interface PageSection {
  readonly id: string;
  /** Son nom court, dans la barre du téléphone. */
  readonly label: string;
  readonly title: string;
  readonly action?: ReactNode;
  /** Vide, la section ne paraît pas. */
  readonly content: ReactNode;
}

function Section({ id, title, action, content }: PageSection) {
  if (!content) return null;
  return (
    <section id={id} className="ev-section" aria-label={title}>
      <SectionTitle action={action}>{title}</SectionTitle>
      {content}
    </section>
  );
}

/** Deux boîtes côte à côte ; une seule prend toute la largeur. */
function Pair({ children }: { readonly children: readonly ReactNode[] }) {
  return children.some(Boolean) && <div className="ev-pair">{children}</div>;
}

/** Sur un petit écran, une barre qui suit le défilement et mène aux parties de la page. */
function Jumps({ sections }: { readonly sections: readonly PageSection[] }) {
  const { t } = useI18n();
  const shown = sections.filter(({ content }) => Boolean(content));
  if (shown.length < 3) return null;
  return (
    <nav className="ev-jumps" aria-label={t('edition.jump')}>
      {shown.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            const section = document.getElementById(id);
            section?.scrollIntoView();
            focusArea(section, { preventScroll: true });
          }}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

/** Le classement des joueurs en points, et le barème qui les donne (glossaire), à déplier. */
function Points({ data }: { readonly data: EditionPageData }) {
  const { t } = useI18n();
  const { edition, standings } = data;
  // Une ligue dure plusieurs soirées : le même classement y porte un autre nom (glossaire).
  const name = t(isLeague(edition.type) ? 'edition.standings.league' : 'edition.standings');
  if (standings.length === 0 && edition.scoring === null) return null;
  return (
    <Block>
      {standings.length > 0 && (
        <Fold summary={name}>
          <Standings rows={standings} name={name} hasProfile={profileCheck(data)} />
        </Fold>
      )}
      {edition.scoring !== null && (
        <Fold summary={t('edition.format')}>
          <Format scoring={edition.scoring} type={edition.type} />
        </Fold>
      )}
    </Block>
  );
}
