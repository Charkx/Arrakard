import { LEADERBOARD_MIN_GAMES, ROLES, type LeaderboardSort } from '@arrakis/backend/domain';
import { useRef, useState, type RefObject } from 'react';
import { Link, useLocation, useNavigate, useSearchParams, type Location } from 'react-router-dom';
import { useAccount } from '../../data/DataContext.tsx';
import { useCardDetailsIn } from '../../data/use-card-details-in.ts';
import { Button } from '../../shared/components/Button.tsx';
import { focusArea } from '../../shared/focus.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { RoleAndTeam } from '../../shared/identity/RoleAndTeam.tsx';
import { RoleIcon } from '../../shared/identity/RoleIcon.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { ratingDelta } from '../../shared/rating-delta.ts';
import { Delta } from './Delta.tsx';
import {
  seasonRanking,
  seasonCards,
  type RankedPlayer,
  type SeasonPageData,
  type SeasonPlayer,
  type SeasonSummary,
} from './season.ts';
import { SeasonCard } from './SeasonCard.tsx';

const ALL_ROLES = 'all';
const SORTABLE: readonly { readonly sort: LeaderboardSort; readonly label: TextKey }[] = [
  { sort: 'rating', label: 'lb.col.rating' },
  { sort: 'winrate', label: 'lb.col.winrate' },
  { sort: 'kda', label: 'lb.col.kda' },
  { sort: 'games', label: 'lb.col.games' },
];
/** L'ancre de la ligne du joueur connecté. */
const MY_ROW_ID = 'my-place';

/** Le rôle, le tri et l'affichage, lus dans l'adresse de la page : un lien partagé garde la vue. */
function useRankingOptions() {
  const [params, setParams] = useSearchParams();
  const role = ROLES.find((r) => r === params.get('role'));
  const sort = SORTABLE.find((s) => s.sort === params.get('sort'))?.sort ?? 'rating';

  const view = params.get('view') === 'cards' ? 'cards' : 'table';

  const set = (name: 'role' | 'sort' | 'view', value: string | undefined) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === undefined) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true },
    );
  };

  return { role, sort, view, set };
}

/** Le joueur de « Ma carte » (glossaire) ; `undefined` tant qu'on ne sait pas, ou sans carte liée. */
function useMyPlayerId(): string | undefined {
  const { account } = useAccount();
  return account.status === 'signedIn' && account.card.status === 'linked'
    ? account.card.card.playerId
    : undefined;
}

/** Le classement d'une saison, en tableau ou en cartes. */
export function Ranking({
  season,
  players,
  teamColors,
}: Pick<SeasonPageData, 'players' | 'teamColors'> & { readonly season: SeasonSummary }) {
  const { t } = useI18n();
  const { role, sort, view, set } = useRankingOptions();
  const myPlayerId = useMyPlayerId();
  const myLink = useRef<HTMLAnchorElement>(null);
  // Sur téléphone, la page s'ouvre sur l'essentiel, sauf si le tri vient d'une colonne cachée.
  const [allColumns, setAllColumns] = useState(sort !== 'rating');

  const rows = seasonRanking(players, season, { sort, ...(role && { role }) });
  const title = t(season.closed ? 'season.ranking.closed' : 'season.ranking.open');
  const isTable = view === 'table';
  const isRanked = isTable && rows.length > 0;
  const setSort = (next: LeaderboardSort) => {
    set('sort', next === 'rating' ? undefined : next);
  };

  return (
    <section>
      <SectionTitle
        action={
          isRanked &&
          rows.some(({ player }) => player.playerId === myPlayerId) && (
            <a
              className="lb-my-place"
              href={`#${MY_ROW_ID}`}
              onClick={(event) => {
                // Sans changer l'adresse : elle sert au routeur, et se partage.
                event.preventDefault();
                // Au centre, la ligne n'est sous aucune des deux barres du site.
                myLink.current?.focus({ preventScroll: true });
                myLink.current?.scrollIntoView({ block: 'center' });
              }}
            >
              {t('lb.myPlace')}
            </a>
          )
        }
      >
        {title}
      </SectionTitle>
      <div className="lb-tools">
        <Filters
          label={t('lb.role')}
          filters={[
            { id: ALL_ROLES, label: t('common.all') },
            ...ROLES.map((r) => ({
              id: r,
              label: t(`lb.role.${r}`),
              icon: <RoleIcon role={r} />,
            })),
          ]}
          selected={role ?? ALL_ROLES}
          onSelect={(id) => {
            set('role', id === ALL_ROLES ? undefined : id);
          }}
        />
        <div className="lb-views">
          <Filters
            label={t('season.view')}
            filters={[
              { id: 'table', label: t('season.view.table') },
              { id: 'cards', label: t('season.view.cards') },
            ]}
            selected={view}
            onSelect={(id) => {
              set('view', id === 'cards' ? id : undefined);
            }}
          />
          {isRanked && (
            <button
              type="button"
              className="ak-tab lb-all-columns"
              aria-pressed={allColumns}
              onClick={() => {
                setAllColumns(!allColumns);
                // Un tri par une colonne qui se cache ne se comprendrait plus.
                if (allColumns && sort !== 'rating') setSort('rating');
              }}
            >
              {t('lb.allColumns')}
            </button>
          )}
        </div>
      </div>
      {isRanked ? (
        <>
          <Table
            rows={rows}
            teamColors={teamColors}
            label={title}
            sort={sort}
            onSort={setSort}
            allColumns={allColumns}
            myPlayerId={myPlayerId}
            myLink={myLink}
          />
          <p className="season-note season-note--after">
            {t('season.ranking.note', { n: LEADERBOARD_MIN_GAMES })}
          </p>
        </>
      ) : isTable ? (
        <EmptyState title={t(role === undefined ? 'lb.empty.nobody' : 'lb.empty.role')}>
          {t('lb.empty.minGames', { n: LEADERBOARD_MIN_GAMES })}
        </EmptyState>
      ) : (
        <Cards players={seasonCards(players, role)} season={season} teamColors={teamColors} />
      )}
    </section>
  );
}

/** Combien de cartes s'ajoutent à la fois : chaque lot lit ses champions et ses badges. */
const BATCH = 24;

interface CardsProps {
  readonly players: readonly SeasonPlayer[];
  readonly season: SeasonSummary;
  readonly teamColors: readonly TeamWithColor[];
}

/**
 * Combien de lots sont montrés. Le nombre vit dans l'étape de l'historique, comme les lignes ouvertes
 * d'un profil : au Retour, la page a la même hauteur. Un autre rôle repart du premier lot.
 */
function useCardBatches() {
  const location = useLocation() as Location<{ readonly cardBatches?: number } | null>;
  const navigate = useNavigate();
  const batches = location.state?.cardBatches ?? 1;
  const showNext = () => {
    void navigate(location, {
      replace: true,
      state: { ...location.state, cardBatches: batches + 1 },
    });
  };
  return { batches, showNext };
}

/** Toutes les cartes de la saison, dès la première partie. */
function Cards({ players, season, teamColors }: CardsProps) {
  const { t } = useI18n();
  const { batches, showNext } = useCardBatches();
  const list = useRef<HTMLUListElement>(null);
  if (players.length === 0) {
    return (
      <EmptyState title={t('season.cards.noRole')}>{t('season.cards.noRole.message')}</EmptyState>
    );
  }
  return (
    <>
      <ul ref={list} className="season-cards" aria-label={t('season.cards')}>
        {Array.from({ length: batches }, (_, batch) => (
          <CardBatch
            key={batch}
            players={players.slice(batch * BATCH, (batch + 1) * BATCH)}
            season={season}
            teamColors={teamColors}
          />
        ))}
      </ul>
      {players.length > batches * BATCH && (
        <div className="season-more">
          <Button
            variant="quiet"
            onClick={() => {
              showNext();
              // Au dernier lot, le bouton disparaît : le clavier repart de la liste.
              if (players.length <= (batches + 1) * BATCH) {
                focusArea(list.current, { preventScroll: true });
              }
            }}
          >
            {t('season.cards.more')}
          </Button>
        </div>
      )}
    </>
  );
}

function CardBatch({ players, season, teamColors }: CardsProps) {
  const detailsOf = useCardDetailsIn(
    { seasonId: season.seasonId, seasonClosed: season.closed },
    players.map(({ playerId }) => playerId),
  );
  return players.map((player) => (
    <li key={player.playerId}>
      <SeasonCard
        player={player}
        season={season}
        teamColors={teamColors}
        details={detailsOf(player.playerId)}
      />
    </li>
  ));
}

function Table({
  rows,
  teamColors,
  label,
  sort,
  onSort,
  allColumns,
  myPlayerId,
  myLink,
}: {
  readonly rows: readonly RankedPlayer[];
  readonly teamColors: readonly TeamWithColor[];
  readonly label: string;
  readonly sort: LeaderboardSort;
  readonly onSort: (sort: LeaderboardSort) => void;
  readonly allColumns: boolean;
  readonly myPlayerId: string | undefined;
  readonly myLink: RefObject<HTMLAnchorElement | null>;
}) {
  const { t } = useI18n();

  return (
    <Block>
      <div className={allColumns ? 'lb-scroll' : 'lb-scroll lb-essentials'}>
        <table className="lb-table" aria-label={label}>
          <thead>
            <tr>
              <th scope="col">{t('lb.col.rank')}</th>
              <th scope="col">{t('lb.col.player')}</th>
              {SORTABLE.map((column) => (
                <th
                  key={column.sort}
                  scope="col"
                  aria-sort={sort === column.sort ? 'descending' : 'none'}
                >
                  <button
                    type="button"
                    title={t('lb.sortBy', { column: t(column.label) })}
                    onClick={() => {
                      onSort(column.sort);
                    }}
                  >
                    {t(column.label)}
                  </button>
                </th>
              ))}
              <th scope="col">{t('lb.col.form')}</th>
              <th scope="col" title={t('lb.col.evolution.title')}>
                {t('lb.col.evolution')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ player: entry, rank }) => (
              <Row
                key={entry.playerId}
                entry={entry}
                rank={rank}
                teamColors={teamColors}
                myLink={entry.playerId === myPlayerId ? myLink : undefined}
              />
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

const FORM_ARROW = { up: '↑', stable: '→', down: '↓' } as const;

function Row({
  entry,
  rank,
  teamColors,
  myLink,
}: {
  readonly entry: SeasonPlayer;
  readonly rank: number;
  readonly teamColors: readonly TeamWithColor[];
  /** Sur la ligne du joueur connecté seulement : le lien que « Ma place » atteint. */
  readonly myLink: RefObject<HTMLAnchorElement | null> | undefined;
}) {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const profile = `/player/${entry.playerId}`;
  const isMine = myLink !== undefined;
  const form = t(`lb.form.${entry.recentForm}`);

  return (
    // Toute la ligne s'ouvre à la souris ; au clavier et pour un lecteur
    // d'écran, c'est le nom du joueur qui est le lien. Un lien de la ligne garde le sien.
    <tr
      id={isMine ? MY_ROW_ID : undefined}
      className={isMine ? 'lb-mine' : entry.archived ? 'lb-archived' : undefined}
      onClick={({ target }) => {
        if (entry.archived || (target instanceof Element && target.closest('a'))) return;
        void navigate(profile);
      }}
    >
      <td className="lb-rank">{rank}</td>
      <td>
        <div className="lb-player">
          <PlayerAvatar
            playerId={entry.playerId}
            nickname={entry.nickname}
            tier={entry.tier}
            role={entry.role}
          />
          <div>
            <PlayerName nickname={entry.nickname}>
              {entry.archived ? (
                <span className="lb-name">{entry.nickname}</span>
              ) : (
                <Link ref={myLink} className="lb-name" to={profile}>
                  {entry.nickname}
                </Link>
              )}
            </PlayerName>
            <div className="lb-sub">
              {isMine && (
                <>
                  <strong>{t('lb.you')}</strong>
                  {' · '}
                </>
              )}
              <RoleAndTeam
                role={t(`lb.role.${entry.role}`)}
                teamTag={entry.teamTag}
                teamColors={teamColors}
              />
            </div>
          </div>
        </div>
      </td>
      <td className={`lb-rating lb-rating--${entry.tier}`}>{entry.rating}</td>
      <td>{new Intl.NumberFormat(locale, { style: 'percent' }).format(entry.winrate / 100)}</td>
      <td>
        {new Intl.NumberFormat(locale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(entry.kda)}
      </td>
      <td>{entry.games}</td>
      <td>
        <span className={`lb-form ${entry.recentForm}`} role="img" aria-label={form} title={form}>
          {FORM_ARROW[entry.recentForm]}
        </span>
      </td>
      <td>
        <Delta delta={ratingDelta(entry)} />
      </td>
    </tr>
  );
}
