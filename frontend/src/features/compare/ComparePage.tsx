import { compareNames } from '@arrakis/backend/domain';
import { useId } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { CardLink } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { besides, compare, lastCard, loadPlace, type Place } from './compare.ts';
import { ComparisonLines, ComparisonSummary, SharedGamesBlocks } from './Comparison.tsx';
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
  // Lus à part : changer un joueur laisse l'autre en place.
  const readings = [useLoaded(loadPlace, asked[0]), useLoaded(loadPlace, asked[1])] as const;
  const directory = useLoaded(loadPlayers, null);
  const [first, second] = readings.map((reading) =>
    reading.status === 'ready' ? reading.data : undefined,
  );
  const places = [first, second && besides(first, second)] as const;
  const [a, b] = places;
  const status = statusOf(readings.map((reading) => reading.status));
  const result = a && b ? compare(a, b) : null;
  const names = a && b ? namesOf(a, b) : null;
  usePageTitle(
    names ? t('compare.documentTitle', { a: names[0], b: names[1] }) : t('compare.title'),
  );

  /** Tant que la page charge, le choix est celui de l'adresse. */
  const chosen = places.map((place, i) => (place ? idAt(place) : (asked[i] ?? '')));
  const players = new Map(
    directory.status === 'ready' ? directory.data.map((p) => [p.playerId, p.nickname]) : [],
  );
  // Un joueur jamais noté n'est pas dans la liste, et un lien se lit avant elle.
  for (const id of chosen) if (id !== '' && !players.has(id)) players.set(id, '…');
  for (const place of places) {
    if (place?.status === 'chosen') {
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
          {result && names && <ComparisonSummary comparison={result.comparison} names={names} />}
        </p>
        {/* Une seule attente et une seule erreur à la fois : celles des joueurs d'abord. */}
        <LoadArea
          className="cp-directory"
          status={status === 'ready' ? directory.status : 'ready'}
          error={t('compare.playersError')}
          onRetry={directory.retry}
          loading={null}
          quiet
        />
      </header>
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
            <PlaceCard place={places[i]} />
          </div>
        ))}
        <LoadArea
          className="cp-middle"
          status={status}
          error={t('compare.error')}
          onRetry={() => {
            for (const reading of [...readings, directory]) {
              if (reading.status === 'error') reading.retry();
            }
          }}
          loading={<EmptyBlock />}
        >
          {result && names ? (
            <Block>
              <ComparisonLines comparison={result.comparison} names={names} />
            </Block>
          ) : (
            a && b && <Invitation places={[a, b]} />
          )}
        </LoadArea>
      </div>
      {result && names && <SharedGamesBlocks shared={result.shared} names={names} />}
    </div>
  );
}

/** Une panne se dit tout de suite ; sinon, on attend les deux. */
const statusOf = (statuses: readonly ('loading' | 'error' | 'ready')[]) =>
  statuses.find((status) => status === 'error') ??
  statuses.find((status) => status === 'loading') ??
  'ready';

const idAt = (place: Place): string =>
  place.status === 'chosen' ? place.player.profile.playerId : '';

/** Les deux pseudos ; null tant qu'il manque un joueur. */
function namesOf(a: Place, b: Place): readonly [string, string] | null {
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
  const last = lastCard(place.player);
  if (last === null) {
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
    <CardLink player={{ playerId, nickname, role: last.card.role }} {...last} scale={CARD_SCALE} />
  );
}

/** Ce qu'il reste à faire avant de pouvoir comparer. */
function Invitation({ places }: { readonly places: readonly [Place, Place] }) {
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
