import { useState, type SyntheticEvent } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { ActiveSeason } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { todayInParis } from '../../shared/today.ts';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { useCommand } from './useCommand.ts';

/**
 * La saison active (ADR 0014) : la clôturer, après confirmation, ou ouvrir la
 * suivante. Le serveur décide ; la page dit ce qu'il a refusé.
 */
export function SeasonPanel({
  activeSeason,
  onChanged,
}: {
  readonly activeSeason: ActiveSeason | null;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState('');
  const [year, setYear] = useState(Number(todayInParis().slice(0, 4)));
  const { busy, failure, send } = useCommand(onChanged);
  // Le bouton cliqué disparaît avec l'ancien état du panneau.
  const heading = useLostFocus<HTMLHeadingElement>(
    `${activeSeason?.id ?? ''} ${String(confirming)}`,
  );
  const { ref: closeButton, giveBack } = useFocusReturn();
  const reset = () => {
    setConfirming(false);
    setName('');
  };

  const open = (event: SyntheticEvent) => {
    event.preventDefault();
    send(() => admin.openSeason(name, year), reset);
  };

  return (
    <section className="admin-panel" aria-label={t('admin.active.title')}>
      <h2 ref={heading} className="admin-season-title">
        {t('admin.active.title')}
      </h2>
      <div className="admin-panel-body">
        {activeSeason === null ? (
          <>
            <p>{t('admin.active.none')}</p>
            <form className="admin-form" onSubmit={open}>
              <label>
                {t('admin.active.name')}
                <input
                  value={name}
                  required
                  maxLength={80}
                  onChange={(e) => {
                    setName(e.target.value);
                  }}
                />
              </label>
              <label>
                {t('admin.active.year')}
                <input
                  type="number"
                  value={year}
                  min={2000}
                  max={2100}
                  required
                  onChange={(e) => {
                    setYear(Number(e.target.value));
                  }}
                />
              </label>
              <button type="submit" className="auth-button" aria-disabled={busy}>
                {t('admin.active.open')}
              </button>
            </form>
          </>
        ) : confirming ? (
          <Confirmation
            confirmLabel={t('admin.active.confirmYes')}
            busy={busy}
            onConfirm={() => {
              send(() => admin.closeSeason(activeSeason.id), reset);
            }}
            onCancel={() => {
              giveBack();
              setConfirming(false);
            }}
          >
            <p>{t('admin.active.confirm', { season: activeSeason.name })}</p>
          </Confirmation>
        ) : (
          <>
            <p>{t('admin.active.current', { season: activeSeason.name })}</p>
            <button
              ref={closeButton}
              type="button"
              className="auth-button auth-button-secondary"
              onClick={() => {
                setConfirming(true);
              }}
            >
              {t('admin.active.close')}
            </button>
          </>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}
