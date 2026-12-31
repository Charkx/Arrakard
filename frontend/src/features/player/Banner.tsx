import { computeTotals, mostPlayedChampions } from '@arrakis/backend/domain';
import { type CSSProperties, type ReactNode, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageBackdrop } from '../../shared/banner/PageBackdrop.tsx';
import { ChampionSplash } from '../../shared/components/ChampionSplash.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { BADGE_SHAPES } from '../../shared/identity/badge-shapes.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { RoleIcon } from '../../shared/identity/RoleIcon.tsx';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { TeamLink } from '../../shared/identity/TeamLink.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import {
  gamesTold,
  playerPath,
  teammatesIn,
  type PlayedMatch,
  type PlayerPageData,
  type PlayerProfile,
  type PlayerSeason,
  type SeasonRanking,
  type ShownTeammate,
  type WonTitle,
} from './player.ts';
import { SeasonLinks } from './SeasonLinks.tsx';

/** Les titres montrés avant d'ouvrir leur liste. */
const SHOWN_TITLES = 2;

/**
 * À partir de combien de parties la bannière montre un pourcentage de victoires ; en dessous, un seul
 * match le ferait bondir, et elle montre le nombre de champions (maquette). Un choix d'affichage, pas
 * le minimum du classement (`LEADERBOARD_MIN_GAMES`), même s'il vaut cinq lui aussi.
 */
const GAMES_FOR_WINRATE = 5;

/** La bannière tant qu'on ne sait pas de qui est la page : chaque chose y a déjà sa place. */
export function WaitingBanner() {
  const { t } = useI18n();
  return (
    <header className="ak-page-banner pp-banner">
      <PageBackdrop />
      <Trail parent={{ to: '/players', label: t('nav.players') }} current={t('profile.title')} />
      <div className="pp-banner-main">
        <PlayerAvatar playerId={null} nickname="" tier={null} />
        <div className="pp-who">
          <h1 className="pp-name">{t('profile.title')}</h1>
        </div>
      </div>
      <div className="pp-banner-foot" />
    </header>
  );
}

/** La bannière d'un joueur : qui il est, avec qui il joue, ce qu'il a gagné. */
export function Banner({
  player,
  profile,
  selected,
  isCurrent,
  ranking,
  isBrief,
  children,
}: {
  readonly player: PlayerPageData;
  /** Son profil dans la saison montrée. */
  readonly profile: PlayerProfile;
  /** La saison choisie ; null : sa carrière. */
  readonly selected: PlayerSeason | null;
  readonly isCurrent: boolean;
  readonly ranking: SeasonRanking | undefined;
  /** Sur téléphone, laisse la place à la carte qui monte de palier. */
  readonly isBrief: boolean;
  /** Ce qui suit son identité : son compte Riot, et ses boutons s'il n'a pas de carte. */
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  const { matches, seasons, story } = player;
  const { playerId, nickname, season } = profile;
  const told =
    selected === null ? matches : matches.filter((m) => m.seasonId === selected.seasonId);
  const titles = story?.titles.filter(
    (title) => selected === null || title.seasonId === selected.seasonId,
  );

  return (
    <header
      className={`ak-page-banner pp-banner ${isBrief ? 'pp-banner--brief' : ''}`}
      style={
        profile.teamColor === null
          ? undefined
          : ({ '--banner-color': profile.teamColor } as CSSProperties)
      }
    >
      <Backdrop champion={mostPlayedChampions(told)[0]?.champion ?? null} />
      <div className="pp-banner-trail ak-banner-text">
        <Trail parent={{ to: '/players', label: t('nav.players') }} current={nickname} />
      </div>
      <div className="pp-banner-main">
        <PlayerAvatar playerId={playerId} nickname={nickname} tier={season?.tier ?? null} />
        <div className="pp-who ak-banner-text">
          <h1 className="pp-name">{nickname}</h1>
          <Identity profile={profile} isCurrent={isCurrent} ranking={ranking} />
          {children}
        </div>
        <div className="pp-crew ak-banner-text">
          <Crew
            player={player}
            profile={profile}
            selected={selected}
            isCurrent={isCurrent}
            ranking={ranking}
          />
          <AllTimeFigures matches={matches} seasonCount={seasons.length} />
        </div>
      </div>
      <div className="pp-banner-foot">
        {/* La clé referme la liste quand on change de saison. */}
        {titles && titles.length > 0 && <Titles key={selected?.seasonId} titles={titles} />}
        {/* Une seule saison : elle est toute sa carrière. */}
        {seasons.length > 1 && (
          <div className="ak-banner-text">
            <SeasonLinks seasons={seasons} selected={selected} />
          </div>
        )}
      </div>
    </header>
  );
}

/** Le ciel étoilé de la charte (ADR 0076), et le champion qu'il joue le plus. Un décor. */
function Backdrop({ champion }: { readonly champion: string | null }) {
  return (
    <PageBackdrop>
      {champion !== null && <ChampionSplash key={champion} champion={champion} loading="eager" />}
    </PageBackdrop>
  );
}

/** Son palier, son rôle et son rang ; ce qui manque ne laisse pas de trou. */
function Identity({
  profile: { season, seasonId, seasonName },
  isCurrent,
  ranking,
}: {
  readonly profile: PlayerProfile;
  readonly isCurrent: boolean;
  readonly ranking: SeasonRanking | undefined;
}) {
  const { t } = useI18n();
  if (season === null) return null;
  const position = ranking?.position;
  return (
    <p className="pp-identity">
      <TierLabel tier={season.tier} />
      <span className="pp-role">
        <span aria-hidden="true">
          <RoleIcon role={season.role} />
        </span>
        {t(`lb.role.${season.role}`)}
      </span>
      {position && (
        <span className="pp-rank">
          <Link to={isCurrent ? '/leaderboard' : `/album/${seasonId ?? ''}`}>
            <b>{t('profile.rank', { rank: position.rank })}</b>{' '}
            <small>
              {isCurrent
                ? t('profile.rank.of', { n: position.rankedCount })
                : t('profile.rank.in', { season: seasonName ?? '' })}
            </small>
          </Link>
        </span>
      )}
    </p>
  );
}

/**
 * Son équipe dans la saison montrée, et ses coéquipiers ; sans équipe, ceux avec qui il a joué, sous
 * l'écu d'Arrakis. La maquette y écrit « Joue en In House » : la page ne le dit que s'il y a joué.
 */
function Crew({
  player,
  profile,
  selected,
  isCurrent,
  ranking,
}: {
  readonly player: PlayerPageData;
  readonly profile: PlayerProfile;
  readonly selected: PlayerSeason | null;
  readonly isCurrent: boolean;
  readonly ranking: SeasonRanking | undefined;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const { teamTag, teamName, teamId, teamColor } = profile;
  if (teamTag === null && profile.season === null && player.matches.length === 0) return null;
  const playsInHouse = gamesTold(player.matches, profile).some(
    ({ editionType }) => editionType === 'inhouse',
  );
  const kind = teamTag !== null ? 'team' : playsInHouse ? 'inhouse' : 'none';
  // Toutes saisons confondues, comme dans la maquette.
  const teamTitles =
    teamTag === null
      ? 0
      : (player.story?.titles.filter((title) => title.teamTag === teamTag).length ?? 0);
  const crew = teammatesIn(player, profile, ranking);
  return (
    <div className="pp-crew-row">
      <div className="pp-crew-team">
        {teamTag === null ? (
          <TeamCrest teamTag="A" color="var(--brand-violet-text)" />
        ) : (
          <TeamCrest
            teamTag={teamTag}
            color={teamColor ?? undefined}
            teamId={teamId ?? undefined}
          />
        )}
        <span>
          {teamTag === null ? (
            <b>{t('community.name')}</b>
          ) : (
            <b>
              <TeamLink teamId={teamId ?? undefined}>{teamName ?? teamTag}</TeamLink>
            </b>
          )}
          <small>
            {isCurrent
              ? t(`profile.crew.${kind}`)
              : t(`profile.crew.${kind}.past`, { season: profile.seasonName ?? '' })}
            {teamTitles > 0 && (
              <>
                {' · '}
                <span className="pp-crew-titles">
                  {t(`profile.crew.titles.${plural(teamTitles)}`, { n: teamTitles })}
                </span>
              </>
            )}
          </small>
        </span>
      </div>
      {crew !== null && crew.teammates.length > 0 && (
        <div className="pp-mates">
          {crew.playedFor === 'anyTeam' && (
            <small aria-hidden="true">{t('profile.mates.anyTeam')}</small>
          )}
          <ul aria-label={t(`profile.mates.${crew.playedFor}`)}>
            {crew.teammates.map((mate) => (
              <li key={mate.playerId}>
                <Mate mate={mate} seasonId={selected?.seasonId ?? null} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Un coéquipier : son avatar, qui mène à sa page dans la même saison. */
function Mate({
  mate: { playerId, nickname, role, tier, hasProfile },
  seasonId,
}: {
  readonly mate: ShownTeammate;
  readonly seasonId: string | null;
}) {
  const { t } = useI18n();
  const name = `${nickname}, ${t(`lb.role.${role}`)}`;
  const face = <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={role} />;
  return hasProfile ? (
    <Link to={playerPath(playerId, seasonId)} aria-label={name} title={name}>
      {face}
    </Link>
  ) : (
    <span role="img" aria-label={name} title={name}>
      {face}
    </span>
  );
}

/** Ses totaux de carrière, hors saison compris : les mêmes sous chaque saison, donc nommés. */
function AllTimeFigures({
  matches,
  seasonCount,
}: {
  readonly matches: readonly PlayedMatch[];
  readonly seasonCount: number;
}) {
  const { t, language } = useI18n();
  const titleId = useId();
  if (matches.length === 0) return null;
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const { games, winrate, kda } = computeTotals(matches);
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="pp-all-time">
        {t('profile.allTime.figures')}
      </h2>
      <KeyFigures
        figures={[
          { label: t('profile.m.games'), value: games },
          games < GAMES_FOR_WINRATE
            ? { label: t('profile.champions'), value: mostPlayedChampions(matches).length }
            : {
                label: t('profile.stats.wins'),
                value: new Intl.NumberFormat(locale, { style: 'percent' }).format(winrate / 100),
              },
          {
            label: t('profile.m.kda'),
            value: new Intl.NumberFormat(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }).format(kda),
          },
          ...(seasonCount > 0 ? [{ label: t('album.seasons'), value: seasonCount }] : []),
        ]}
      />
    </section>
  );
}

/** Ses titres gagnés (glossaire), en doré : les derniers, puis tous. */
function Titles({ titles }: { readonly titles: readonly WonTitle[] }) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const [isOpen, setIsOpen] = useState(false);
  const hidden = titles.length - SHOWN_TITLES;
  return (
    <ul className="pp-titles ak-banner-text" aria-label={t('profile.titles')}>
      {titles.slice(0, isOpen ? undefined : SHOWN_TITLES).map(({ editionId, name }) => (
        <li key={editionId}>
          <Link to={`/event/${editionId}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {BADGE_SHAPES.champion}
            </svg>
            {name}
          </Link>
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={t(`profile.titles.more.${plural(hidden)}`, { n: hidden })}
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            {isOpen ? '−' : '+'} {hidden}
          </button>
        </li>
      )}
    </ul>
  );
}
