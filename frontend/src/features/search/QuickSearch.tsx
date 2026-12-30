import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useEscape } from '../../shared/escape.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { todayInParis } from '../../shared/today.ts';
import {
  quickSearch,
  type QuickSearchData,
  type SearchableEdition,
  type SearchablePlayer,
  type SearchableTeam,
} from './search.ts';
import './search.css';

const loadQuickSearch = (source: DataSource): Promise<QuickSearchData> => source.loadQuickSearch();

/** La recherche rapide : son bouton dans l'en-tête, et la fenêtre qu'il ouvre (V9). */
export function QuickSearch() {
  const { t } = useI18n();
  // La page où elle s'est ouverte : aller ailleurs (un résultat, le bouton Retour) la ferme.
  const { key } = useLocation();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  if (openedAt !== null && openedAt !== key) setOpenedAt(null);

  return (
    <>
      <button
        type="button"
        className="search-open"
        aria-label={t('search.title')}
        aria-haspopup="dialog"
        onClick={() => {
          setOpenedAt(key);
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
        <span className="search-open-text">{t('search.title')}</span>
      </button>
      {openedAt !== null && (
        <SearchWindow
          onClose={() => {
            setOpenedAt(null);
          }}
        />
      )}
    </>
  );
}

/** Une vraie fenêtre modale : le navigateur y garde le focus, et le rend au bouton à la fermeture. */
function SearchWindow({ onClose }: { readonly onClose: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const loaded = useLoaded(loadQuickSearch, null);
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const found = loaded.status === 'ready' ? quickSearch(loaded.data, query) : null;

  // Avant l'affichage, pour que la première lettre tapée après l'ouverture arrive dans le champ.
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  const close = () => {
    // La fenêtre du navigateur d'abord : c'est elle qui rend le focus au bouton. Son événement
    // `close` ne part qu'après : sans `onClose` ici, rouvrir aussitôt resterait sans effet.
    dialog.current?.close();
    onClose();
  };
  // Échap ne ferme qu'elle, pas ce qui est ouvert dessous dans la page.
  useEscape(true, close);

  const openFirst = () => {
    const first = found && firstPage(found);
    if (first != null) void navigate(first);
  };

  return (
    <dialog
      ref={dialog}
      className="search-window"
      aria-label={t('search.title')}
      onClose={onClose}
      onClick={({ target }) => {
        // Le contenu couvre toute la fenêtre : un clic sur elle-même est un clic à côté.
        if (target === dialog.current) close();
      }}
    >
      <div className="search-content">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            openFirst();
          }}
        >
          <input
            type="search"
            autoComplete="off"
            placeholder={t('search.title')}
            aria-label={t('search.title')}
            value={query}
            onChange={({ target }) => {
              setQuery(target.value);
            }}
          />
          <Button variant="quiet" onClick={close}>
            {t('search.close')}
          </Button>
        </form>
        <LoadArea
          status={loaded.status}
          error={t('search.error')}
          onRetry={loaded.retry}
          loading={
            <p role="status" className="search-message">
              {t('common.loading')}
            </p>
          }
          quiet
          part
        >
          {found && <Results found={found} hasQuery={query.trim() !== ''} />}
        </LoadArea>
      </div>
    </dialog>
  );
}

const playerPage = (player: SearchablePlayer) => `/player/${player.playerId}`;
const teamPage = (team: SearchableTeam) => `/team/${team.teamId}`;
const editionPage = (edition: SearchableEdition) => `/event/${edition.editionId}`;

/** La page du premier résultat, celle qu'ouvre Entrée ; null sans résultat. */
const firstPage = ({ players, teams, editions }: QuickSearchData): string | null =>
  [...players.map(playerPage), ...teams.map(teamPage), ...editions.map(editionPage)][0] ?? null;

function Results({
  found: { players, teams, editions },
  hasQuery,
}: {
  readonly found: QuickSearchData;
  readonly hasQuery: boolean;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const count = players.length + teams.length + editions.length;
  const dateText = useDateText(todayInParis());

  return (
    <>
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà affichée. */}
      <p role="status" className={count > 0 ? 'sr-only' : 'search-message'}>
        {count > 0
          ? t(`search.count.${form(count)}`, { n: count })
          : t(hasQuery ? 'search.none' : 'search.hint')}
      </p>
      <Kind title={t('search.players')}>
        {players.map((player) => (
          <Result
            key={player.playerId}
            to={playerPage(player)}
            picture={<PlayerAvatar {...player} />}
            name={player.nickname}
            detail={`${t(`lb.role.${player.role}`)} · ${player.seasonName}`}
            rating={player.rating}
          />
        ))}
      </Kind>
      <Kind title={t('search.teams')}>
        {teams.map((team) => (
          <Result
            key={team.teamId}
            to={teamPage(team)}
            picture={
              <TeamCrest teamTag={team.tag} color={team.color ?? undefined} teamId={team.teamId} />
            }
            name={team.name}
          />
        ))}
      </Kind>
      <Kind title={t('search.editions')}>
        {editions.map((edition) => (
          <Result
            key={edition.editionId}
            to={editionPage(edition)}
            name={edition.name}
            detail={dateText(edition.date, { day: 'numeric', month: 'long', year: 'numeric' })}
          />
        ))}
      </Kind>
    </>
  );
}

/** Les résultats d'une sorte, sous leur titre. */
function Kind({
  title,
  children,
}: {
  readonly title: string;
  readonly children: readonly ReactNode[];
}) {
  if (children.length === 0) return null;
  return (
    <section>
      <ModuleTitle level={2}>{title}</ModuleTitle>
      <ul className="search-results">{children}</ul>
    </section>
  );
}

function Result({
  to,
  picture,
  name,
  detail,
  rating,
}: {
  readonly to: string;
  readonly picture?: ReactNode;
  readonly name: string;
  readonly detail?: string;
  readonly rating?: number;
}) {
  return (
    <li>
      <Link to={to} className="search-result">
        {/* L'image répète le nom et le rôle : un lecteur d'écran l'ignore. */}
        {picture !== undefined && <span aria-hidden="true">{picture}</span>}
        <span className="search-result-text">
          <b>{name}</b> {detail !== undefined && <small>{detail}</small>}
        </span>{' '}
        {rating !== undefined && <span className="search-result-rating">{rating}</span>}
      </Link>
    </li>
  );
}
