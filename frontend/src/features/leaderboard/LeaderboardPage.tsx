import {
  LEADERBOARD_MIN_GAMES,
  rankLeaderboard,
  ROLES,
  type LeaderboardRow,
  type LeaderboardSort,
} from '@arrakis/backend/domain';
import { useRef, useState, type RefObject } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Delta } from './Delta.tsx';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useAccount, useLoaded } from '../../data/DataContext.tsx';
import { useCardDetails } from '../../data/use-card-details.ts';
import type { DataSource } from '../../data/data-source.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { RoleAndTeam } from '../../shared/identity/RoleAndTeam.tsx';
import { cardTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { ModuleTitle, PageTitle } from '../../shared/layout/Titles.tsx';
import { biggestGains, type LeaderboardData, type LeaderboardEntry } from './leaderboard.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { ratingDelta } from '../../shared/rating-delta.ts';
import { usePageTitle } from '../../shared/page-title.ts';

const ALL_ROLES = 'all';
const SORTABLE: readonly { readonly sort: LeaderboardSort; readonly label: TextKey }[] = [
  { sort: 'rating', label: 'lb.col.rating' },
  { sort: 'winrate', label: 'lb.col.winrate' },
  { sort: 'kda', label: 'lb.col.kda' },
  { sort: 'games', label: 'lb.col.games' },
];
/** La taille des cartes du podium, du premier au troisième (celle de la maquette). */
const PODIUM_SCALES = [0.56, 0.48, 0.48] as const;
/** L'ancre de la ligne du joueur connecté. */
const MY_ROW_ID = 'my-place';

const loadLeaderboard = (source: DataSource): Promise<LeaderboardData> => source.loadLeaderboard();

/** Le filtre et le tri, lus dans l'adresse de la page : un lien partagé garde la vue. */
function useLeaderboardOptions() {
  const [params, setParams] = useSearchParams();
  const role = ROLES.find((r) => r === params.get('role'));
  const sort = SORTABLE.find((s) => s.sort === params.get('sort'))?.sort ?? 'rating';

  const set = (name: 'role' | 'sort', value: string | undefined) => {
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

  return { role, sort, set };
}

/** Le joueur de « Ma carte » (glossaire) ; `undefined` tant qu'on ne sait pas, ou sans carte liée. */
function useMyPlayerId(): string | undefined {
  const { account } = useAccount();
  return account.status === 'signedIn' && account.card.status === 'linked'
    ? account.card.card.playerId
    : undefined;
}

/** Classement de la saison en cours (cas d'usage V1), au design de la maquette V2. */
export function LeaderboardPage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadLeaderboard, null);
  usePageTitle(t('lb.title'));
  const season = loaded.status === 'ready' ? loaded.data.seasonName : null;
  const lede =
    loaded.status !== 'ready'
      ? '\u00a0' // La place de la ligne, le temps de la lire.
      : season === null
        ? t('lb.season.none')
        : t('lb.season.active', { season });

  return (
    <LoadArea
      className="lb-page"
      status={loaded.status}
      error={t('lb.error')}
      onRetry={loaded.retry}
      header={
        <header>
          <PageTitle action={<Link to="/album">{t('album.title')}</Link>}>
            {t('lb.title')}
          </PageTitle>
          {loaded.status !== 'error' && <p className="lb-lede">{lede}</p>}
        </header>
      }
      loading={
        <>
          <EmptyBlock />
          <EmptyBlock size="large" />
        </>
      }
    >
      {loaded.status === 'ready' && loaded.data.seasonName !== null && (
        <Leaderboard {...loaded.data} />
      )}
    </LoadArea>
  );
}

interface RankedEntry extends LeaderboardRow {
  readonly entry: LeaderboardEntry;
}

function Leaderboard({ seasonName, entries, teamColors }: LeaderboardData) {
  const { t } = useI18n();
  const { role, sort, set } = useLeaderboardOptions();

  if (entries.length === 0) {
    return <EmptyState title={t('lb.empty.start')}>{t('lb.empty.start.message')}</EmptyState>;
  }

  // L'ordre, le départage et les rangs viennent du domaine ; la page les affiche.
  const byId = new Map(entries.map((e) => [e.playerId, e]));
  const rank = (options: Parameters<typeof rankLeaderboard>[1]): RankedEntry[] =>
    rankLeaderboard(entries, options).flatMap((row) => {
      const entry = byId.get(row.playerId);
      return entry ? [{ ...row, entry }] : [];
    });
  const season = rank({});
  const inRole = role === undefined ? {} : { role };
  const rows = rank({ ...inRole, sort });
  const minGames = t('lb.empty.minGames', { n: LEADERBOARD_MIN_GAMES });

  if (season.length === 0) return <EmptyState title={t('lb.empty.nobody')}>{minGames}</EmptyState>;

  return (
    <>
      {/* Le podium suit le filtre, pas le tri : il montre toujours les meilleures notes. */}
      {rows.length > 0 && (
        <Podium top3={rank(inRole).slice(0, 3)} seasonName={seasonName} teamColors={teamColors} />
      )}

      <div className="lb-columns">
        <div className="lb-main">
          <Filters
            label={t('lb.role')}
            filters={[
              { id: ALL_ROLES, label: t('common.all') },
              ...ROLES.map((r) => ({ id: r, label: t(`lb.role.${r}`) })),
            ]}
            selected={role ?? ALL_ROLES}
            onSelect={(id) => {
              set('role', id === ALL_ROLES ? undefined : id);
            }}
          />
          {rows.length === 0 ? (
            <EmptyState title={t('lb.empty.role')}>{minGames}</EmptyState>
          ) : (
            <Table
              rows={rows}
              teamColors={teamColors}
              sort={sort}
              onSort={(next) => {
                set('sort', next === 'rating' ? undefined : next);
              }}
            />
          )}
        </div>
        <Gains gainers={biggestGains(season.map((row) => row.entry))} />
      </div>
    </>
  );
}

function Podium({
  top3,
  seasonName,
  teamColors,
}: Pick<LeaderboardData, 'seasonName' | 'teamColors'> & {
  readonly top3: readonly RankedEntry[];
}) {
  const { t } = useI18n();
  const details = useCardDetails(top3.map(({ entry }) => entry.playerId));
  return (
    <Block>
      <ol className="lb-podium" aria-label={t('lb.podium')}>
        {top3.map(({ entry, rank }, index) => (
          <li key={entry.playerId} className={`lb-place lb-place-${String(index + 1)}`}>
            <span className="lb-place-rank">{rank}</span>
            <Link
              to={`/player/${entry.playerId}`}
              aria-label={t('lb.openProfile', { name: entry.nickname })}
            >
              <PlayerCard
                playerId={entry.playerId}
                nickname={entry.nickname}
                initials={initialsOf(entry.nickname)}
                rating={entry.rating}
                tier={entry.tier}
                team={cardTeam(teamColors, entry.teamTag)}
                season={seasonName}
                role={entry.role}
                impact={entry.impact}
                consistency={entry.consistency}
                clutch={entry.clutch}
                games={entry.games}
                {...details.get(entry.playerId)}
                scale={PODIUM_SCALES[index] ?? PODIUM_SCALES[2]}
              />
            </Link>
          </li>
        ))}
      </ol>
    </Block>
  );
}

function Table({
  rows,
  teamColors,
  sort,
  onSort,
}: {
  readonly rows: readonly RankedEntry[];
  readonly teamColors: readonly TeamWithColor[];
  readonly sort: LeaderboardSort;
  readonly onSort: (sort: LeaderboardSort) => void;
}) {
  const { t } = useI18n();
  const myPlayerId = useMyPlayerId();
  const myLink = useRef<HTMLAnchorElement>(null);
  // Sur téléphone, la page s'ouvre sur l'essentiel, sauf si le tri vient d'une colonne cachée.
  const [allColumns, setAllColumns] = useState(sort !== 'rating');

  return (
    <>
      <div className="lb-tools">
        {rows.some(({ entry }) => entry.playerId === myPlayerId) && (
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
        )}
        <button
          type="button"
          className="ak-tab lb-all-columns"
          aria-pressed={allColumns}
          onClick={() => {
            setAllColumns(!allColumns);
            // Un tri par une colonne qui se cache ne se comprendrait plus.
            if (allColumns && sort !== 'rating') onSort('rating');
          }}
        >
          {t('lb.allColumns')}
        </button>
      </div>
      <Block>
        <div className={allColumns ? 'lb-scroll' : 'lb-scroll lb-essentials'}>
          <table className="lb-table" aria-label={t('lb.title')}>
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
              {rows.map(({ entry, rank }) => (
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
    </>
  );
}

const FORM_ARROW = { up: '↑', stable: '→', down: '↓' } as const;

function Row({
  entry,
  rank,
  teamColors,
  myLink,
}: {
  readonly entry: LeaderboardEntry;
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
      className={isMine ? 'lb-mine' : undefined}
      onClick={({ target }) => {
        if (target instanceof Element && target.closest('a')) return;
        void navigate(profile);
      }}
    >
      <td className="lb-rank">{rank}</td>
      <td>
        <PlayerName nickname={entry.nickname}>
          <Link ref={myLink} className="lb-name" to={profile}>
            {entry.nickname}
          </Link>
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
      </td>
      <td className="lb-rating">{entry.rating}</td>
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

function Gains({ gainers }: { readonly gainers: readonly LeaderboardEntry[] }) {
  const { t } = useI18n();
  if (gainers.length === 0) return null;
  return (
    <aside aria-label={t('lb.gains')}>
      <Block>
        <ModuleTitle level={2}>{t('lb.gains')}</ModuleTitle>
        <ul className="lb-gains" aria-label={t('lb.gains')}>
          {gainers.map((entry) => (
            <li key={entry.playerId}>
              <PlayerName nickname={entry.nickname}>
                <Link to={`/player/${entry.playerId}`}>{entry.nickname}</Link>
              </PlayerName>
              <Delta delta={ratingDelta(entry)} />
            </li>
          ))}
        </ul>
      </Block>
    </aside>
  );
}
