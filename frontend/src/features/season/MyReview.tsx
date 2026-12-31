import { LEADERBOARD_MIN_GAMES } from '@arrakis/backend/domain';
import { useId, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAccount, useAuthSource, useLoaded } from '../../data/DataContext.tsx';
import { useCardDetailsIn } from '../../data/use-card-details-in.ts';
import type { DataSource } from '../../data/data-source.ts';
import { rememberReturnPath } from '../../data/discord-return.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { cardTeam, type CardTeam } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { CardLink } from '../../shared/player-cards/CardTile.tsx';
import type { PlayerSeasonReview, SeasonPageData, SeasonPlayer, SeasonSummary } from './season.ts';

/** L'adresse du bilan tient en un seul texte : `useLoaded` relit quand il change. */
const loadReview = (source: DataSource, address: string): Promise<PlayerSeasonReview | null> => {
  const [seasonId = '', playerId = ''] = address.split('/');
  return source.loadSeasonReview(seasonId, playerId);
};

/**
 * Le bilan de saison du joueur connecté, s'il a une carte liée (cas d'usage V12). Un
 * visiteur est invité à se connecter ; un compte sans carte apprend qu'il lui en faut une.
 */
export function MyReview({
  season,
  players,
  teamColors,
}: Pick<SeasonPageData, 'players' | 'teamColors'> & { readonly season: SeasonSummary }) {
  const { t } = useI18n();
  const { account } = useAccount();

  if (account.status === 'signedOut') return <SignInInvitation />;
  if (account.status !== 'signedIn') {
    // Sans session enregistrée, c'est un visiteur : on le sait sans charger la connexion.
    if (!account.savedSession) return <SignInInvitation />;
    return account.status === 'unknown' ? <WaitingReview /> : null;
  }
  if (account.card.status === 'loading') return <WaitingReview />;
  if (account.card.status === 'none') {
    return (
      <ReviewSection>
        <p>{t('account.noCard.help')}</p>
      </ReviewSection>
    );
  }
  // La carte n'a pas pu être lue : on ne sait pas s'il en a une.
  if (account.card.status !== 'linked') return null;

  const { playerId } = account.card.card;
  const card = players.find((player) => player.playerId === playerId);
  if (card === undefined) {
    return (
      <ReviewSection>
        <p>{t(season.closed ? 'season.review.none.closed' : 'season.review.none.preview')}</p>
      </ReviewSection>
    );
  }
  return <LinkedReview season={season} card={card} team={cardTeam(teamColors, card.teamTag)} />;
}

function LinkedReview({
  season: { seasonId, name, closed },
  card,
  team,
}: {
  readonly season: SeasonSummary;
  readonly card: SeasonPlayer;
  readonly team: CardTeam | null;
}) {
  const { t } = useI18n();
  const loaded = useLoaded(loadReview, `${seasonId}/${card.playerId}`);
  const describe = useReviewText(card, closed);
  const detailsOf = useCardDetailsIn({ seasonId, seasonClosed: closed }, [card.playerId]);

  if (loaded.status === 'loading') return <WaitingReview />;
  // Un échec, une table absente ou un recalcul pas encore passé : la carte dit déjà l'essentiel.
  const review = loaded.status === 'ready' ? loaded.data : null;
  const start = review?.startRating ?? card.rating;
  return (
    <ReviewSection
      card={
        <CardLink
          player={card}
          card={card}
          team={team}
          season={name}
          details={detailsOf(card.playerId)}
        />
      }
    >
      <p className="season-review-rating">
        {start === card.rating ? String(card.rating) : `${String(start)} → ${String(card.rating)}`}
      </p>
      <p>{describe(review)}</p>
      {!closed && <p className="season-review-note">{t('season.review.preview')}</p>}
    </ReviewSection>
  );
}

/** Le bilan en une suite de phrases ; ce qui manque ne se dit pas, sauf le rang. */
function useReviewText({ editionsPlayed, games }: SeasonPlayer, closed: boolean) {
  const { t } = useI18n();
  const form = usePluralForm();

  const position = ({ position }: PlayerSeasonReview) => {
    if (position === null) return t('season.review.unranked', { n: LEADERBOARD_MIN_GAMES });
    const { rank, rankedPlayers } = position;
    const place = rank === 1 ? 'first' : 'other';
    return t(`season.review.rank.${closed ? 'closed' : 'preview'}.${place}`, {
      rank,
      total: rankedPlayers,
    });
  };

  return (review: PlayerSeasonReview | null): string => {
    const titles = review?.eventMvpTitles ?? 0;
    const counts = [
      t(`season.review.editions.${form(editionsPlayed)}`, { n: editionsPlayed }),
      t(`season.review.games.${form(games)}`, { n: games }),
      ...(titles > 0 ? [t(`season.mvps.${form(titles)}`, { n: titles })] : []),
    ].join(', ');
    const best = review?.bestEdition;
    return [
      `${counts}.`,
      ...(best ? [t('season.review.best', { name: best.name, gain: best.gain })] : []),
      review === null ? t('season.review.unavailable') : position(review),
    ].join(' ');
  };
}

function ReviewSection({
  card,
  children,
}: {
  readonly card?: ReactNode;
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <section className="season-review" aria-labelledby={titleId}>
      <Block>
        <div className="season-review-body">
          {card}
          <div>
            <h2 id={titleId}>{t('season.review')}</h2>
            {children}
          </div>
        </div>
      </Block>
    </section>
  );
}

/** Pour un visiteur, à la place du bilan ; il revient ensuite sur cette saison. */
function SignInInvitation() {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { pathname, search } = useLocation();
  const [failed, setFailed] = useState(false);
  return (
    <div className="season-review">
      <Block>
        <div className="season-review-sign-in">
          <p>{t('season.review.signIn')}</p>
          <Button
            onClick={() => {
              setFailed(false);
              rememberReturnPath(`${pathname}${search}`);
              auth.signIn().catch(() => {
                setFailed(true);
              });
            }}
          >
            {t('nav.login')}
          </Button>
        </div>
        {failed && (
          <p className="season-review-note" role="alert">
            {t('registration.failure.signIn')}
          </p>
        )}
      </Block>
    </div>
  );
}

/** Sa place, pendant que le compte ou le bilan se lit : la suite de la page ne saute pas. */
function WaitingReview() {
  return (
    <div className="season-review">
      <EmptyBlock />
    </div>
  );
}
