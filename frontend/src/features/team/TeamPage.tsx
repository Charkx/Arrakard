import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import { useCardDetails } from '../../data/use-card-details.ts';
import type { DataSource } from '../../data/data-source.ts';
import { PageBackdrop } from '../../shared/banner/PageBackdrop.tsx';
import { ChampionSplash } from '../../shared/components/ChampionSplash.tsx';
import { Highlights } from '../../shared/highlights/Highlights.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { profileCheck } from '../../shared/identity/profile-check.ts';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import { compareScheduled, leftToPlay } from '../../shared/scheduled-matches.ts';
import { leagueTable, type LeagueTableRow } from '../../shared/league-table.ts';
import { NamedTeam } from '../../shared/identity/NamedTeam.tsx';
import { todayInParis } from '../../shared/today.ts';
import { usePageTitle } from '../../shared/page-title.ts';
import { CardTile } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { FormerPlayers } from './FormerPlayers.tsx';
import { TeamStory } from './TeamStory.tsx';
import {
  benchOf,
  startersOf,
  teamAverage,
  teamEditions,
  teamPast,
  type TeamEdition,
  type TeamLeague,
  type TeamMember,
  type TeamPageData,
  type TeamPast,
} from './team.ts';
import './team.css';

const loadTeam = (source: DataSource, teamId: string): Promise<TeamPageData | null> =>
  source.loadTeam(teamId);

/** La page d'une équipe (cas d'usage V5), au design de la maquette V2. */
export function TeamPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const loaded = useLoaded(loadTeam, id);
  usePageTitle(
    loaded.status !== 'ready' ? t('team.title') : (loaded.data?.name ?? t('team.notFound')),
  );

  return (
    <LoadArea
      className="lb-page"
      status={loaded.status}
      error={t('team.error')}
      onRetry={loaded.retry}
      header={
        loaded.status !== 'ready' && (
          <header>
            <Trail
              parent={{ to: '/leaderboard', label: t('lb.title') }}
              current={t('team.title')}
            />
            <h1 className="tm-title">{t('team.title')}</h1>
          </header>
        )
      }
      loading={<EmptyBlock size="large" />}
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <NotFound
            title={t('team.notFound')}
            message={t('team.notFound.message')}
            back={t('edition.toLeaderboard')}
          />
        ) : (
          <Team team={loaded.data} />
        ))}
    </LoadArea>
  );
}

function Team({ team }: { readonly team: TeamPageData }) {
  const { t } = useI18n();
  const editions = teamEditions(team);
  const bench = benchOf(team.roster);
  const past = teamPast(team);
  const table = team.league === null ? [] : leagueTable(team.league, todayInParis());
  const hasProfile = profileCheck(team);
  return (
    <>
      <div
        className={`ak-page-banner tm-banner ${team.color === null ? '' : 'tm-banner--colored'}`}
        style={
          team.color === null ? undefined : ({ '--banner-color': team.color } as CSSProperties)
        }
      >
        <PageBackdrop>
          {past.champion !== null && <ChampionSplash champion={past.champion} loading="eager" />}
        </PageBackdrop>
        <div className="ak-banner-text">
          <Header team={team} past={past} table={table} />
        </div>
        {/* Une équipe archivée n'a plus de joueurs : elle garde ses matchs. */}
        {!team.archived && <Starters team={team} />}
      </div>
      {past.highlights.length > 0 && (
        <section aria-label={t('team.moments')}>
          <SectionTitle>{t('team.moments')}</SectionTitle>
          <Highlights
            highlights={past.highlights}
            nameOf={(text) => permanentTeam([team, ...team.teamColors], text)?.name ?? text}
            tierOf={(playerId) => team.tiers.get(playerId) ?? null}
            hasProfile={hasProfile}
          />
        </section>
      )}
      {bench.length > 0 && (
        <section aria-label={t('team.bench')}>
          <SectionTitle>{t('team.bench')}</SectionTitle>
          <ul className="ak-tiles">
            {bench.map((member) => (
              <Member key={member.playerId} member={member} />
            ))}
          </ul>
        </section>
      )}
      {team.league !== null && <League league={team.league} table={table} teamId={team.teamId} />}
      <FormerPlayers players={past.formerPlayers} tiers={team.tiers} hasProfile={hasProfile} />
      <section aria-label={t('team.matches')}>
        <SectionTitle>{t('team.matches')}</SectionTitle>
        {editions.length === 0 ? (
          <Block>
            <p className="empty-state">{t('team.noMatch')}</p>
          </Block>
        ) : (
          <div className="tm-editions">
            {editions.map((edition) => (
              <EditionMatches key={edition.editionId} edition={edition} colors={team.teamColors} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/** Sa ligue en cours : ce qu'il lui reste à y jouer, et le classement où elle est mise en avant. */
function League({
  league,
  table,
  teamId,
}: {
  readonly league: TeamLeague;
  readonly table: readonly LeagueTableRow[];
  readonly teamId: string;
}) {
  const { t } = useI18n();
  const { edition, scheduledMatches, teamColors } = league;
  // Un match annulé ou perdu par forfait se lit sur la page de la ligue.
  const scheduled = leftToPlay(scheduledMatches)
    .filter(({ teams }) => teams.some(({ id }) => id === teamId))
    .toSorted(compareScheduled);
  return (
    <div className="tm-league">
      {scheduled.length > 0 && (
        <section aria-label={t('team.scheduled')}>
          <SectionTitle>{t('team.scheduled')}</SectionTitle>
          <Block>
            <ol className="tm-matches">
              {scheduled.map((match) => (
                <li key={match.scheduledMatchId}>
                  <ScheduledMatchup match={match} streamed={edition.streamed} colors={teamColors} />
                </li>
              ))}
            </ol>
          </Block>
        </section>
      )}
      <section aria-label={t('team.league')}>
        <SectionTitle>{t('team.league')}</SectionTitle>
        <Block>
          <h3 className="tm-edition">
            <Link to={`/event/${edition.editionId}`}>{edition.name}</Link>
          </h3>
          <ol className="tm-standings">
            {table.map(({ rank, team, wins, losses, permanent }) => (
              <li key={team} aria-current={permanent?.id === teamId ? 'true' : undefined}>
                <span className="tm-rank">{rank}</span>
                <NamedTeam team={team} permanent={permanent} className="tm-standing-name" />
                <span className="tm-record">{t('edition.leader.record', { wins, losses })}</span>
              </li>
            ))}
          </ol>
        </Block>
      </section>
    </div>
  );
}

/** Qui elle est, ce qu'elle a gagné, où elle en est. */
function Header({
  team,
  past: { record, titles, firstSeason },
  table,
}: {
  readonly team: TeamPageData;
  readonly past: TeamPast;
  /** Le classement de sa ligue en cours ; vide sans ligue. */
  readonly table: readonly LeagueTableRow[];
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const played = record.wins + record.losses;
  const average = teamAverage(team.roster);
  const about = [
    ...team.divisions.map((d) => t(`lb.division.${d}`)),
    firstSeason !== null && t('team.since', { season: firstSeason }),
  ];
  return (
    <header>
      <Trail parent={{ to: '/leaderboard', label: t('lb.title') }} current={team.name} />
      <div className="tm-header">
        <TeamCrest teamTag={team.tag} color={team.color ?? undefined} teamId={team.teamId} />
        <div className="tm-identity">
          <p className="tm-meta">{about.filter(Boolean).join(' · ')}</p>
          <h1 className="ak-page-banner-title">{team.name}</h1>
          {team.archived && <p className="tm-meta">{t('team.archived')}</p>}
          <TeamStory team={team} titles={titles} table={table} />
          <KeyFigures
            figures={[
              {
                label: t('team.wins'),
                value: record.wins,
                ...(played > 0 && { detail: t(`team.wins.of.${form(played)}`, { n: played }) }),
              },
              { label: t('team.titles'), value: record.titles },
              ...(average === null
                ? []
                : [{ label: t('team.rating'), value: average, detail: t('team.rating.detail') }]),
            ]}
          />
        </div>
      </div>
    </header>
  );
}

/** Ses titulaires, au bas de la bannière : une carte chacun. */
function Starters({ team }: { readonly team: TeamPageData }) {
  const { t } = useI18n();
  const starters = startersOf(team.roster);
  const isRated = starters.some((member) => member.card !== null);
  const details = useCardDetails(
    starters.filter((member) => member.card !== null).map((member) => member.playerId),
  );
  return (
    <section className="tm-starters" aria-label={t('team.starters')}>
      {team.cardsUnread && <p className="tm-note ak-banner-text">{t('edition.cards.error')}</p>}
      {starters.length === 0 && <p className="tm-note ak-banner-text">{t('team.noStarter')}</p>}
      <ul className={isRated ? 'ak-lineup' : 'ak-tiles'}>
        {starters.map((member) =>
          member.card === null ? (
            <Member key={member.playerId} member={member} />
          ) : (
            <CardTile
              key={member.playerId}
              player={{ ...member, role: member.card.role }}
              card={member.card}
              team={{ id: team.teamId, tag: team.tag, name: team.name, color: team.color }}
              season={team.seasonName}
              details={details.get(member.playerId)}
            />
          ),
        )}
      </ul>
    </section>
  );
}

function Member({ member: { playerId, nickname, status, card } }: { readonly member: TeamMember }) {
  const { t } = useI18n();
  return (
    <PlayerTile
      playerId={playerId}
      nickname={nickname}
      detail={t(`roster.${status}`)}
      rating={card?.rating ?? null}
      tier={card?.tier ?? null}
      role={card?.role}
    />
  );
}

function EditionMatches({
  edition: { editionId, name, rows },
  colors,
}: {
  readonly edition: TeamEdition;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  return (
    <Block>
      <h3 className="tm-edition">
        <Link to={`/event/${editionId}`}>{name}</Link>
      </h3>
      <ol className="tm-matches">
        {rows.map(({ score, isFinal, matchday, games }) => {
          const when = isFinal
            ? t('edition.final')
            : matchday === null
              ? null
              : t('edition.matchday', { n: matchday });
          return (
            <li key={games[0]?.matchId}>
              <MatchupTeams score={score} colors={colors} />
              <MatchupNote about={when} games={games} />
            </li>
          );
        })}
      </ol>
    </Block>
  );
}
