import type { Role, Tier } from '@arrakis/backend/domain';
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import type { FinalScore } from '../final-score.ts';
import { useI18n, usePluralForm } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import { TierLabel } from '../identity/TierLabel.tsx';
import type { NamedRiser, RecapData } from './recap.ts';
import './recap.css';

/** Le MVP tel que l'accueil le montre en plus : son avatar et son rôle dans l'édition. */
interface MvpDetails {
  /** Son palier de la saison active ; null s'il n'y a pas de note. */
  readonly tier: Tier | null;
  readonly role: Role | null;
}

/** Le vainqueur, le résumé et le MVP d'un récap : ce qui est connu, et rien d'autre. */
export function RecapResults({
  recap: { winnerTeam, eventMvp, tierChangeCount, newcomerCount },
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
    // Une manche qui manque peut donner 1–1 : le vainqueur est connu, pas le score.
    final !== null &&
      final.wins > final.losses &&
      t('recap.final', {
        score: `${String(final.wins)}–${String(final.losses)}`,
        loser: final.loser,
      }),
    tierChangeCount > 0 && t(`recap.tierChanges.${form(tierChangeCount)}`, { n: tierChangeCount }),
    newcomerCount > 0 && t(`recap.newcomers.${form(newcomerCount)}`, { n: newcomerCount }),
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
          {mvpDetails && <PlayerAvatar nickname={eventMvp.nickname} tier={mvpDetails.tier} />}
          <Link to={`/player/${eventMvp.playerId}`}>{eventMvp.nickname}</Link>
          {mvpDetails?.role && (
            <span className="recap-mvp-role">{t(`lb.role.${mvpDetails.role}`)}</span>
          )}
        </p>
      )}
    </div>
  );
}

/** « Qui monte » : chaque joueur, son palier et sa hausse. Le niveau du titre suit la page. */
export function RecapRisers({
  risers,
  level = 2,
}: {
  readonly risers: readonly NamedRiser[];
  readonly level?: 2 | 3;
}) {
  const { t } = useI18n();
  const Heading = `h${level}` as const;
  if (risers.length === 0) return <p className="recap-none">{t('recap.noRiser')}</p>;
  return (
    <div>
      <Heading className="recap-label" id="recap-risers">
        {t('recap.risers')}
      </Heading>
      <ul className="recap-risers" aria-labelledby="recap-risers">
        {risers.map((riser) => (
          <li key={riser.playerId}>
            <PlayerAvatar nickname={riser.nickname} tier={riser.tier} />
            <PlayerName nickname={riser.nickname}>
              <Link to={`/player/${riser.playerId}`}>{riser.nickname}</Link>
            </PlayerName>
            <span className="recap-tier">
              {riser.tierUp && <span className="recap-tier-up">{t('recap.tierUp')}</span>}
              <TierLabel tier={riser.tier} />
            </span>
            <span className="recap-gain">+{riser.ratingAfter - riser.ratingBefore}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
