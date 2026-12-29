import type { Role, Tier } from '@arrakis/backend/domain';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { FinalScore } from '../final-score.ts';
import { useI18n, usePluralForm } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import { TierLabel } from '../identity/TierLabel.tsx';
import type { NamedNewcomer, NamedRiser, RecapData } from './recap.ts';
import './recap.css';

/** Le MVP tel que l'accueil le montre en plus : son avatar et son rôle dans l'édition. */
interface MvpDetails {
  /** Son palier de la saison active ; null s'il n'y a pas de note. */
  readonly tier: Tier | null;
  readonly role: Role | null;
}

/** Le vainqueur, le résumé et le MVP d'un récap : ce qui est connu, et rien d'autre. */
export function RecapResults({
  recap: { winnerTeam, eventMvp, tierChangeCount, newcomerCount, newcomers },
  final = null,
  mvpDetails = null,
}: {
  readonly recap: RecapData;
  readonly final?: FinalScore | null;
  readonly mvpDetails?: MvpDetails | null;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const summary = [
    final !== null &&
      t('recap.final', {
        score: `${String(final.wins)}–${String(final.losses)}`,
        loser: final.loser,
      }),
    tierChangeCount > 0 && t(`recap.tierChanges.${form(tierChangeCount)}`, { n: tierChangeCount }),
    // Nommés, ils ont leur liste (ADR 0070).
    newcomers.length === 0 &&
      newcomerCount > 0 &&
      t(`recap.newcomers.${form(newcomerCount)}`, { n: newcomerCount }),
  ].filter((sentence) => typeof sentence === 'string');
  // Rien à dire à gauche : « Qui monte » prend toute la place.
  if (winnerTeam === null && eventMvp === null && summary.length === 0) return null;

  return (
    <div className="recap-results">
      {winnerTeam !== null && (
        <div>
          <p className="recap-label">{t('recap.winner')}</p>
          <p className="recap-winner">{winnerTeam}</p>
        </div>
      )}
      {summary.length > 0 && (
        <p className="recap-summary">
          {summary.map((sentence) => (
            <Fragment key={sentence}>
              <span>{sentence}</span>{' '}
            </Fragment>
          ))}
        </p>
      )}
      {eventMvp !== null && (
        <p className="recap-mvp">
          <span className="recap-label">{t('edition.mvp')}</span>
          {mvpDetails && (
            <PlayerAvatar
              playerId={eventMvp.playerId}
              nickname={eventMvp.nickname}
              tier={mvpDetails.tier}
              role={mvpDetails.role}
            />
          )}
          <Link to={`/player/${eventMvp.playerId}`}>{eventMvp.nickname}</Link>
          {mvpDetails?.role && (
            <span className="recap-mvp-role">{t(`lb.role.${mvpDetails.role}`)}</span>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Les joueurs qu'un récap nomme : ceux qui montent, puis les nouveaux. Le niveau des titres
 * suit la page.
 */
export function RecapPlayers({
  recap: { risers, newcomers },
  level = 2,
  shown = Infinity,
}: {
  readonly recap: Pick<RecapData, 'risers' | 'newcomers'>;
  readonly level?: 2 | 3;
  /** Combien se voient dans chaque liste. Les autres nouveaux se déplient ; le reste de ceux
   * qui montent se lit sur la page du récap. */
  readonly shown?: number;
}) {
  return (
    <div className="recap-players">
      <RecapRisers risers={risers.slice(0, shown)} level={level} />
      {newcomers.length > 0 && <RecapNewcomers newcomers={newcomers} level={level} shown={shown} />}
    </div>
  );
}

/** « Qui monte » : chaque joueur, son palier et sa hausse. */
function RecapRisers({
  risers,
  level,
}: {
  readonly risers: readonly NamedRiser[];
  readonly level: 2 | 3;
}) {
  const { t } = useI18n();
  const Heading = `h${level}` as const;
  if (risers.length === 0) return <p className="recap-none">{t('recap.noRiser')}</p>;
  return (
    <div>
      <Heading className="recap-label" id="recap-risers">
        {t('recap.risers')}
      </Heading>
      <ul className="recap-list" aria-labelledby="recap-risers">
        {risers.map((riser) => (
          <RecapPlayer key={riser.playerId} player={riser} tierUp={riser.tierUp}>
            <span className="recap-gain">+{riser.ratingAfter - riser.ratingBefore}</span>
          </RecapPlayer>
        ))}
      </ul>
    </div>
  );
}

/** Les nouveaux (glossaire) : chacun, son palier et sa première note. */
function RecapNewcomers({
  newcomers,
  level,
  shown,
}: {
  readonly newcomers: readonly NamedNewcomer[];
  readonly level: 2 | 3;
  readonly shown: number;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const Heading = `h${level}` as const;
  const others = newcomers.slice(shown);
  const list = (players: readonly NamedNewcomer[], labelId?: string) => (
    <ul className="recap-list" aria-labelledby={labelId}>
      {players.map((newcomer) => (
        <RecapPlayer key={newcomer.playerId} player={newcomer}>
          <span className="recap-rating">{newcomer.rating}</span>
        </RecapPlayer>
      ))}
    </ul>
  );
  return (
    <div>
      <Heading className="recap-label" id="recap-newcomers">
        {t('recap.newcomers')}
      </Heading>
      {list(newcomers.slice(0, shown), 'recap-newcomers')}
      {others.length > 0 && (
        <details className="recap-fold">
          <summary>{t(`recap.moreNewcomers.${form(others.length)}`, { n: others.length })}</summary>
          {list(others)}
        </details>
      )}
    </div>
  );
}

/** Une ligne d'un récap : le joueur, son palier, puis son chiffre. */
function RecapPlayer({
  player: { playerId, nickname, tier },
  tierUp = false,
  children,
}: {
  readonly player: Pick<NamedNewcomer, 'playerId' | 'nickname' | 'tier'>;
  /** Il vient de gagner ce palier. */
  readonly tierUp?: boolean;
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <li>
      <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} />
      <PlayerName nickname={nickname}>
        <Link to={`/player/${playerId}`}>{nickname}</Link>
      </PlayerName>
      <span className="recap-tier">
        {tierUp && <span className="recap-tier-up">{t('recap.tierUp')}</span>}
        <TierLabel tier={tier} />
      </span>
      {children}
    </li>
  );
}
