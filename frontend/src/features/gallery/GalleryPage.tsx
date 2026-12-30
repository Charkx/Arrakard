import { ROLES } from '@arrakis/backend/domain';
import { startTransition, useOptimistic, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { PageTitle } from '../../shared/layout/Titles.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { GALLERY_PERIODS, galleryGroups, seasonInSentence, type GalleryData } from './gallery.ts';
import { PlayerCount, SeasonCards } from './SeasonCards.tsx';
import { useGalleryCardDetails } from './use-gallery-card-details.ts';
import './gallery.css';

const ALL = 'all';

const loadGallery = (source: DataSource): Promise<GalleryData> => source.loadGallery();

/** La recherche et les filtres, lus dans l'adresse : Retour et un lien partagé gardent la vue. */
function useGalleryOptions() {
  const [params, setParams] = useSearchParams();

  /** Change des réglages dans l'adresse ; un texte vide en retire un. */
  const set = (changes: Partial<Record<'q' | 'role' | 'period', string>>) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [name, value] of Object.entries(changes)) {
          if (value === '') next.delete(name);
          else next.set(name, value);
        }
        return next;
      },
      { replace: true },
    );
  };

  return {
    search: params.get('q') ?? '',
    role: ROLES.find((role) => role === params.get('role')),
    period: GALLERY_PERIODS.find((period) => period === params.get('period')),
    set,
  };
}

/** La galerie : tous les joueurs, chacun avec la carte de sa dernière saison (cas d'usage V6). */
export function GalleryPage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadGallery, null);
  usePageTitle(t('gallery.title'));

  return (
    <LoadArea
      status={loaded.status}
      error={t('gallery.error')}
      onRetry={loaded.retry}
      header={
        <header>
          <PageTitle action={<Link to="/seasons">{t('nav.seasons')}</Link>}>
            {t('gallery.title')}
          </PageTitle>
          <p className="gallery-intro">{t('gallery.intro')}</p>
        </header>
      }
      loading={
        <>
          <EmptyBlock size="row" />
          <EmptyBlock size="large" />
        </>
      }
    >
      {loaded.status === 'ready' && <Seasons {...loaded.data} />}
    </LoadArea>
  );
}

function Seasons({ seasons, teamColors }: GalleryData) {
  const { t, language } = useI18n();
  // Gardés ici : une saison que la recherche vide, puis rend, retrouve les siens.
  const cardDetails = useGalleryCardDetails();
  const { search, role, period, set } = useGalleryOptions();
  // Le routeur change l'adresse dans une transition, donc un peu après la
  // frappe : le champ montre tout de suite le texte tapé, les cartes suivent.
  const [typed, setTyped] = useOptimistic(search);
  const searchBox = useRef<HTMLInputElement>(null);

  const [latest] = seasons;
  if (latest === undefined) {
    return <EmptyState title={t('lb.empty.start')}>{t('gallery.start.message')}</EmptyState>;
  }

  // Quand la saison en cours n'a encore personne, la dernière jouée garde son nom.
  const latestTitle = latest.closed ? latest.name : t('gallery.thisSeason');
  const groups = galleryGroups(seasons, { search, role, period });
  const firstClosed = groups.find((group) => group.closed);
  const total = groups.reduce((sum, group) => sum + group.players.length, 0);

  return (
    <>
      <div className="gallery-toolbar">
        <label>
          {t('gallery.search')}
          <input
            ref={searchBox}
            type="search"
            placeholder={t('gallery.search.placeholder')}
            value={typed}
            onChange={({ target }) => {
              startTransition(() => {
                setTyped(target.value);
                set({ q: target.value });
              });
            }}
          />
        </label>
        <label>
          {t('gallery.role')}
          <select
            value={role ?? ''}
            onChange={({ target }) => {
              set({ role: target.value });
            }}
          >
            <option value="">{t('common.all')}</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`lb.role.${r}`)}
              </option>
            ))}
          </select>
        </label>
        <Filters
          label={t('gallery.period')}
          filters={[
            { id: ALL, label: t('common.all') },
            { id: 'latest', label: latestTitle },
            { id: 'past', label: t('gallery.period.past') },
          ]}
          selected={period ?? ALL}
          onSelect={(id) => {
            set({ period: id === ALL ? '' : id });
          }}
        />
      </div>

      {/* Chaque saison montre déjà son nombre : le total est pour un lecteur d'écran. */}
      <p className="gallery-count sr-only" aria-live="polite">
        <PlayerCount count={total} />
      </p>

      {total === 0 && (
        <EmptyState title={t('gallery.nobody')}>
          {t('gallery.nobody.message')}
          <Button
            variant="quiet"
            onClick={() => {
              set({ q: '', role: '', period: '' });
              // Le bouton va disparaître : le clavier repart du champ de recherche.
              searchBox.current?.focus();
            }}
          >
            {t('gallery.clear')}
          </Button>
        </EmptyState>
      )}

      {groups.map((group) => (
        <SeasonCards
          key={group.seasonId}
          season={group}
          title={
            group.period === 'latest'
              ? latestTitle
              : t('gallery.lastSeen', { season: seasonInSentence(group.name, language) })
          }
          teamColors={teamColors}
          cardDetails={cardDetails}
          saysTeamIsToday={group === firstClosed}
        />
      ))}
    </>
  );
}
