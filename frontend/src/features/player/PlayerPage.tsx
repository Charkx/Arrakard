import { tierProgress, type NextTier } from '@arrakis/backend/domain';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { Bar } from './Bar.tsx';
import { PlayerPosition } from './PlayerPosition.tsx';
import { WhyThisRating } from './WhyThisRating.tsx';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  byEdition,
  type MergedPlayer,
  mostRecentFirst,
  type PlayedMatch,
  type PlayerPageData,
  type PlayerProfile,
  type SeasonRatingView,
} from './player.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { ratingDelta } from '../../shared/rating-delta.ts';

/** La taille de la carte sur la maquette : 230 px de large. */
const CARD_SCALE = 0.72;

const loadPlayer = (
  source: DataSource,
  playerId: string,
): Promise<PlayerPageData | MergedPlayer | null> => source.loadPlayer(playerId);

/** Le profil d'un joueur (cas d'usage V2), au design de la maquette V2. Adresse de la v1 : /player/:id. */
export function PlayerPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const loaded = useLoaded(loadPlayer, id);

  if (loaded.status === 'loading') {
    return (
      <p className="empty-state" role="status">
        {t('common.loading')}
      </p>
    );
  }
  if (loaded.status === 'error') {
    return (
      <p className="empty-state" role="alert">
        {t('profile.error')}
      </p>
    );
  }
  if (loaded.data === null) {
    return (
      <div className="empty-state">
        <h1 className="page-title">{t('profile.notFound')}</h1>
        <p>{t('profile.notFound.message')}</p>
        <Link to="/leaderboard" className="back-link">
          {t('profile.back')}
        </Link>
      </div>
    );
  }
  if ('mergedInto' in loaded.data) {
    return <Navigate to={`/player/${loaded.data.mergedInto}`} replace />;
  }
  return <Profile profile={loaded.data.profile} matches={mostRecentFirst(loaded.data.matches)} />;
}

function Profile({
  profile,
  matches,
}: {
  readonly profile: PlayerProfile;
  readonly matches: readonly PlayedMatch[];
}) {
  const { t } = useI18n();
  const { nickname, season } = profile;

  return (
    <div className="lb-page">
      <header>
        <nav className="pp-trail" aria-label={t('profile.trail')}>
          <Link to="/players">{t('nav.players')}</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">{nickname}</span>
        </nav>

        <div className={season ? 'pp-header pp-header--card' : 'pp-header'}>
          <div className="pp-info">
            <h1 className="pp-name">{nickname}</h1>
            <Identity profile={profile} />
            {season && <SeasonFigures season={season} />}
          </div>
          {season && (
            <div className="pp-card">
              <PlayerCard
                nickname={nickname}
                initials={initialsOf(nickname)}
                rating={season.rating}
                tier={season.tier}
                teamTag={profile.teamTag}
                role={season.role}
                impact={season.impact}
                consistency={season.consistency}
                clutch={season.clutch}
                games={season.games}
                editionsPlayed={season.editionsPlayed}
                champions={season.topChampions}
                scale={CARD_SCALE}
              />
            </div>
          )}
        </div>
      </header>

      {/* Un seul onglet pour l'instant : Matchs et Statistiques arrivent avec #108. */}
      <Tabs
        label={t('profile.tabs', { name: nickname })}
        tabs={[{ id: 'note', label: t('profile.tab.note') }]}
        selected="note"
        onSelect={() => undefined}
      >
        <div className="pp-panel">
          <Block>
            {profile.seasonName === null ? (
              <p className="pp-message">{t('lb.season.none')}</p>
            ) : (
              <div className="pp-columns">
                <section aria-label={t('why.title')}>
                  <SectionTitle>{t('why.title')}</SectionTitle>
                  {season ? (
                    <WhyThisRating breakdown={season.breakdown} role={season.role} />
                  ) : (
                    <p className="pp-message">{t('profile.noGames')}</p>
                  )}
                </section>
                <section aria-label={t('position.title', { name: nickname })}>
                  <SectionTitle>{t('position.title', { name: nickname })}</SectionTitle>
                  <PlayerPosition playerId={profile.playerId} />
                </section>
              </div>
            )}
          </Block>

          <section aria-label={t('profile.history')}>
            <SectionTitle>{t('profile.history')}</SectionTitle>
            <History matches={matches} />
          </section>
        </div>
      </Tabs>
    </div>
  );
}

/** Palier, équipe et rôle, sur une ligne ; ce qui manque ne laisse pas de trou. */
function Identity({ profile }: { readonly profile: PlayerProfile }) {
  const { t } = useI18n();
  const { season, teamTag, teamName } = profile;
  if (season === null && teamTag === null) return null;
  return (
    <p className="pp-identity">
      {season && <TierLabel tier={season.tier} />}
      {teamTag !== null && <TeamCrest teamTag={teamTag} />}
      {teamName !== null && <span className="pp-team">{teamName}</span>}
      {season && <span>· {t(`lb.role.${season.role}`)}</span>}
    </p>
  );
}

function SeasonFigures({ season }: { readonly season: SeasonRatingView }) {
  const { t, language } = useI18n();
  const plural = usePluralForm();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const delta = ratingDelta(season);
  const { nextTier } = season.breakdown;
  const progress = tierProgress(season.rating);

  return (
    <>
      <KeyFigures
        figures={[
          {
            label: t('profile.m.rating'),
            value: season.rating,
            ...(delta !== 0 && {
              detail: (
                <>
                  <strong className={delta > 0 ? 'pp-up' : 'pp-down'}>
                    {delta > 0 ? '+' : ''}
                    {delta}
                  </strong>{' '}
                  {t('profile.sinceLastEdition')}
                </>
              ),
            }),
          },
          {
            label: t('profile.m.winrate'),
            value: new Intl.NumberFormat(locale, { style: 'percent' }).format(season.winrate / 100),
            detail: t('profile.m.winLoss', { w: season.wins, l: season.losses }),
          },
          {
            label: t('profile.m.kda'),
            value: new Intl.NumberFormat(locale, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(season.kda),
          },
          {
            label: t('profile.m.games'),
            value: season.games,
            detail: t(plural(season.editionsPlayed) === 'one' ? 'card.edition' : 'card.editions', {
              n: season.editionsPlayed,
            }),
          },
        ]}
      />
      {nextTier && progress !== null && <TowardsNextTier nextTier={nextTier} progress={progress} />}
      <dl className="pp-subratings">
        <SubRating label={t('profile.attr.impact')} value={season.impact} />
        <SubRating label={t('profile.attr.consistency')} value={season.consistency} />
        <SubRating label={t('profile.attr.clutch')} value={season.clutch} />
      </dl>
    </>
  );
}

function TowardsNextTier({
  nextTier,
  progress,
}: {
  readonly nextTier: NextTier;
  /** La part du chemin déjà faite, de 0 à 1. */
  readonly progress: number;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  // La phrase garde son `{points}` : la valeur s'y glisse en gras.
  const [before, after] = t('profile.next').split('{points}');
  const points = t(`profile.next.points.${plural(nextTier.pointsMissing)}`, {
    n: nextTier.pointsMissing,
  });
  return (
    <div className="pp-next">
      <p>
        {before}
        <strong>{points}</strong>
        {after} <TierLabel tier={nextTier.tier} />
      </p>
      <Bar percent={progress * 100} />
    </div>
  );
}

function SubRating({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <Bar percent={value} />
        <span className="pp-subrating-value">{value}</span>
      </dd>
    </div>
  );
}

function History({ matches }: { readonly matches: readonly PlayedMatch[] }) {
  const { t, language } = useI18n();
  if (matches.length === 0) return <p className="pp-message">{t('profile.history.empty')}</p>;

  const wins = matches.filter((m) => m.result === 'win').length;
  const dateFormat = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <>
      <p className="history-summary">
        {t('profile.history.summary', {
          w: wins,
          l: matches.length - wins,
          n: matches.length,
        })}
      </p>
      <ol className="history-timeline">
        {byEdition(matches).map((group) => {
          const first = group.matches[0];
          if (!first) return null;
          const groupWins = group.matches.filter((m) => m.result === 'win').length;
          const border =
            groupWins * 2 > group.matches.length
              ? 'var(--positive)'
              : groupWins * 2 < group.matches.length
                ? 'var(--negative)'
                : 'var(--line)';
          return (
            <li key={group.editionId} className="history-entry" style={{ borderLeftColor: border }}>
              <div className="history-entry-header">
                <Link className="history-entry-name" to={`/event/${group.editionId}`}>
                  {first.editionName}
                </Link>
                <span className="history-entry-date">
                  {dateFormat.format(new Date(`${first.editionDate}T00:00:00Z`))}
                </span>
                <span className="history-entry-pills" aria-hidden="true">
                  {group.matches.map((m) => (
                    <span
                      key={m.matchId}
                      className={`gpill gpill-${m.result === 'win' ? 'w' : 'l'}`}
                    >
                      {t(m.result === 'win' ? 'match.win.short' : 'match.loss.short')}
                    </span>
                  ))}
                </span>
              </div>
              <div className="history-scroll">
                <table className="history-games">
                  <tbody>
                    {group.matches.map((m) => (
                      <tr key={m.matchId} className="history-game">
                        <td>
                          {m.matchday === null
                            ? t('profile.match', { n: m.matchNumber })
                            : `${t('profile.matchday', { n: m.matchday })} · ${t('profile.match', { n: m.matchNumber })}`}
                        </td>
                        <td className="champ-with-name">{m.champion}</td>
                        <td className="role-chip">{m.role}</td>
                        <td className="num game-kda-raw">
                          {m.kills}/{m.deaths}/{m.assists}
                        </td>
                        <td>
                          <span
                            className={`result-pill result-${m.result === 'win' ? 'win' : 'lose'}`}
                          >
                            {t(m.result === 'win' ? 'match.win' : 'match.loss')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
