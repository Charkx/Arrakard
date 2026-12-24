import { ROLES } from '@arrakis/backend/domain';
import { startTransition, useOptimistic, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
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
          <h1 className="page-title">{t('gallery.title')}</h1>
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

function Season({ seasonName, players }: GalleryData) {
  const { t } = useI18n();
  if (seasonName === null) return <p className="empty-state">{t('lb.season.none')}</p>;
  // Une saison dont tous les joueurs sont archivés n'a pas de carte non plus.
  if (galleryGroups(players).length === 0) {
    return (
      <Block>
        <div className="empty-state">
          <strong>{t('lb.empty.start')}</strong>
          {t('gallery.start.message')}
        </div>
      </Block>
    );
  }
  return <Gallery players={players} />;
}

function Gallery({ players }: { readonly players: readonly GalleryPlayer[] }) {
  const { t } = useI18n();
  const { search, role, tier, sort, set } = useGalleryOptions();
  // Le routeur change l'adresse dans une transition, donc un peu après la
  // frappe : le champ montre tout de suite le texte tapé, les cartes suivent.
  const [typed, setTyped] = useOptimistic(search);
  const searchBox = useRef<HTMLInputElement>(null);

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

      {/* Annoncé par un lecteur d'écran à chaque recherche ou filtre. */}
      <p className="gallery-count" aria-live="polite">
        <PlayerCount count={total} />
      </p>

      {total === 0 && (
        <Block>
          <div className="empty-state">
            <strong>{t('gallery.nobody')}</strong>
            {t('gallery.nobody.message')}
            <button
              type="button"
              className="gallery-clear"
              onClick={() => {
                set({ q: '', role: '', tier: '' });
                // Le bouton va disparaître : le clavier repart du champ de recherche.
                searchBox.current?.focus();
              }}
            >
              {t('gallery.clear')}
            </button>
          </div>
        </Block>
      )}

      {groups.map((group) => (
        <section key={group.tier} className="gallery-group">
          <SectionTitle action={<PlayerCount count={group.players.length} />}>
            <TierLabel tier={group.tier} />
          </SectionTitle>
          <ul className="gallery-cards" aria-label={t(`tier.${group.tier}`)}>
            {group.players.map((player) => (
              <li key={player.playerId}>
                <MiniCard player={player} />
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

/** La carte d'un joueur en petit : son palier, son pseudo, son rôle, son équipe, sa note. */
function MiniCard({ player }: { readonly player: GalleryPlayer }) {
  const { t } = useI18n();
  const { playerId, nickname, tier, teamTag, rating } = player;
  const role = t(`lb.role.${player.role}`);
  return (
    <Link className={`gallery-card gallery-card--${tier}`} to={`/player/${playerId}`}>
      <PlayerAvatar nickname={nickname} tier={tier} />
      <span className="gallery-card-player">
        <PlayerName nickname={nickname} />
        <span className="gallery-card-role">
          {teamTag === null ? role : `${role} · ${teamTag}`}
        </span>
      </span>
      <span className="gallery-card-rating">{rating}</span>
    </Link>
  );
}
