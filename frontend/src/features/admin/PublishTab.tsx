import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { AdminEdition } from './admin.ts';
import {
  tierChangesOf,
  variationOf,
  withRating,
  type NamedPreview,
  type NamedPreviewRow,
  type PublicationResult,
} from './preview.ts';
import { useCommand, useStaleEdition } from './useCommand.ts';

/** Une publication qui vient d'être faite, et le nom de son édition. */
export interface JustPublished extends PublicationResult {
  readonly editionId: string;
  readonly editionName: string;
}

/**
 * L'onglet « 2. Ce qui va changer » (#112, maquette `admin-apercu`) : l'aperçu
 * de l'édition à publier, puis sa publication. La page garde `published` : elle
 * relit ses éditions après une publication, et celle-ci n'attend plus rien.
 */
export function PublishTab({
  edition,
  published,
  onPublished,
}: {
  readonly edition: AdminEdition | null;
  readonly published: JustPublished | null;
  readonly onPublished: (published: JustPublished) => void;
}) {
  const { t } = useI18n();
  // Le temps que la page relise ses éditions, celle qu'on vient de publier y est encore.
  const toPublish = edition?.editionId === published?.editionId ? null : edition;
  return (
    <>
      {published !== null && <Published published={published} />}
      {toPublish !== null && (
        <EditionPreview key={toPublish.editionId} edition={toPublish} onPublished={onPublished} />
      )}
      {toPublish === null && published === null && (
        <p className="admin-empty">{t('admin.publish.empty')}</p>
      )}
    </>
  );
}

/** La publication est faite : son récap, et ce qu'est devenue l'annonce (ADR 0046). */
function Published({ published }: { readonly published: JustPublished }) {
  const { t } = useI18n();
  const { editionName, publicationId, announcement } = published;
  const recap = `/recap/${publicationId}`;
  return (
    <Block>
      <div role="status" className="admin-published">
        <p>{t('admin.publish.done', { edition: editionName })}</p>
        <p>{t(`admin.publish.announcement.${announcement}`)}</p>
        {announcement === 'failed' && (
          <p className="admin-published-url">{window.location.origin + recap}</p>
        )}
      </div>
      <Link className="admin-back" to={recap}>
        {t('admin.publish.recap')}
      </Link>
    </Block>
  );
}

type PreviewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly preview: NamedPreview };

function EditionPreview({
  edition: { editionId, name },
  onPublished,
}: {
  readonly edition: AdminEdition;
  readonly onPublished: (published: JustPublished) => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [state, setState] = useState<PreviewState>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const { stale, changedElsewhere } = useStaleEdition(() => {
    setState({ status: 'loading' });
    setReading((n) => n + 1);
  });
  const { busy, failure, send } = useCommand(() => undefined, changedElsewhere);

  useEffect(() => {
    let current = true;
    admin.publicationPreview(editionId).then(
      (preview) => {
        if (current) setState({ status: 'ready', preview });
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, editionId, reading]);

  const publish = (version: number) => {
    send(
      () => admin.publishEdition(editionId, version),
      (result) => {
        onPublished({ ...result, editionId, editionName: name });
      },
    );
  };

  return (
    <>
      {stale && <p role="status">{t('admin.staleVersion')}</p>}
      {state.status === 'loading' && <p role="status">{t('common.loading')}</p>}
      {state.status === 'error' && <p role="alert">{t('admin.publish.error')}</p>}
      {state.status === 'ready' &&
        (state.preview.players.length === 0 ? (
          <p className="admin-empty">{t('admin.publish.nothingLeft')}</p>
        ) : (
          <div className="admin-preview">
            <Ratings preview={state.preview} />
            <div className="admin-preview-side">
              <TierChanges players={state.preview.players} />
              <Block>
                <SectionTitle>{t('admin.publish.title')}</SectionTitle>
                <p className="admin-lead">{t('admin.publish.help')}</p>
                <button
                  type="button"
                  className="auth-button"
                  disabled={busy}
                  onClick={() => {
                    publish(state.preview.version);
                  }}
                >
                  {t('admin.publish.send')}
                </button>
                {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
              </Block>
            </div>
          </div>
        ))}
    </>
  );
}

function Ratings({ preview }: { readonly preview: NamedPreview }) {
  const { t } = useI18n();
  const rows = withRating(preview.players);
  return (
    <Block>
      <SectionTitle>{t('admin.publish.ratings')}</SectionTitle>
      <p className="admin-preview-summary">{useSummary(preview)}</p>
      {rows.length === 0 ? (
        <p>{t('admin.publish.noRating')}</p>
      ) : (
        <PreviewList label={t('admin.publish.ratings')} rows={rows} />
      )}
    </Block>
  );
}

/** « 20 joueurs bougent. 6 joueurs changent de palier. Vainqueur : Freljord. MVP : Sable. » */
function useSummary({ players, winnerTeam, eventMvp }: NamedPreview): string {
  const { t, language } = useI18n();
  const plural = new Intl.PluralRules(language);
  const form = (n: number) => (plural.select(n) === 'one' ? 'one' : 'other');
  const moving = players.filter((row) => (variationOf(row) ?? 0) !== 0).length;
  const tierChanges = tierChangesOf(players).length;
  const newcomers = players.filter(
    (row) => row.ratingBefore === null && row.ratingAfter !== null,
  ).length;
  return [
    t(`admin.publish.moving.${form(moving)}`, { n: moving }),
    t(`recap.tierChanges.${form(tierChanges)}`, { n: tierChanges }),
    ...(newcomers > 0 ? [t(`recap.newcomers.${form(newcomers)}`, { n: newcomers })] : []),
    ...(winnerTeam !== null ? [t('admin.publish.winner', { team: winnerTeam })] : []),
    ...(eventMvp !== null ? [t('admin.publish.mvp', { name: eventMvp })] : []),
  ].join(' ');
}

function TierChanges({ players }: { readonly players: readonly NamedPreviewRow[] }) {
  const { t } = useI18n();
  const rows = withRating(tierChangesOf(players));
  return (
    <Block>
      <SectionTitle>{t('admin.publish.tiers')}</SectionTitle>
      {rows.length === 0 ? (
        <p>{t('admin.publish.noTier')}</p>
      ) : (
        <PreviewList label={t('admin.publish.tiers')} rows={rows} />
      )}
    </Block>
  );
}

function PreviewList({
  label,
  rows,
}: {
  readonly label: string;
  readonly rows: readonly NamedPreviewRow[];
}) {
  return (
    <ul className="admin-preview-list" aria-label={label}>
      {rows.map((row) => (
        <PreviewLine key={row.playerId} row={row} />
      ))}
    </ul>
  );
}

function PreviewLine({ row }: { readonly row: NamedPreviewRow }) {
  const { t } = useI18n();
  const { nickname, role, team, ratingBefore, ratingAfter, tierBefore, tierAfter } = row;
  const variation = variationOf(row);
  const tier = tierBefore ?? tierAfter;
  return (
    <li>
      {tier !== null && <PlayerAvatar nickname={nickname} tier={tier} />}
      <span className="admin-preview-player">
        <PlayerName nickname={nickname} />
        <span className="admin-preview-place">{`${role} · ${team}`}</span>
      </span>
      <span className="admin-preview-ratings">
        {ratingBefore !== null && (
          <>
            <span className="admin-preview-before">{ratingBefore}</span>
            <span>{' → '}</span>
          </>
        )}
        <span>{ratingAfter}</span>
      </span>
      {variation === null ? (
        <span className="admin-preview-variation">{t('admin.publish.newcomer')}</span>
      ) : (
        <span className={`admin-preview-variation ${directionOf(variation)}`}>
          {signed(variation)}
        </span>
      )}
      {variation !== null && tierAfter !== null && tierAfter !== tierBefore && (
        <TierLabel tier={tierAfter} />
      )}
    </li>
  );
}

const directionOf = (variation: number) =>
  variation > 0 ? 'up' : variation < 0 ? 'down' : 'still';

/** « +3 », « −1 » (le vrai signe moins), ou « – » quand rien ne bouge. */
const signed = (variation: number) =>
  variation > 0 ? `+${String(variation)}` : variation < 0 ? `−${String(-variation)}` : '–';
