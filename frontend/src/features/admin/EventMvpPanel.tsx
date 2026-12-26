import { useState } from 'react';
import { isLeague, type EditionType } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { ListedPlayer } from './edition-form.ts';
import { useCommand } from './useCommand.ts';

/** Un MVP choisi (null : aucun), et la version de l'édition que l'admin avait sous les yeux. */
interface MvpChoice {
  readonly version: number;
  readonly playerId: string | null;
}

/**
 * Changer ou retirer le MVP de soirée sans rien publier (cas d'usage A8,
 * ADR 0050) : un seul clic, sans confirmation, puisque le choix se refait.
 */
export function EventMvpPanel({
  editionId,
  version,
  type,
  eventMvpPlayerId,
  candidates,
  closedSeason,
  onChanged,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly type: EditionType;
  /** Le MVP actuel, ou null. */
  readonly eventMvpPlayerId: string | null;
  /** Les joueurs à proposer, par pseudo : `eventMvpCandidates`. */
  readonly candidates: readonly ListedPlayer[];
  /** La saison de l'édition est clôturée : son classement de soirée va bouger. */
  readonly closedSeason: boolean;
  readonly onChanged: () => void;
  readonly onStale: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  /**
   * Le choix en cours. Il ne vaut que pour sa version : l'édition relue, la liste
   * montre de nouveau le MVP du serveur.
   */
  const [choice, setChoice] = useState<MvpChoice | null>(null);
  /** Le dernier choix enregistré. */
  const [saved, setSaved] = useState<MvpChoice | null>(null);
  const { busy, failure, send, clearFailure } = useCommand(onChanged, onStale);

  const selected = choice?.version === version ? choice.playerId : eventMvpPlayerId;

  // Déjà enregistré à cette version : on attend la relecture.
  const upToDate = saved?.version === version || selected === eventMvpPlayerId;

  const save = () => {
    if (upToDate) return;
    setSaved(null);
    send(
      () => admin.changeEventMvp(editionId, version, selected),
      () => {
        setSaved({ version, playerId: selected });
      },
    );
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        <h2 className="admin-import-title" id="admin-event-mvp">
          {t('admin.publish.mvpChoice')}
        </h2>
        <p>{t('admin.mvp.help')}</p>
        {closedSeason && (
          <p>{t(isLeague(type) ? 'admin.mvp.closedSeason.league' : 'admin.mvp.closedSeason')}</p>
        )}
        <div className="admin-form">
          <select
            aria-labelledby="admin-event-mvp"
            value={selected ?? ''}
            onChange={(e) => {
              clearFailure();
              setChoice({ version, playerId: e.target.value === '' ? null : e.target.value });
            }}
          >
            <option value="">{t('admin.publish.noMvp')}</option>
            {candidates.map(({ id, nickname }) => (
              <option key={id} value={id}>
                {nickname}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="auth-button"
            aria-disabled={busy || upToDate}
            onClick={save}
          >
            {t('admin.mvp.save')}
          </button>
        </div>
        {/* Il disparaît dès que la liste montre autre chose : un nouveau choix, un titre perdu. */}
        {saved !== null && saved.playerId === selected && (
          <p role="status">{t(selected === null ? 'admin.mvp.removed' : 'admin.mvp.saved')}</p>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </div>
  );
}
