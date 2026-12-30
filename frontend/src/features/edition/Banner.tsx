import {
  awaitsResults,
  isExternal,
  registrationsOpen,
  type EditionStatus,
} from '@arrakis/backend/domain';
import type { Registrations } from '../../data/use-registration.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Countdown } from '../../shared/components/Countdown.tsx';
import { useStartTimeText } from '../../shared/edition-start.ts';
import { finalScore } from '../../shared/final-score.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { leaderOf, type LeagueTableRow } from '../../shared/league-table.ts';
import { RegistrationPanel } from '../../shared/registration/RegistrationPanel.tsx';
import { winnerLabel } from '../../shared/winner-label.ts';
import { Backdrop } from './Backdrop.tsx';
import { Champions } from './Champions.tsx';
import {
  bannerChampion,
  editionTotals,
  externalAddress,
  ratedChampionLineup,
  replaySite,
  type EditionPageData,
} from './edition.ts';

/** La bannière pendant la lecture : son titre est déjà à sa place. */
export function EmptyBanner() {
  const { t } = useI18n();
  return (
    <header className="ak-page-banner">
      <Backdrop edition={null} champion={null} />
      <div className="ak-banner-text">
        <Trail parent={{ to: '/events', label: t('nav.editions') }} current={t('edition.title')} />
        <p className="ev-meta">{'\u00a0'}</p>
        <h1 className="ak-page-banner-title">{t('edition.title')}</h1>
      </div>
    </header>
  );
}

/** La bannière d'une édition : ce qu'elle est, ce qu'elle a donné, qui l'a gagnée. */
export function Banner({
  data,
  status,
  today,
  league,
  colors,
  nameOf,
  registrations: { registered, offered, mine, full, actions },
}: {
  readonly data: EditionPageData;
  readonly status: EditionStatus;
  readonly today: string;
  readonly league: readonly LeagueTableRow[];
  readonly colors: readonly TeamWithColor[];
  /** Le nom affiché d'une équipe. */
  readonly nameOf: (team: string) => string;
  readonly registrations: Registrations;
}) {
  const { t } = useI18n();
  const { edition } = data;
  // Le jour même, seulement avec une heure de début, et jusqu'aux premiers résultats.
  const countsDown =
    status === 'upcoming' ||
    (edition.date === today && edition.startTime !== null && awaitsResults(edition, today));
  const isOpen =
    offered && registrationsOpen(edition, today) && registered.status === 'ready' && !full;
  const isOver = status === 'completed';

  return (
    <header className="ak-page-banner">
      <Backdrop edition={edition} champion={bannerChampion(data)} />
      <div className="ak-banner-text">
        <Trail parent={{ to: '/events', label: t('nav.editions') }} current={edition.name} />
        <p className="ev-meta">
          <span>{t(`edition.type.${edition.type}`)}</span>
          {edition.seasonName !== null && <span>{edition.seasonName}</span>}
          <span className={`ev-status-${status}`}>
            {isOpen ? t('registration.open') : t(`edition.status.${status}`)}
          </span>
        </p>
        <h1 className="ak-page-banner-title">{edition.name}</h1>
        <About edition={edition} status={status} today={today} />
        <Story data={data} status={status} league={league} nameOf={nameOf} />
        {edition.description && <p className="ev-description">{edition.description}</p>}
        {countsDown && <Countdown className="ev-countdown" edition={edition} />}
        <Figures data={data} />
      </div>
      {offered && <RegistrationPanel mine={mine} full={full} actions={actions} />}
      <ExternalLink data={data} isOver={isOver} />
      {isOver && !isExternal(edition.type) && (
        <Champions data={data} lineup={ratedChampionLineup(data)} colors={colors} />
      )}
    </header>
  );
}

/** La date et l'heure de début, le lieu, le sous-titre, la diffusion. */
function About({
  edition,
  status,
  today,
}: {
  readonly edition: EditionPageData['edition'];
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
  return (
    <p className="ev-about">
      {[
        startTime === null ? date : t('edition.dateAndTime', { date, time: startTime }),
        edition.location,
        edition.subtitle,
        edition.streamed && t('edition.streamed'),
      ]
        .filter(Boolean)
        .join(' · ')}
    </p>
  );
}

/** Le résultat en une phrase : la finale, ou qui mène une ligue en cours. */
function Story({
  data: { matches },
  status,
  league,
  nameOf,
}: Pick<Parameters<typeof Banner>[0], 'data' | 'status' | 'league' | 'nameOf'>) {
  const { t } = useI18n();
  const form = usePluralForm();
  const final = status === 'completed' ? finalScore(matches) : null;
  const leader = status === 'ongoing' ? leaderOf(league) : null;
  if (final !== null) {
    return (
      <p className="ev-story">
        {t('edition.story.final', {
          winner: nameOf(final.winner),
          score: `${String(final.wins)}–${String(final.losses)}`,
          loser: nameOf(final.loser),
        })}
      </p>
    );
  }
  if (leader === null) return null;
  return (
    <p className="ev-story">
      {t(`edition.story.leader.${form(leader.wins)}`, {
        team: leader.permanent?.name ?? leader.team,
        n: leader.wins,
      })}
    </p>
  );
}

/** Les chiffres clés des matchs publiés ; d'un événement externe, sa victoire. */
function Figures({ data: { edition, matches } }: { readonly data: EditionPageData }) {
  const { t } = useI18n();
  if (isExternal(edition.type)) {
    const winner = winnerLabel({ ...edition, finalGames: [] }, t('community.name'));
    return winner === null ? null : (
      <KeyFigures figures={[{ label: t('edition.winner'), value: winner }]} />
    );
  }
  if (matches.length === 0) return null;
  const { players, games, kills, minutes } = editionTotals(matches);
  return (
    <KeyFigures
      figures={[
        { label: t('edition.figure.players'), value: players },
        { label: t('edition.figure.games'), value: games },
        { label: t('edition.figure.kills'), value: kills },
        { label: t('edition.figure.perGame'), value: t('series.minutes', { n: minutes }) },
      ]}
    />
  );
}

/** Le lien saisi par l'admin : la rediffusion une fois l'événement joué, sinon un site externe. */
function ExternalLink({
  data: { edition, matches },
  isOver,
}: {
  readonly data: EditionPageData;
  readonly isOver: boolean;
}) {
  const { t } = useI18n();
  const address = externalAddress(edition.url);
  if (address === null) return null;
  // Un événement externe n'a pas de match : il est joué quand il est terminé.
  const isPlayed = isExternal(edition.type) ? isOver : matches.length > 0;
  const site = isPlayed ? replaySite(address) : null;
  return site === null ? (
    <p className="ev-link">
      <a href={address.href} target="_blank" rel="noreferrer">
        {t('edition.externalSite', { site: address.host })}
      </a>
    </p>
  ) : (
    <Button variant="quiet" href={address.href} target="_blank" rel="noreferrer">
      {t('edition.replay', { site })} <span className="sr-only">{t('common.newTab')}</span>
    </Button>
  );
}
