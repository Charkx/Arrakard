import { Link } from 'react-router-dom';
import { useCardDetailsIn } from '../../data/use-card-details-in.ts';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { ModuleTitle, SectionTitle } from '../../shared/layout/Titles.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import type { SeasonPageData, SeasonPlayer, SeasonSummary, ShownReward } from './season.ts';
import { SeasonCard } from './SeasonCard.tsx';

/** L'ordre de la maquette ; la dernière place va à Révélation, sinon à Fidélité. */
const SHOWN_ORDER = [
  'seasonChampion',
  'mostImproved',
  'mostEventMvps',
  'breakthrough',
  'mostGames',
] as const satisfies readonly SoloReward['kind'][];

type SoloReward = Exclude<ShownReward, { kind: 'bestDuo' }>;

interface Winner {
  /** Null pour un joueur archivé : il n'a plus de page. */
  readonly profileId: string | null;
  readonly nickname: string;
  /** Sa carte de la saison ; absente pour un MVP sans match qui compte dans la note. */
  readonly card: SeasonPlayer | undefined;
}

/** Les récompenses de la saison (ADR 0058, ADR 0083). */
export function Rewards({
  rewards,
  season,
  players,
  teamColors,
  winners,
}: Pick<SeasonPageData, 'players' | 'teamColors' | 'winners' | 'rewards'> & {
  readonly season: SeasonSummary;
}) {
  const { t } = useI18n();
  const winner = (playerId: string): Winner => {
    const card = players.find((player) => player.playerId === playerId);
    const { nickname, archived } = winners.get(playerId) ??
      card ?? { nickname: '', archived: true };
    return { profileId: archived ? null : playerId, nickname, card };
  };
  const solo = (rewards ?? [])
    .filter((reward) => reward.kind !== 'bestDuo')
    .sort((a, b) => SHOWN_ORDER.indexOf(a.kind) - SHOWN_ORDER.indexOf(b.kind));
  const duo = rewards?.find((reward) => reward.kind === 'bestDuo');
  const withCard = solo.map((reward) => reward.playerId).filter((id) => winner(id).card);
  const detailsOf = useCardDetailsIn({ seasonId: season.seasonId, seasonClosed: season.closed }, [
    ...new Set(withCard),
  ]);

  return (
    <section>
      <SectionTitle>{t(season.closed ? 'season.rewards' : 'season.rewards.open')}</SectionTitle>
      {season.oneRewardEach && solo.length > 0 && (
        <p className="season-note">{t('season.rewards.onePerPlayer')}</p>
      )}
      {!rewards?.length && (
        <Block>
          <p className="empty-state">
            {t(rewards === null ? 'season.rewards.unavailable' : 'season.rewards.none')}
          </p>
        </Block>
      )}
      {solo.length > 0 && (
        <ul className="season-rewards">
          {solo.map((reward) => (
            <li key={reward.kind}>
              <Block>
                <Reward
                  reward={reward}
                  winner={winner(reward.playerId)}
                  season={season}
                  teamColors={teamColors}
                  details={detailsOf(reward.playerId)}
                />
              </Block>
            </li>
          ))}
        </ul>
      )}
      {duo && (
        <Block>
          <Duo duo={duo} partners={duo.playerIds.map(winner)} />
        </Block>
      )}
    </section>
  );
}

function Reward({
  reward,
  winner: { profileId, nickname, card },
  season,
  teamColors,
  details,
}: {
  readonly reward: SoloReward;
  readonly winner: Winner;
  readonly season: SeasonSummary;
  readonly teamColors: SeasonPageData['teamColors'];
  readonly details: CardDetails | undefined;
}) {
  const { t } = useI18n();
  return (
    <div className="season-reward">
      <ModuleTitle>{t(`season.reward.${reward.kind}`)}</ModuleTitle>
      {card ? (
        <SeasonCard
          player={{ ...card, archived: profileId === null }}
          season={season}
          teamColors={teamColors}
          details={details}
        />
      ) : profileId === null ? (
        <strong className="season-winner">{nickname}</strong>
      ) : (
        <Link className="season-winner" to={`/player/${profileId}`}>
          {nickname}
        </Link>
      )}
      <RewardDetail reward={reward} card={card} />
    </div>
  );
}

/** Ce qui a fait gagner la récompense, en une ligne. */
function RewardDetail({
  reward,
  card,
}: {
  readonly reward: SoloReward;
  readonly card: SeasonPlayer | undefined;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const detail = (() => {
    switch (reward.kind) {
      case 'mostImproved':
        return t('season.improved', { before: reward.ratingBefore, after: reward.ratingAfter });
      case 'mostEventMvps':
        return t(`season.mvps.${form(reward.titles)}`, { n: reward.titles });
      case 'seasonChampion':
        return (
          card && t(`season.champion.${form(card.games)}`, { rating: card.rating, n: card.games })
        );
      case 'mostGames':
        return card && t(`season.review.games.${form(card.games)}`, { n: card.games });
      case 'breakthrough':
        return card && t('season.breakthrough', { rating: card.rating });
    }
  })();
  return detail === undefined ? null : <p className="season-detail">{detail}</p>;
}

function Duo({
  duo,
  partners,
}: {
  readonly duo: Extract<ShownReward, { kind: 'bestDuo' }>;
  readonly partners: readonly Winner[];
}) {
  const { t, language } = useI18n();
  const winrate = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  }).format(duo.wins / duo.games);
  return (
    <div className="season-duo">
      <ModuleTitle>{t('season.reward.bestDuo')}</ModuleTitle>
      <ul className="ak-tiles" aria-label={t('season.reward.bestDuo')}>
        {partners.map(({ profileId, nickname, card }, i) => (
          <PlayerTile
            key={duo.playerIds[i]}
            playerId={profileId}
            nickname={nickname}
            detail={card ? t(`lb.role.${card.role}`) : ''}
            rating={card?.rating ?? null}
            tier={card?.tier ?? null}
            role={card?.role}
          />
        ))}
      </ul>
      <p className="season-detail">{t('season.duo', { games: duo.games, winrate })}</p>
    </div>
  );
}
