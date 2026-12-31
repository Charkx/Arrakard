import { isRiotId, shownBadges, shownCustomization, type Career } from '@arrakis/backend/domain';
import { useState } from 'react';
import { Navigate, type Location, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Banner, WaitingBanner } from './Banner.tsx';
import { CardCustomizer, type CardChoices } from './CardCustomizer.tsx';
import { ChapterStory } from './ChapterStory.tsx';
import { PlayerHistory } from './PlayerHistory.tsx';
import { PlaySection } from './PlaySection.tsx';
import { RatingSection } from './RatingSection.tsx';
import { SeasonTiles } from './SeasonTiles.tsx';
import { RisingCard, TierRiseMessage } from './TierRise.tsx';
import { useTierRise, type Ownership, type SeenTier } from './tier-rise.ts';
import { TrophiesSection } from './TrophiesSection.tsx';
import { useAccount, useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import type { PlayerCardProps } from '../../shared/components/PlayerCard.tsx';
import { useCopy } from '../../shared/copy.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { wonBadgesOf } from '../../shared/identity/won-badges.ts';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Jumps } from '../../shared/layout/Jumps.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { dpmUrl, NO_LOOK, opggUrl } from './customization.ts';
import {
  hasTakenPart,
  type MergedPlayer,
  type PlayerPageData,
  type PlayerProfile,
  playerUrl,
  profileIn,
  shownAverages,
  teamOf,
} from './player.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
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
        // Un autre joueur, une autre page : ni fenêtre ouverte, ni choix en cours ne la suivent.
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

/** Le haut de la page tant qu'on ne sait pas de qui elle est ; en chargement, la place de la carte. */
function WaitingHeader({ isLoading }: { readonly isLoading: boolean }) {
  return (
    <>
      <WaitingBanner />
      {isLoading && (
        <div className="pp-header pp-header--waiting">
          <div className="pp-card">
            <EmptyBlock size="card" />
          </div>
          <div className="pp-story">
            <EmptyBlock />
          </div>
        </div>
      )}
    </>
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
  const shownSeason = selected ?? seasons[0] ?? null;
  const profile = profileIn(player, shownSeason);
  const isCurrent = profile.seasonId === player.profile.seasonId;
  const { season } = profile;
  const ownership = useOwnership(profile.playerId);
  const isMine = ownership === 'mine';
  // Une saison passée ne fête rien, et ne fait pas oublier la montée de la saison en cours.
  const {
    rise: risen,
    isClosed,
    close,
  } = useTierRise(player.profile, isCurrent ? ownership : 'unknown');
  const rise = isCurrent ? risen : null;
  // « Fermer » disparaît avec son message : le focus passe à la carte.
  const cardArea = useLostFocus<HTMLDivElement>(isClosed);
  const url = playerUrl(profile.playerId, selected);
  const share = useCopy(url);
  /** Les choix enregistrés : ceux de la page, puis ceux que le joueur vient d'enregistrer. */
  const [saved, setSaved] = useState(player.customization);
  // L'adresse où la fenêtre s'est ouverte : aller ailleurs (le bouton Retour) la ferme.
  const { key } = useLocation();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  if (openedAt !== null && openedAt !== key) setOpenedAt(null);
  const [justSaved, setJustSaved] = useState(false);
  // Sans les données de la carte, la base en ligne n'est pas prête : rien à proposer (ADR 0055).
  const customizable = isMine && saved !== undefined;
  const wonBadges = wonBadgesOf(player);
  /** Sa carte dans cette saison, avec ces choix ; null sans note. */
  const cardWith = (shown: PlayerProfile, choices: CardChoices | undefined) =>
    cardOf(shown, {
      ...(saved && choices ? shownCustomization(choices.look, saved.career) : NO_LOOK),
      badges: wonBadges && shownBadges(wonBadges, shown.seasonId, choices?.chosenBadges),
    });
  // Le titre et le fond d'une ancienne carte ne sont pas gardés (ADR 0081).
  const card = cardWith(profile, isCurrent ? saved : undefined);
  const oldLook =
    saved && rise ? shownCustomization(saved.look, careerAt(saved.career, rise.from)) : NO_LOOK;

  const story = (
    <ChapterStory
      player={player}
      profile={profile}
      selected={selected}
      isCurrent={isCurrent}
      ranking={shownSeason?.ranking}
    />
  );

  const hasTiles = selected === null && seasons.length > 1;
  // La visite qui annonce une montée de palier, même message fermé : la carte et lui prennent toute la
  // hauteur d'un téléphone.
  const isBrief = rise !== null || isClosed;

  return (
    <>
      <Banner
        player={player}
        profile={profile}
        selected={selected}
        isCurrent={isCurrent}
        ranking={shownSeason?.ranking}
        isBrief={isBrief}
      >
        <div className="pp-actions">
          <div className={customizable ? 'pp-buttons pp-buttons--own' : 'pp-buttons'}>
            {customizable && (
              <Button
                aria-haspopup="dialog"
                onClick={() => {
                  setJustSaved(false);
                  setOpenedAt(key);
                }}
              >
                {t('customize.open')}
              </Button>
            )}
            <ShareButton onClick={share.copy} iconOnPhone={customizable} />
            <RiotAccountLinks mainRiotId={saved?.mainRiotId ?? null} />
          </div>
          <ShareResult url={url} result={share.result} />
          {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà lue. */}
          {customizable && (
            <p className="reg-state" aria-live="polite">
              {justSaved && t('customize.saved')}
            </p>
          )}
        </div>
      </Banner>

      {!isBrief && (
        <Jumps
          className="pp-jumps"
          parts={[
            ...(hasTiles ? [{ id: 'seasons', label: t('nav.seasons') }] : []),
            { id: 'rating', label: t('profile.jump.rating') },
            ...(shownAverages(player, selected)
              ? [{ id: 'play', label: t('profile.jump.play') }]
              : []),
            { id: 'trophies', label: t('trophies.short') },
            { id: 'history', label: t('history.title') },
          ]}
        />
      )}

      {/* Sans carte, son histoire prend toute la largeur. */}
      {!season && hasTakenPart(player) && story}

      {/* La carte avant son histoire : c'est l'ordre affiché sur téléphone. */}
      {season && card && (
        <div className="pp-header">
          <div ref={cardArea} className="pp-card">
            <RisingCard rise={rise} oldLook={oldLook} card={card} />
            {rise && (
              <TierRiseMessage
                from={rise.from}
                tier={season.tier}
                rating={season.rating}
                isAnnounced={rise.isAnnounced}
                onClose={close}
              />
            )}
          </div>
          {story}
        </div>
      )}

      {customizable && openedAt !== null && (
        <CardCustomizer
          owner={{
            playerId: profile.playerId,
            nickname: profile.nickname,
            tier: player.profile.season?.tier ?? null,
            role: player.profile.season?.role ?? null,
          }}
          career={saved.career}
          badges={{
            won: wonBadges,
            seasonId: player.profile.seasonId,
          }}
          saved={saved}
          cardWith={(choices) => cardWith(player.profile, choices)}
          onSaved={({ riotAccounts, ...choices }) => {
            const mainRiotId = riotAccounts.find((account) => account.main)?.riotId ?? null;
            setSaved({ ...saved, ...choices, mainRiotId });
            setJustSaved(true);
          }}
          onClose={() => {
            setOpenedAt(null);
          }}
        />
      )}

      {hasTiles && <SeasonTiles player={player} customization={saved} />}

      <RatingSection player={player} profile={profile} selected={selected} isCurrent={isCurrent} />

      <PlaySection player={player} profile={profile} selected={selected} />

      <TrophiesSection
        player={player}
        profile={profile}
        badges={wonBadges}
        selected={selected}
        ranking={shownSeason?.ranking}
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

/** La carte d'un joueur dans la saison de ce profil ; null sans note. */
function cardOf(
  profile: PlayerProfile,
  choices: Pick<PlayerCardProps, 'title' | 'background' | 'badges'>,
): PlayerCardProps | null {
  const { playerId, nickname, season, seasonName } = profile;
  if (season === null) return null;
  return {
    playerId,
    nickname,
    initials: initialsOf(nickname),
    rating: season.rating,
    tier: season.tier,
    team: teamOf(profile),
    season: seasonName,
    role: season.role,
    impact: season.impact,
    consistency: season.consistency,
    clutch: season.clutch,
    games: season.games,
    champions: season.topChampions,
    ...choices,
    scale: CARD_SCALE,
    animated: true,
  };
}

/** Les pages OP.GG et DPM de son compte Riot principal, le seul public. */
function RiotAccountLinks({ mainRiotId }: { readonly mainRiotId: string | null }) {
  const { t } = useI18n();
  // La v1 acceptait n'importe quel texte : sans la forme d'un compte, il ne mène nulle part.
  if (mainRiotId === null || !isRiotId(mainRiotId)) return null;
  return [
    { site: 'OP.GG', href: opggUrl(mainRiotId) },
    { site: 'DPM', href: dpmUrl(mainRiotId) },
  ].map(({ site, href }) => (
    <Button key={site} variant="quiet" href={href} target="_blank" rel="noreferrer">
      {/* Un seul texte à l'écran : le bouton espacerait ses morceaux. */}
      <span>
        {site}
        <span className="sr-only">
          {t('profile.riotAccount', { name: mainRiotId })} {t('common.newTab')}
        </span>
      </span>
    </Button>
  ));
}
