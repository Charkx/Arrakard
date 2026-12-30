import { compareNames } from '@arrakis/backend/domain';
import { useId } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Failure } from '../../shared/layout/Failure.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { lastCard, loadComparison, type ComparisonPageData, type Place } from './compare.ts';
import { ComparisonLines, SharedGamesBlocks, Story } from './Comparison.tsx';
import './compare.css';

/** La taille des cartes sur la maquette : 198 px de large. */
const CARD_SCALE = 0.62;

/** Les joueurs à proposer : ceux que trouve la recherche rapide, sans les archivés. */
const loadPlayers = async (source: DataSource) => (await source.loadQuickSearch()).players;

/** Les deux places, dans l'adresse : `/compare?a=…&b=…`. */
const PLACES = ['a', 'b'] as const;

/** Deux joueurs face à face (cas d'usage V15). Les règles sont dans l'ADR 0085. */
export function ComparePage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation() as { readonly state: unknown };
  const asked = [params.get('a') ?? '', params.get('b') ?? ''] as const;
  const loaded = useLoaded(loadComparison, asked.join('/'));
  const directory = useLoaded(loadPlayers, null);
  const data = loaded.status === 'ready' ? loaded.data : null;
  const names = data && namesOf(data.places);
  usePageTitle(
    names ? t('compare.documentTitle', { a: names[0], b: names[1] }) : t('compare.title'),
  );

  /** Tant que la page charge, le choix est celui de l'adresse. */
  const chosen = PLACES.map((_, i) => (data ? idAt(data.places[i]) : (asked[i] ?? '')));
  const players = new Map(
    directory.status === 'ready' ? directory.data.map((p) => [p.playerId, p.nickname]) : [],
  );
  // Un joueur jamais noté n'est pas dans la liste, et un lien se lit avant elle.
  for (const id of chosen) if (id !== '' && !players.has(id)) players.set(id, '…');
  for (const place of data?.places ?? []) {
    if (place.status === 'chosen') {
      players.set(place.player.profile.playerId, place.player.profile.nickname);
    }
  }
  const options = [...players].sort(([, a], [, b]) => compareNames(a, b));

  return (
    <div className="lb-page">
      <header>
        <h1 className="page-title">{t('compare.title')}</h1>
        <p className="cp-sources">{t('compare.sources')}</p>
        {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà lue. */}
        <p className="cp-story" aria-live="polite">
          {data?.result && names && <Story comparison={data.result.comparison} names={names} />}
        </p>
      </header>
      {/* Les deux lectures en panne : une seule erreur, qui relance les deux. */}
      {directory.status === 'error' && loaded.status !== 'error' && (
        <Failure
          message={t('compare.playersError')}
          action={t('compare.playersRetry')}
          onAction={directory.retry}
        />
      )}
      <div className="cp-grid">
        {PLACES.map((key, i) => (
          <div key={key} className={`cp-place cp-place--${key}`}>
            <PlayerPicker
              label={t('compare.player', { n: i + 1 })}
              options={options}
              value={chosen[i] ?? ''}
              taken={chosen[1 - i] ?? ''}
              onChoose={(playerId) => {
                const next = new URLSearchParams(params);
                next.set(key, playerId);
                // Un choix, comme un filtre : Retour quitte la page au lieu de les défaire un par un.
                setParams(next, { replace: true, state });
              }}
            />
            <PlaceCard place={data?.places[i]} />
          </div>
        ))}
        <LoadArea
          className="cp-middle"
          status={loaded.status}
          error={t('compare.error')}
          onRetry={() => {
            loaded.retry();
            if (directory.status === 'error') directory.retry();
          }}
          loading={<EmptyBlock />}
        >
          {data?.result && names ? (
            <Block>
              <ComparisonLines comparison={data.result.comparison} names={names} />
            </Block>
          ) : (
            data && <Invitation places={data.places} />
          )}
        </LoadArea>
      </div>
      {data?.result && names && <SharedGamesBlocks shared={data.result.shared} names={names} />}
    </div>
  );
}

const idAt = (place: Place | undefined): string =>
  place?.status === 'chosen' ? place.player.profile.playerId : '';

/** Les deux pseudos ; null tant qu'il manque un joueur. */
function namesOf([a, b]: ComparisonPageData['places']): readonly [string, string] | null {
  return a.status === 'chosen' && b.status === 'chosen'
    ? [a.player.profile.nickname, b.player.profile.nickname]
    : null;
}

function PlayerPicker({
  label,
  options,
  value,
  taken,
  onChoose,
}: {
  readonly label: string;
  /** Identifiant et pseudo, par ordre alphabétique. */
  readonly options: readonly (readonly [string, string])[];
  readonly value: string;
  /** Le joueur de l'autre place : il ne se compare pas à lui-même. */
  readonly taken: string;
  readonly onChoose: (playerId: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          onChoose(event.target.value);
        }}
      >
        {value === '' && (
          <option value="" disabled>
            {t('compare.choose')}
          </option>
        )}
        {options.map(([playerId, nickname]) => (
          <option key={playerId} value={playerId} disabled={playerId === taken}>
            {nickname}
          </option>
        ))}
      </select>
    </>
  );
}

/** La carte d'une place, ou ce qui en tient lieu. Undefined : pas encore lue. */
function PlaceCard({ place }: { readonly place: Place | undefined }) {
  const { t } = useI18n();
  if (place?.status !== 'chosen') {
    return <p className="cp-no-card">{place?.status === 'notFound' && t('profile.notFound')}</p>;
  }
  const { playerId, nickname } = place.player.profile;
  const card = lastCard(place.player);
  if (card === null) {
    return (
      <ul className="ak-card-row">
        <PlayerTile
          playerId={playerId}
          nickname={nickname}
          detail={t('compare.unrated')}
          rating={null}
          tier={null}
        />
      </ul>
    );
  }
  return (
    <Link
      className="ak-card-link"
      to={`/player/${playerId}`}
      aria-label={t('lb.openProfile', { name: nickname })}
    >
      <PlayerCard {...card} scale={CARD_SCALE} />
    </Link>
  );
}

/** Ce qu'il reste à faire avant de pouvoir comparer. */
function Invitation({ places }: { readonly places: ComparisonPageData['places'] }) {
  const { t } = useI18n();
  const statuses = places.map(({ status }) => status);
  const [present] = places.flatMap((place) => (place.status === 'chosen' ? [place.player] : []));
  const message = () => {
    if (statuses.includes('samePlayer')) return t('compare.samePlayer');
    if (statuses.includes('notFound')) return t('compare.notFound');
    if (present === undefined) return t('compare.chooseTwo');
    return t('compare.chooseOther', { name: present.profile.nickname });
  };
  return (
    <Block>
      <p className="cp-invitation">{message()}</p>
    </Block>
  );
}
