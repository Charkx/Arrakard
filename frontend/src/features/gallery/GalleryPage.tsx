import { ROLES } from '@arrakis/backend/domain';
import { startTransition, useId, useOptimistic, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { RoleAndTeam } from '../../shared/identity/RoleAndTeam.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { PageTitle, SectionTitle } from '../../shared/layout/Titles.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import {
  GALLERY_SORTS,
  GALLERY_TIERS,
  galleryGroups,
  type GalleryData,
  type GalleryPlayer,
} from './gallery.ts';
import './gallery.css';

const ALL = 'all';

const loadGallery = (source: DataSource): Promise<GalleryData> => source.loadGallery();

/** La recherche, les filtres et le tri, lus dans l'adresse : un lien partagé garde la vue. */
function useGalleryOptions() {
  const [params, setParams] = useSearchParams();

  /** Change des réglages dans l'adresse ; un texte vide en retire un. */
  const set = (changes: Partial<Record<'q' | 'role' | 'tier' | 'sort', string>>) => {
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
    tier: GALLERY_TIERS.find((tier) => tier === params.get('tier')),
    sort: GALLERY_SORTS.find((sort) => sort === params.get('sort')) ?? 'rating',
    set,
  };
}

/** La galerie : toutes les cartes de la saison en cours (cas d'usage V6). */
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
      {loaded.status === 'ready' && <Season {...loaded.data} />}
    </LoadArea>
  );
}

function Season({ seasonName, players, teamColors }: GalleryData) {
  const { t } = useI18n();
  if (seasonName === null) return <p className="empty-state">{t('lb.season.none')}</p>;
  // Une saison dont tous les joueurs sont archivés n'a pas de carte non plus.
  if (galleryGroups(players).length === 0) {
    return <EmptyState title={t('lb.empty.start')}>{t('gallery.start.message')}</EmptyState>;
  }
  return <Gallery players={players} teamColors={teamColors} />;
}

function Gallery({ players, teamColors }: Pick<GalleryData, 'players' | 'teamColors'>) {
  const { t } = useI18n();
  const { search, role, tier, sort, set } = useGalleryOptions();
  // Le routeur change l'adresse dans une transition, donc un peu après la
  // frappe : le champ montre tout de suite le texte tapé, les cartes suivent.
  const [typed, setTyped] = useOptimistic(search);
  const searchBox = useRef<HTMLInputElement>(null);
  const form = usePluralForm();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  // Ni la recherche, toujours visible, ni le tri, qui ne cache aucune carte.
  const active = [role, tier].filter((filter) => filter !== undefined).length;

  const groups = galleryGroups(players, { search, role, tier, sort });
  const total = groups.reduce((sum, group) => sum + group.players.length, 0);

  return (
    <>
      <div className="gallery-toolbar">
        <input
          ref={searchBox}
          type="search"
          placeholder={t('gallery.search')}
          aria-label={t('gallery.search')}
          value={typed}
          onChange={({ target }) => {
            startTransition(() => {
              setTyped(target.value);
              set({ q: target.value });
            });
          }}
        />
        {/* Le bouton et le repli n'existent que sur téléphone (gallery.css). */}
        <button
          type="button"
          className="gallery-filters-toggle"
          aria-expanded={filtersOpen}
          aria-controls={filtersId}
          onClick={() => {
            setFiltersOpen(!filtersOpen);
          }}
        >
          {active === 0
            ? t('gallery.filters')
            : t(`gallery.filters.${form(active)}`, { n: active })}
        </button>
        <div
          id={filtersId}
          className={filtersOpen ? 'gallery-filters gallery-filters--open' : 'gallery-filters'}
        >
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
            label={t('gallery.tier')}
            filters={[
              { id: ALL, label: t('common.all') },
              ...GALLERY_TIERS.map((id) => ({ id, label: t(`tier.${id}`) })),
            ]}
            selected={tier ?? ALL}
            onSelect={(id) => {
              set({ tier: id === ALL ? '' : id });
            }}
          />
          <label className="gallery-sort">
            {t('gallery.sort')}
            <select
              value={sort}
              onChange={({ target }) => {
                set({ sort: target.value === 'rating' ? '' : target.value });
              }}
            >
              {GALLERY_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`gallery.sort.${s}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Annoncé par un lecteur d'écran à chaque recherche ou filtre. */}
      <p className="gallery-count" aria-live="polite">
        <PlayerCount count={total} />
      </p>

      {total === 0 && (
        <EmptyState title={t('gallery.nobody')}>
          {t('gallery.nobody.message')}
          <Button
            variant="quiet"
            onClick={() => {
              set({ q: '', role: '', tier: '' });
              // Le bouton va disparaître : le clavier repart du champ de recherche.
              searchBox.current?.focus();
            }}
          >
            {t('gallery.clear')}
          </Button>
        </EmptyState>
      )}

      {groups.map((group) => (
        <section key={group.tier} className="gallery-group">
          <SectionTitle action={<PlayerCount count={group.players.length} />}>
            <TierLabel tier={group.tier} />
          </SectionTitle>
          <ul className="gallery-cards" aria-label={t(`tier.${group.tier}`)}>
            {group.players.map((player) => (
              <li key={player.playerId}>
                <MiniCard player={player} teamColors={teamColors} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function PlayerCount({ count }: { readonly count: number }) {
  const { t } = useI18n();
  const form = usePluralForm();
  return <span>{t(`gallery.count.${form(count)}`, { n: count })}</span>;
}

/**
 * La carte d'un joueur en petit : son palier, son pseudo, son rôle, son équipe, sa note. Toute la
 * carte mène au profil : le lien du pseudo s'étend sur elle, et celui de l'équipe passe devant.
 */
function MiniCard({
  player,
  teamColors,
}: {
  readonly player: GalleryPlayer;
  readonly teamColors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const { playerId, nickname, tier, teamTag, rating } = player;
  return (
    <div className={`gallery-card gallery-card--${tier}`}>
      <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={player.role} />
      <span className="gallery-card-player">
        <PlayerName nickname={nickname}>
          <Link to={`/player/${playerId}`}>{nickname}</Link>
        </PlayerName>
        <span className="gallery-card-role">
          <RoleAndTeam
            role={t(`lb.role.${player.role}`)}
            teamTag={teamTag}
            teamColors={teamColors}
          />
        </span>
      </span>
      <span className="gallery-card-rating">{rating}</span>
    </div>
  );
}
