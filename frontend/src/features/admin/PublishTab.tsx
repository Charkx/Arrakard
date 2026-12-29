import { useEffect, useState } from 'react';
import { isNewcomer, ratingChange } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n, usePluralForm, type Translate } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { recapPath, recapUrl } from '../../shared/recap/recap.ts';
import { closedSeasonOf, type AdminEdition } from './admin.ts';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { useEditionLabel } from './edition-label.ts';
import {
  byRatingChange,
  tierChangesOf,
  type EditionPlayer,
  type NamedPreview,
  type NamedPreviewRow,
  type PublicationResult,
} from './preview.ts';
import { useCommand } from './useCommand.ts';

/** Une publication qui vient d'être faite, et le nom de son édition, daté si plusieurs attendaient. */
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
  several,
  published,
  onSending,
  onPublished,
  onReload,
}: {
  readonly edition: AdminEdition | null;
  /** D'autres éditions attendent aussi : l'onglet nomme celle qu'il publie. */
  readonly several: boolean;
  readonly published: JustPublished | null;
  /** Une publication part (`true`), ou le serveur a répondu (`false`). */
  readonly onSending: (sending: boolean) => void;
  readonly onPublished: (published: JustPublished) => void;
  /** L'édition a changé, ici ou ailleurs : la page relit ses éditions. */
  readonly onReload: () => void;
}) {
  const { t } = useI18n();
  const labelOf = useEditionLabel();
  // Ici et non dans l'aperçu, qui disparaît si l'autre admin a tout publié.
  // L'édition et pas un oui ou non (`useStaleEdition`) : la page peut passer à une autre.
  const [stale, setStale] = useState<AdminEdition | null>(null);
  // L'aperçu disparaît avec le bouton cliqué : le focus va à ce qui dit pourquoi.
  const news = useLostFocus<HTMLDivElement>(published);
  const staleText = useLostFocus<HTMLParagraphElement>(stale);
  return (
    <>
      {published !== null && (
        <div ref={news}>
          <Published published={published} />
        </div>
      )}
      {stale !== null && (
        <p ref={staleText} role="status">
          {edition === null || edition.editionId === stale.editionId
            ? t('admin.staleVersion')
            : t('admin.publish.staleGone', { edition: labelOf(stale) })}
        </p>
      )}
      {edition !== null && (
        <EditionPreview
          key={edition.editionId}
          edition={edition}
          // Sous « … sont publiés », la dernière qui reste se nomme aussi.
          named={several || published !== null}
          onSending={onSending}
          onPublished={(done) => {
            setStale(null);
            onPublished(done);
            onReload();
          }}
          onStale={() => {
            setStale(edition);
            onReload();
          }}
          onReload={onReload}
        />
      )}
      {edition === null && published === null && (
        <p className="admin-empty">{t('admin.publish.empty')}</p>
      )}
    </>
  );
}

/** La publication est faite : son récap, et ce qu'est devenue l'annonce (ADR 0046). */
export function Published({ published }: { readonly published: JustPublished }) {
  const { t } = useI18n();
  const { editionName, publicationId, announcement } = published;
  return (
    <Block>
      <div role="status" className="admin-published">
        <p>{t('admin.publish.done', { edition: editionName })}</p>
        <p>{t(`admin.publish.announcement.${announcement}`)}</p>
        {announcement === 'failed' && (
          <p className="admin-published-url">{recapUrl(publicationId)}</p>
        )}
      </div>
      <Link className="admin-back" to={recapPath(publicationId)}>
        {t('admin.publish.recap')}
      </Link>
    </Block>
  );
}

type PreviewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly preview: NamedPreview; readonly matchCount: number };

function EditionPreview({
  edition,
  named,
  onSending,
  onPublished,
  onStale,
  onReload,
}: {
  readonly edition: AdminEdition;
  readonly named: boolean;
  readonly onSending: (sending: boolean) => void;
  readonly onPublished: (published: JustPublished) => void;
  readonly onStale: () => void;
  readonly onReload: () => void;
}) {
  const { t } = useI18n();
  const labelOf = useEditionLabel();
  const admin = useAdminSource();
  const { editionId } = edition;
  /** Le nom seul suffit quand une seule édition attend ; sinon, la date les distingue. */
  const label = named ? labelOf(edition) : edition.name;
  const closedSeason = closedSeasonOf(edition);
  const closedText = useLostFocus<HTMLParagraphElement>(closedSeason === null);
  const [state, setState] = useState<PreviewState>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const [mvpId, setMvpId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { ref: publishButton, giveBack } = useFocusReturn();
  const readAgain = () => {
    setState({ status: 'loading' });
    setReading((n) => n + 1);
  };
  const { busy, failure, send, clearFailure } = useCommand(
    () => undefined,
    () => {
      // Le résumé confirmé n'est plus vrai : l'admin relit l'aperçu, puis confirme de nouveau.
      setConfirming(false);
      readAgain();
      onStale();
    },
  );

  useEffect(() => {
    let current = true;
    // Les matchs se comptent après l'aperçu, pas en même temps : si un autre admin en ajoute
    // un entre les deux, la version de l'aperçu est périmée et le serveur refuse de publier.
    const read = async () => {
      const preview = await admin.publicationPreview(editionId);
      const matches = await admin.draftMatches(editionId);
      return { preview, matchCount: matches.length };
    };
    read().then(
      (ready) => {
        if (current) setState({ status: 'ready', ...ready });
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, editionId, reading]);

  const publish = (version: number, mvp: EditionPlayer | undefined) => {
    send(
      () => {
        onSending(true);
        return admin
          .publishEdition(editionId, version, mvp?.playerId ?? null)
          .catch((error: unknown) => {
            // Clôturée depuis la lecture de la page : relue, elle dira pourquoi (ADR 0032).
            if (error instanceof CommandFailed && error.reason === 'season_closed') onReload();
            throw error;
          })
          .finally(() => {
            onSending(false);
          });
      },
      (result) => {
        onPublished({ ...result, editionId, editionName: label });
      },
    );
  };

  const preview = state.status === 'ready' ? state.preview : null;
  const matchCount = state.status === 'ready' ? state.matchCount : 0;
  // Relue après la modification d'un autre admin, l'édition peut ne plus avoir le joueur choisi.
  const mvp = preview?.editionPlayers.find((p) => p.playerId === mvpId);

  return (
    <LoadArea status={state.status} error={t('admin.publish.error')} onRetry={readAgain}>
      {preview?.players.length === 0 && (
        <p className="admin-empty">{t('admin.publish.nothingLeft')}</p>
      )}
      {preview !== null && preview.players.length > 0 && (
        <div className="admin-preview">
          <Ratings preview={preview} mvpNickname={mvp?.nickname ?? null} />
          <div className="admin-preview-side">
            <TierChanges players={preview.players} />
            <Block>
              <SectionTitle>
                {named ? t('admin.publish.titleOf', { edition: label }) : t('admin.publish.title')}
              </SectionTitle>
              {closedSeason !== null ? (
                <p ref={closedText} className="admin-lead">
                  {t('admin.publish.seasonClosed', { season: closedSeason.name })}
                </p>
              ) : confirming ? (
                <Confirmation
                  confirmLabel={t('admin.publish.confirmYes')}
                  busy={busy}
                  onConfirm={() => {
                    publish(preview.version, mvp);
                  }}
                  onCancel={() => {
                    clearFailure();
                    giveBack();
                    setConfirming(false);
                  }}
                >
                  <p>{t('admin.publish.confirm', { edition: label })}</p>
                  <PublicationSummary
                    preview={preview}
                    matchCount={matchCount}
                    mvpNickname={mvp?.nickname ?? null}
                  />
                  <p>{t('admin.publish.confirm.announcement')}</p>
                </Confirmation>
              ) : (
                <>
                  <p className="admin-lead">{t('admin.publish.help')}</p>
                  <div className="admin-form">
                    <label>
                      {t('admin.publish.mvpChoice')}
                      <select
                        value={mvp?.playerId ?? ''}
                        onChange={(e) => {
                          setMvpId(e.target.value);
                        }}
                      >
                        <option value="">{noNewMvp(t, preview)}</option>
                        {preview.editionPlayers.map(({ playerId, nickname }) => (
                          <option key={playerId} value={playerId}>
                            {nickname}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button
                    ref={publishButton}
                    type="button"
                    className="auth-button"
                    onClick={() => {
                      setConfirming(true);
                    }}
                  >
                    {t('admin.publish.send')}
                  </button>
                </>
              )}
              {closedSeason === null && failure !== null && (
                <p role="alert">{t('admin.failed', { message: failure })}</p>
              )}
            </Block>
          </div>
        </div>
      )}
    </LoadArea>
  );
}

/** Ce que dit le choix « aucun MVP » : l'édition n'en a pas, ou elle garde le sien (ADR 0048). */
const noNewMvp = (t: Translate, { eventMvpNickname }: NamedPreview) =>
  eventMvpNickname === null
    ? t('admin.publish.noMvp')
    : t('admin.publish.keepMvp', { name: eventMvpNickname });

const movingCount = (players: readonly NamedPreviewRow[]) =>
  players.filter((row) => (ratingChange(row) ?? 0) !== 0).length;

/** « 3 matchs. 20 joueurs bougent. MVP : Sable. » : ce qu'il faut relire avant de confirmer. */
function PublicationSummary({
  preview,
  matchCount,
  mvpNickname,
}: {
  readonly preview: NamedPreview;
  readonly matchCount: number;
  readonly mvpNickname: string | null;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const moving = movingCount(preview.players);
  return (
    <p>
      {[
        t(`admin.publish.confirm.matches.${form(matchCount)}`, { n: matchCount }),
        t(`admin.publish.moving.${form(moving)}`, { n: moving }),
        mvpNickname === null
          ? `${noNewMvp(t, preview)}.`
          : t('admin.publish.mvp', { name: mvpNickname }),
      ].join(' ')}
    </p>
  );
}

function Ratings({
  preview,
  mvpNickname,
}: {
  readonly preview: NamedPreview;
  /** Le MVP que cette publication va désigner, ou null : son récap ne montre que lui (ADR 0048). */
  readonly mvpNickname: string | null;
}) {
  const { t } = useI18n();
  const rows = byRatingChange(preview.players);
  return (
    <Block>
      <SectionTitle>{t('admin.publish.ratings')}</SectionTitle>
      <p className="admin-preview-summary">{useSummary(preview, mvpNickname)}</p>
      {rows.length === 0 ? (
        <p>{t('admin.publish.noRating')}</p>
      ) : (
        <PreviewList label={t('admin.publish.ratings')} rows={rows} />
      )}
    </Block>
  );
}

/** « 20 joueurs bougent. 6 joueurs changent de palier. Vainqueur : Freljord. MVP : Sable. » */
function useSummary({ players, winnerTeam }: NamedPreview, mvpNickname: string | null): string {
  const { t } = useI18n();
  const form = usePluralForm();
  const moving = movingCount(players);
  const tierChanges = tierChangesOf(players).length;
  const newcomers = players.filter(isNewcomer).length;
  return [
    t(`admin.publish.moving.${form(moving)}`, { n: moving }),
    t(`recap.tierChanges.${form(tierChanges)}`, { n: tierChanges }),
    ...(newcomers > 0 ? [t(`recap.newcomers.${form(newcomers)}`, { n: newcomers })] : []),
    ...(winnerTeam !== null ? [t('admin.publish.winner', { team: winnerTeam })] : []),
    ...(mvpNickname !== null ? [t('admin.publish.mvp', { name: mvpNickname })] : []),
  ].join(' ');
}

function TierChanges({ players }: { readonly players: readonly NamedPreviewRow[] }) {
  const { t } = useI18n();
  const rows = tierChangesOf(players);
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
  const {
    playerId,
    nickname,
    dominantRole,
    team,
    ratingBefore,
    ratingAfter,
    tierBefore,
    tierAfter,
  } = row;
  const variation = ratingChange(row);
  const tier = tierBefore ?? tierAfter;
  return (
    <li>
      {tier !== null && (
        <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={dominantRole} />
      )}
      <span className="admin-preview-player">
        <PlayerName nickname={nickname} />
        <span className="admin-preview-place">{`${dominantRole} · ${team}`}</span>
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
