import {
  isRiotId,
  nextTierOf,
  RATING_FORMULA,
  shownBadges,
  shownCustomization,
  type CardBadge,
  type CardLook,
  type Career,
  type NextTier,
} from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { Navigate, type Location, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Bar } from './Bar.tsx';
import { CardCustomizer, type CardDraft } from './CardCustomizer.tsx';
import { Delta } from './Delta.tsx';
import { FormulaMention } from './FormulaMention.tsx';
import { PlayerHistory } from './PlayerHistory.tsx';
import { PlayerPosition } from './PlayerPosition.tsx';
import { SeasonLinks } from './SeasonLinks.tsx';
import { StatisticsTab } from './StatisticsTab.tsx';
import { TimelineTab } from './TimelineTab.tsx';
import { RisingCard, TierRiseMessage } from './TierRise.tsx';
import { useTierRise, type Ownership, type SeenTier } from './tier-rise.ts';
import { TrophiesTab } from './TrophiesTab.tsx';
import { WhyThisRating } from './WhyThisRating.tsx';
import { useAccount, useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useCopy } from '../../shared/copy.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { TeamLink } from '../../shared/identity/TeamLink.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { NO_LOOK, opggUrl, type PlayerCustomization } from './customization.ts';
import {
  type MergedPlayer,
  type PlayedMatch,
  type PlayerPageData,
  type PlayerProfile,
  type PlayerSeason,
  playerUrl,
  profileIn,
  type SeasonRatingView,
  teamOf,
} from './player.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { ratingDelta } from '../../shared/rating-delta.ts';
import { ShareButton, ShareResult } from '../../shared/share/Share.tsx';
import { usePageTitle } from '../../shared/page-title.ts';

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

  const player = loaded.status === 'ready' ? loaded.data : null;
  const redirection = useRedirection(id, player);
  // Mener au joueur conservé, c'est encore attendre.
  const status = redirection === null ? loaded.status : 'loading';
  const nameless = status === 'ready' ? t('profile.notFound') : t('profile.title');
  usePageTitle(player !== null && 'profile' in player ? player.profile.nickname : nameless);

  return (
    <LoadArea
      className="lb-page"
      status={status}
      error={t('profile.error')}
      onRetry={loaded.retry}
      header={
        <>
          {redirection}
          {status !== 'ready' && <WaitingHeader isLoading={status === 'loading'} />}
        </>
      }
      loading={<EmptyBlock size="large" />}
    >
      {player === null || 'mergedInto' in player ? (
        <NotFound
          title={t('profile.notFound')}
          message={t('profile.notFound.message')}
          back={t('profile.back')}
        />
      ) : (
        // Un autre joueur, une autre page : ni panneau ouvert, ni choix en cours ne la suivent.
        <Profile key={player.profile.playerId} player={player} />
      )}
    </LoadArea>
  );
}

/**
 * Le renvoi d'un joueur fusionné vers le joueur conservé (ADR 0034), à la place de
 * l'ancien lien dans l'historique ; null sans renvoi. `mergePlayers` ne laisse qu'un pas,
 * mais la base ne l'impose pas : un `merged_into` repris de la v1 ou corrigé à la main
 * peut tourner en rond. Chaque renvoi retient donc d'où il vient, et on n'y retourne pas.
 */
function useRedirection(id: string, player: PlayerPageData | MergedPlayer | null) {
  const { search, state } = useLocation() as Location<{ mergedFrom?: readonly string[] } | null>;
  if (player === null || !('mergedInto' in player)) return null;
  const mergedFrom = [...(state?.mergedFrom ?? []), id];
  if (mergedFrom.includes(player.mergedInto)) return null;
  return (
    <Navigate
      to={{ pathname: `/player/${player.mergedInto}`, search }}
      state={{ mergedFrom }}
      replace
    />
  );
}

/** L'en-tête tant qu'on ne sait pas de qui est le profil ; en chargement, la place de sa carte. */
function WaitingHeader({ isLoading }: { readonly isLoading: boolean }) {
  const { t } = useI18n();
  return (
    <header>
      <Trail parent={{ to: '/players', label: t('nav.players') }} current={t('profile.title')} />
      <div className={isLoading ? 'pp-header pp-header--card' : 'pp-header'}>
        <div className="pp-info">
          <h1 className="pp-name">{t('profile.title')}</h1>
          {isLoading && (
            <>
              <div className="pp-identity pp-identity--waiting" aria-hidden="true" />
              <div className="pp-seasons pp-seasons--waiting" aria-hidden="true" />
            </>
          )}
        </div>
        {isLoading && (
          <>
            <div className="pp-card">
              <EmptyBlock size="card" />
            </div>
            <div className="pp-figures">
              <EmptyBlock />
            </div>
          </>
        )}
      </div>
    </header>
  );
}

function Profile({ player }: { readonly player: PlayerPageData }) {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const { seasons } = player;
  /** La saison choisie ; null : sa carrière, qui montre la carte de sa dernière saison. */
  const selected =
    seasons.length > 1
      ? (seasons.find(({ seasonId }) => seasonId === params.get('season')) ?? null)
      : null;
  const profile = profileIn(player, selected ?? seasons[0] ?? null);
  const isCurrent = profile.seasonId === player.profile.seasonId;
  const { nickname, season } = profile;
  const ownership = useOwnership(profile.playerId);
  const isMine = ownership === 'mine';
  // Une saison passée ne fête rien, et ne fait pas oublier la montée de la saison en cours.
  const {
    rise: risen,
    isClosed,
    close,
  } = useTierRise(player.profile, isCurrent ? ownership : 'unknown');
  const rise = isCurrent ? risen : null;
  // « Fermer » disparaît avec son message : le focus passe à la carte, juste avant ses boutons.
  const cardArea = useLostFocus<HTMLDivElement>(isClosed);
  const url = playerUrl(profile.playerId, selected);
  const share = useCopy(url);
  /** Les choix enregistrés : ceux de la page, puis ceux que le joueur vient d'enregistrer. */
  const [saved, setSaved] = useState(player.customization);
  /** Les choix en cours, tant que le panneau est ouvert ; null : fermé. */
  const [draft, setDraft] = useState<CardDraft | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const figuresId = useId();
  // Sans les données de la carte, la base en ligne n'est pas prête : rien à proposer (ADR 0055).
  const customizable = isMine && saved !== undefined;
  const isOpen = customizable && draft !== null;
  const shown = (isOpen && draft) || saved;
  // Le titre et le fond d'une ancienne carte ne sont pas gardés (ADR 0081).
  const look = isCurrent && saved && shown ? shownCustomization(shown.look, saved.career) : NO_LOOK;
  // Qui a joué a au moins « Présent » : sans aucun badge, le recalcul reste à faire (ADR 0061).
  const wonBadges =
    player.badges?.length === 0 && player.matches.length > 0 ? undefined : player.badges;
  const badges =
    wonBadges &&
    shownBadges(wonBadges, profile.seasonId, isCurrent ? shown?.chosenBadges : undefined);
  const oldLook =
    saved && rise ? shownCustomization(saved.look, careerAt(saved.career, rise.from)) : NO_LOOK;

  // Le panneau se ferme avec le bouton cliqué : le focus revient à celui qui l'a ouvert.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !isOpen) opener.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  const actions = (
    <div className="pp-actions">
      <div className="pp-buttons">
        <ShareButton onClick={share.copy} />
        {customizable && (
          <Button
            ref={opener}
            variant="quiet"
            aria-expanded={isOpen}
            aria-controls={isOpen ? panelId : undefined}
            onClick={() => {
              setJustSaved(false);
              setDraft(isOpen ? null : saved);
            }}
          >
            {t('customize.open')}
          </Button>
        )}
      </div>
      <ShareResult url={url} result={share.result} />
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà lue. */}
      {customizable && (
        <p className="reg-state" aria-live="polite">
          {justSaved && t('customize.saved')}
        </p>
      )}
    </div>
  );

  return (
    <>
      <header>
        <Trail parent={{ to: '/players', label: t('nav.players') }} current={nickname} />

        <div className={season ? 'pp-header pp-header--card' : 'pp-header'}>
          <div className="pp-info">
            <h1 className="pp-name">{nickname}</h1>
            <Identity profile={profile} />
            {saved && <MainRiotAccount customization={saved} />}
            <SeasonLinks seasons={seasons} selected={selected} />
            {!season && actions}
          </div>
          {/* La carte avant les chiffres : c'est l'ordre affiché sur téléphone. */}
          {season && (
            <>
              <div ref={cardArea} className="pp-card">
                <RisingCard
                  rise={rise}
                  oldLook={oldLook}
                  card={{
                    playerId: profile.playerId,
                    nickname,
                    initials: initialsOf(nickname),
                    rating: season.rating,
                    tier: season.tier,
                    team: teamOf(profile),
                    season: profile.seasonName,
                    role: season.role,
                    impact: season.impact,
                    consistency: season.consistency,
                    clutch: season.clutch,
                    games: season.games,
                    champions: season.topChampions,
                    title: look.title,
                    background: look.background,
                    badges,
                    scale: CARD_SCALE,
                    animated: true,
                  }}
                />
                {rise && (
                  <TierRiseMessage
                    from={rise.from}
                    tier={season.tier}
                    rating={season.rating}
                    isAnnounced={rise.isAnnounced}
                    onClose={close}
                  />
                )}
                {actions}
              </div>
              <section className="pp-figures" aria-labelledby={figuresId}>
                {/* Sous « Carrière » aussi, ce sont ceux d'une seule saison. */}
                <h2 id={figuresId} className="pp-figures-title">
                  {t('profile.figures', { season: profile.seasonName ?? '' })}
                </h2>
                <SeasonFigures season={season} isCurrent={isCurrent} />
              </section>
            </>
          )}
        </div>
      </header>

      {isOpen && (
        <CardCustomizer
          id={panelId}
          owner={{
            playerId: profile.playerId,
            nickname,
            tier: player.profile.season?.tier ?? null,
            role: player.profile.season?.role ?? null,
          }}
          career={saved.career}
          badges={{
            won: wonBadges,
            seasonId: player.profile.seasonId,
            hasCard: player.profile.season !== null,
            chosen: saved.chosenBadges,
          }}
          onPreview={setDraft}
          onSaved={({ riotAccounts, ...choices }) => {
            const mainRiotId = riotAccounts.find((account) => account.main)?.riotId ?? null;
            setSaved({ ...saved, ...choices, mainRiotId });
            setDraft(null);
            setJustSaved(true);
          }}
          onClose={() => {
            setDraft(null);
          }}
        />
      )}

      <ProfileTabs
        profile={profile}
        isCurrent={isCurrent}
        season={selected}
        matches={player.matches}
        timeline={player.timeline?.filter(({ seasonId }) => seasonId === profile.seasonId)}
        wonBadges={wonBadges}
        look={look}
        badges={badges}
      />

      <PlayerHistory playerId={profile.playerId} season={selected} />
    </>
  );
}

/** Est-ce la page de l'utilisateur connecté ? Le serveur le vérifie encore à chaque envoi. */
function useOwnership(playerId: string): Ownership {
  const { account } = useAccount();
  if (account.status === 'unknown') return account.savedSession ? 'unknown' : 'notMine';
  if (account.status !== 'signedIn' || account.user.role === null) return 'notMine';
  if (account.card.status === 'loading') return 'unknown';
  return account.card.status === 'linked' && account.card.card.playerId === playerId
    ? 'mine'
    : 'notMine';
}

/** Son parcours avec sa note d'alors : ce que son ancien palier permettait sur sa carte. */
const careerAt = (career: Career, { rating }: SeenTier): Career => ({
  ...career,
  seasonRating: career.seasonRating && { ...career.seasonRating, rating },
});

/** Son compte Riot principal, le seul public, et sa page OP.GG. */
function MainRiotAccount({ customization }: { readonly customization: PlayerCustomization }) {
  const { t } = useI18n();
  const { mainRiotId } = customization;
  // La v1 acceptait n'importe quel texte : sans la forme d'un compte, il ne mène nulle part.
  if (mainRiotId === null || !isRiotId(mainRiotId)) return null;
  return (
    <a
      className="pp-riot"
      href={opggUrl(mainRiotId)}
      rel="noreferrer"
      aria-label={t('profile.riotAccount', { name: mainRiotId })}
    >
      {mainRiotId} <span aria-hidden="true">· OP.GG</span>
    </a>
  );
}

const TABS = ['note', 'timeline', 'statistics', 'trophies'] as const;

/** Les onglets du profil. Celui qui est ouvert vit dans l'adresse, comme sur une édition. */
function ProfileTabs({
  profile,
  isCurrent,
  season,
  matches,
  timeline,
  wonBadges,
  look,
  badges,
}: {
  readonly profile: PlayerProfile;
  /** Sa carte est celle de la saison en cours. */
  readonly isCurrent: boolean;
  /** La saison choisie ; null : sa carrière. */
  readonly season: PlayerSeason | null;
  readonly matches: readonly PlayedMatch[];
  readonly timeline: PlayerPageData['timeline'];
  /** Undefined : pas lus, ou pas encore calculés. */
  readonly wonBadges: PlayerPageData['badges'];
  readonly look: CardLook;
  /** Ceux que porte sa carte. */
  readonly badges: readonly CardBadge[] | undefined;
}) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation() as Location<unknown>;
  // Frise absente, ou vide pour un joueur noté : la base en ligne n'est pas prête (ADR 0056).
  const hasTimeline = timeline !== undefined && (timeline.length > 0 || profile.season === null);
  const shown = TABS.filter((id) => id !== 'timeline' || hasTimeline);
  const selected = shown.find((id) => id === params.get('tab')) ?? 'note';

  return (
    <Tabs
      label={t('profile.tabs', { name: profile.nickname })}
      tabs={shown.map((id) => ({ id, label: t(`profile.tab.${id}`) }))}
      selected={selected}
      onSelect={(id) => {
        // Les filtres et les lignes ouvertes de l'historique restent.
        const next = new URLSearchParams(params);
        if (id === 'note') next.delete('tab');
        else next.set('tab', id);
        setParams(next, { replace: true, state });
      }}
    >
      {selected === 'note' && <NoteTab profile={profile} isCurrent={isCurrent} />}
      {selected === 'timeline' && timeline !== undefined && (
        <TimelineTab
          key={profile.seasonId}
          profile={profile}
          steps={timeline}
          look={look}
          badges={badges}
        />
      )}
      {selected === 'statistics' && (
        <StatisticsTab
          isAllTime={season === null}
          matches={matches.filter((match) => season === null || match.seasonId === season.seasonId)}
        />
      )}
      {selected === 'trophies' && <TrophiesTab badges={wonBadges} season={season} />}
    </Tabs>
  );
}

/** L'onglet Note : d'où elle vient, et où elle situe le joueur. */
function NoteTab({
  profile,
  isCurrent,
}: {
  readonly profile: PlayerProfile;
  readonly isCurrent: boolean;
}) {
  const { t } = useI18n();
  const { nickname, season } = profile;
  return (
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
            <PlayerPosition
              playerId={profile.playerId}
              closedSeasonId={isCurrent ? null : profile.seasonId}
            />
            {/* La formule du jour n'est pas forcément celle d'une saison close. */}
            {isCurrent && <FormulaMention />}
          </section>
        </div>
      )}
    </Block>
  );
}

/** Palier, équipe et rôle, sur une ligne ; ce qui manque ne laisse pas de trou. */
function Identity({ profile }: { readonly profile: PlayerProfile }) {
  const { t } = useI18n();
  const { season, teamTag, teamName, teamId, teamColor } = profile;
  if (season === null && teamTag === null) return null;
  return (
    <p className="pp-identity">
      {season && <TierLabel tier={season.tier} />}
      {teamTag !== null && (
        <TeamCrest teamTag={teamTag} color={teamColor ?? undefined} teamId={teamId ?? undefined} />
      )}
      {teamName !== null && (
        <span className="pp-team">
          <TeamLink teamId={teamId ?? undefined}>{teamName}</TeamLink>
        </span>
      )}
      {season && <span>· {t(`lb.role.${season.role}`)}</span>}
    </p>
  );
}

function SeasonFigures({
  season,
  isCurrent,
}: {
  readonly season: SeasonRatingView;
  /** Une saison close n'a plus ni dernière édition, ni palier à atteindre. */
  readonly isCurrent: boolean;
}) {
  const { t, language } = useI18n();
  const plural = usePluralForm();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const delta = isCurrent ? ratingDelta(season) : 0;
  const nextTier = isCurrent ? nextTierOf(season.breakdown) : null;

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
                  <Delta value={delta} /> {t('profile.sinceLastEdition')}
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
      {nextTier && <TowardsNextTier nextTier={nextTier} />}
      <dl className="pp-subratings">
        <SubRating label={t('profile.attr.impact')} value={season.impact} />
        <SubRating label={t('profile.attr.consistency')} value={season.consistency} />
        <SubRating label={t('profile.attr.clutch')} value={season.clutch} />
      </dl>
    </>
  );
}

function TowardsNextTier({ nextTier }: { readonly nextTier: NextTier }) {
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
      <Bar percent={nextTier.progress * 100} />
      {nextTier.flooredFrom !== null && (
        <p className="pp-next-floor">
          {t('profile.next.floored', { raw: nextTier.flooredFrom, floor: RATING_FORMULA.floor })}
        </p>
      )}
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
