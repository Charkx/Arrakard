import type { Role, Tier } from '@arrakis/backend/domain';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { FinalScore } from '../final-score.ts';
import { useI18n, usePluralForm } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerLink, type HasProfile } from '../identity/PlayerLink.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import { TierLabel } from '../identity/TierLabel.tsx';
import { Fold } from '../layout/Fold.tsx';
import { ModuleTitle } from '../layout/Titles.tsx';
import type { NamedNewcomer, RecapData } from './recap.ts';
import './recap.css';

/** Le MVP tel que l'accueil le montre en plus : son avatar et son rôle dans l'édition. */
interface MvpDetails {
  /** Son palier de la saison active ; null s'il n'y a pas de note. */
  readonly tier: Tier | null;
  readonly role: Role | null;
}

/** Combien de nouveaux, tant que la base ne les nomme pas ; nommés, ils ont leur liste (ADR 0070). */
export function useNewcomerCountText({
  newcomerCount,
  newcomers,
}: Pick<RecapData, 'newcomerCount' | 'newcomers'>): string | null {
  const { t } = useI18n();
  const form = usePluralForm();
  return newcomers.length > 0 || newcomerCount === 0
    ? null
    : t(`recap.newcomers.${form(newcomerCount)}`, { n: newcomerCount });
}

/** Le vainqueur, le résumé et le MVP d'un récap : ce qui est connu, et rien d'autre. */
export function RecapResults({
  recap,
  final = null,
  mvpDetails = null,
}: {
  readonly recap: RecapData;
  readonly final?: FinalScore | null;
  readonly mvpDetails?: MvpDetails | null;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const { winnerTeam, eventMvp, tierChangeCount } = recap;
  const newcomerCountText = useNewcomerCountText(recap);
  const summary = [
    final !== null &&
      t('recap.final', {
        score: `${String(final.wins)}–${String(final.losses)}`,
        loser: final.loser,
      }),
    tierChangeCount > 0 && t(`recap.tierChanges.${form(tierChangeCount)}`, { n: tierChangeCount }),
    newcomerCountText,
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

/** Les joueurs qu'un récap nomme : ceux qui montent, puis les nouveaux (ADR 0044, ADR 0070). */
export function RecapPlayers({
  recap: { risers, newcomers },
  shown,
  inModule = false,
  roleOf = () => null,
  hasProfile = () => true,
}: {
  readonly recap: Pick<RecapData, 'risers' | 'newcomers'>;
  /** Combien se voient dans chaque liste ; les autres se déplient. */
  readonly shown: number;
  /** Dans une boîte à elle seule, chaque liste a un titre de module. */
  readonly inModule?: boolean;
  /** Le rôle de chacun, si la page le connaît. */
  readonly roleOf?: (playerId: string) => Role | null;
  /** Absent : la page ne sait pas qui est archivé, chacun garde son lien. */
  readonly hasProfile?: HasProfile;
}) {
  const { t } = useI18n();
  const titleOf = (title: string) =>
    inModule ? (
      <ModuleTitle level={2}>{title}</ModuleTitle>
    ) : (
      <h3 className="recap-label">{title}</h3>
    );
  return (
    <div className="recap-players">
      <div>
        {titleOf(t('recap.risers'))}
        {risers.length === 0 ? (
          <p className="recap-none">{t('recap.noRiser')}</p>
        ) : (
          <FoldedList label={t('recap.risers')} shown={shown}>
            {risers.map(({ tierUp, ratingAfter, ratingBefore, ...player }) => (
              <RecapPlayer
                key={player.playerId}
                player={player}
                role={roleOf(player.playerId)}
                hasProfile={hasProfile}
                tierUp={tierUp}
              >
                <span className="recap-gain">+{ratingAfter - ratingBefore}</span>
              </RecapPlayer>
            ))}
          </FoldedList>
        )}
      </div>
      {newcomers.length > 0 && (
        <div>
          {titleOf(t('recap.newcomers'))}
          <FoldedList label={t('recap.newcomers')} shown={shown}>
            {newcomers.map((newcomer) => (
              <RecapPlayer
                key={newcomer.playerId}
                player={newcomer}
                role={roleOf(newcomer.playerId)}
                hasProfile={hasProfile}
              >
                <span className="recap-rating">{newcomer.rating}</span>
              </RecapPlayer>
            ))}
          </FoldedList>
        </div>
      )}
    </div>
  );
}

/** Une liste dont les premiers se voient ; les autres se déplient. */
function FoldedList({
  label,
  shown,
  children,
}: {
  readonly label: string;
  readonly shown: number;
  readonly children: readonly ReactNode[];
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const others = children.slice(shown);
  return (
    <>
      <ul className="recap-list" aria-label={label}>
        {children.slice(0, shown)}
      </ul>
      {others.length > 0 && (
        <Fold summary={t(`recap.others.${form(others.length)}`, { n: others.length })}>
          <ul className="recap-list">{others}</ul>
        </Fold>
      )}
    </>
  );
}

/** Une ligne d'un récap : le joueur, son palier, puis son chiffre. */
function RecapPlayer({
  player: { playerId, nickname, tier },
  role,
  hasProfile,
  tierUp = false,
  children,
}: {
  readonly player: Pick<NamedNewcomer, 'playerId' | 'nickname' | 'tier'>;
  readonly role: Role | null;
  readonly hasProfile: HasProfile;
  /** Il vient de gagner ce palier. */
  readonly tierUp?: boolean;
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <li>
      <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={role} />
      <PlayerName nickname={nickname}>
        <PlayerLink playerId={playerId} nickname={nickname} hasProfile={hasProfile} />
      </PlayerName>
      <span className="recap-tier">
        {tierUp && <span className="recap-tier-up">{t('recap.tierUp')}</span>}
        <TierLabel tier={tier} />
      </span>
      {children}
    </li>
  );
}
