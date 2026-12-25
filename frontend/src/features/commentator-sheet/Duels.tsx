import {
  tierOf,
  type CommentatorSheet,
  type MatchResult,
  type SheetPlayer,
} from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { championName } from '../../shared/champions.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { ModuleTitle, SectionTitle } from '../../shared/layout/Titles.tsx';
import { kdaText } from './kda-text.ts';

/** Les cinq duels, puis les titulaires qui n'y ont pas de poste. */
export function Duels({
  sheet: { duels, unplaced, closestDuelRole },
  teams,
  cardsUnread,
}: {
  readonly sheet: CommentatorSheet;
  readonly teams: readonly [TeamWithColor, TeamWithColor];
  readonly cardsUnread: boolean;
}) {
  const { t } = useI18n();
  // Sans les notes, aucun rôle n'est connu : tous les titulaires sont dans `unplaced`.
  const unplacedTitle = t(cardsUnread ? 'team.starters' : 'sheet.unplaced');
  return (
    <>
      <section aria-label={t('sheet.duels')}>
        <SectionTitle>{t('sheet.duels')}</SectionTitle>
        {cardsUnread ? (
          <p className="cs-note">{t('edition.cards.error')}</p>
        ) : (
          <ol className="cs-duels">
            {duels.map(({ role, sides: [a, b] }) => (
              <li key={role} className="cs-duel">
                <Seat player={a} />
                <span className={role === closestDuelRole ? 'cs-role closest' : 'cs-role'}>
                  {role}
                  {role === closestDuelRole && (
                    <span className="sr-only"> ({t('sheet.duels.closest')})</span>
                  )}
                </span>
                <Seat player={b} />
              </li>
            ))}
          </ol>
        )}
      </section>
      {unplaced.some((players) => players.length > 0) && (
        <section aria-label={unplacedTitle} className="cs-part">
          <ModuleTitle>{unplacedTitle}</ModuleTitle>
          {!cardsUnread && <p className="cs-note">{t('sheet.unplaced.why')}</p>}
          <ul className="cs-unplaced">
            <Unplaced team={teams[0].name} players={unplaced[0]} />
            <Unplaced team={teams[1].name} players={unplaced[1]} />
          </ul>
        </section>
      )}
    </>
  );
}

/** Un poste : son titulaire, ou sa place vide. */
function Seat({ player }: { readonly player: SheetPlayer | null }) {
  const { t, language } = useI18n();
  if (player === null) return <span className="cs-seat empty">{t('sheet.duels.empty')}</span>;

  const { playerId, card, topChampions, lastResults } = player;
  const about = [
    card && t('sheet.kda', { kda: kdaText(card.kda, language) }),
    // Deux graphies d'un même champion ne s'écrivent qu'une fois.
    [...new Set(topChampions.map(championName))].join(', '),
  ];
  return (
    <Link to={`/player/${playerId}`} className="cs-seat">
      <NameAndRating player={player} />
      <span className="cs-seat-about">{about.filter(Boolean).join(' · ')}</span>
      {lastResults.length > 0 && <LastResults results={lastResults} />}
    </Link>
  );
}

function NameAndRating({ player: { nickname, card } }: { readonly player: SheetPlayer }) {
  return (
    <span className="cs-name">
      {nickname}
      {card && (
        <>
          {' '}
          <span className={`cs-rating ${tierOf(card.rating)}`}>{card.rating}</span>
        </>
      )}
    </span>
  );
}

/** Du plus ancien au plus récent : des lettres pour l'œil, des mots pour un lecteur d'écran. */
function LastResults({ results }: { readonly results: readonly MatchResult[] }) {
  const { t } = useI18n();
  const words = results.map((result) => t(`sheet.lastResults.${result}`)).join(', ');
  return (
    <span className="cs-results">
      <span className="sr-only">{t('sheet.lastResults', { results: words })}</span>
      {results.map((result, i) => (
        <span key={i} aria-hidden="true" className={`cs-result ${result}`}>
          {t(result === 'win' ? 'edition.col.wins' : 'edition.col.losses')}
        </span>
      ))}
    </span>
  );
}

/** Les titulaires d'une équipe qui n'ont pas de poste ; rien s'ils en ont tous un. */
function Unplaced({
  team,
  players,
}: {
  readonly team: string;
  readonly players: readonly SheetPlayer[];
}) {
  const { t } = useI18n();
  if (players.length === 0) return null;
  return (
    <li>
      <strong>{t('sheet.unplaced.team', { team })}</strong>{' '}
      {players.map((player, i) => (
        <span key={player.playerId}>
          {i > 0 && ', '}
          <Link to={`/player/${player.playerId}`}>
            <NameAndRating player={player} />
          </Link>
        </span>
      ))}
    </li>
  );
}
