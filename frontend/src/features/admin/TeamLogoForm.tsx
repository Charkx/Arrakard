import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { useTeamLogos } from '../../shared/identity/team-logos.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { CENTERED, drawLogo, encodeLogo, LOGO_SIZE, type LogoFrame } from './logo-canvas.ts';
import type { AdminTeam } from './teams.ts';
import { useCommand } from './useCommand.ts';

const SLIDERS = [
  { of: 'size', label: 'admin.teams.logoSize', min: 30, max: 300 },
  { of: 'x', label: 'admin.teams.logoX', min: -50, max: 50 },
  { of: 'y', label: 'admin.teams.logoY', min: -50, max: 50 },
] as const;

/** Le logo d'une équipe : le choisir, le cadrer dans l'écu, l'envoyer ou le retirer (ADR 0079). */
export function TeamLogoForm({ team }: { readonly team: AdminTeam }) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { status, urls, reload, forget } = useTeamLogos();
  const canvas = useRef<HTMLCanvasElement>(null);
  /** L'image choisie, pas encore envoyée. */
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [frame, setFrame] = useState<LogoFrame>(CENTERED);
  const [unreadable, setUnreadable] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { ref: removeButton, giveBack } = useFocusReturn();
  const { busy, failure, send, clearFailure } = useCommand(() => void reload());
  const hasLogo = urls.has(team.id);
  // Enregistrer, annuler et retirer font disparaître leur bouton : le clavier reprend au fichier.
  const picker = useLostFocus<HTMLLabelElement>(
    status === 'loading' ? undefined : `${String(image === null)} ${String(hasLogo)}`,
  );

  useEffect(() => {
    if (canvas.current && image) drawLogo(canvas.current, image, frame);
  }, [image, frame]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    clearFailure();
    setFrame(CENTERED);
    try {
      setImage(await createImageBitmap(file));
      setUnreadable(false);
    } catch {
      setImage(null);
      setUnreadable(true);
    }
    // Sans cela, choisir de nouveau le même fichier après « Annuler » ne ferait rien.
    input.value = '';
  };

  // La base en ligne ne connaît pas encore les logos : rien à proposer.
  if (status === 'unavailable' || status === 'loading') return null;
  return (
    <>
      <form
        className="admin-form admin-logo"
        onSubmit={(event) => {
          event.preventDefault();
          const drawn = canvas.current;
          if (!drawn) return;
          send(
            () => admin.changeTeamLogo(team.id, encodeLogo(drawn)),
            () => {
              setImage(null);
            },
          );
        }}
      >
        <span aria-hidden="true">
          {image ? (
            <span
              className="ak-crest"
              style={
                team.color === null ? undefined : ({ '--crest-team': team.color } as CSSProperties)
              }
            >
              <canvas ref={canvas} {...LOGO_SIZE} />
            </span>
          ) : (
            <TeamCrest teamTag={team.tag} color={team.color ?? undefined} teamId={team.id} />
          )}
        </span>
        <label ref={picker}>
          {t('admin.teams.logo')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => void choose(event)}
          />
        </label>
        {image && (
          <>
            {SLIDERS.map(({ of, label, min, max }) => (
              <label key={of}>
                {t(label)}
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={frame[of]}
                  onChange={(event) => {
                    clearFailure();
                    setFrame({ ...frame, [of]: event.target.valueAsNumber });
                  }}
                />
              </label>
            ))}
            <Button type="submit" aria-disabled={busy}>
              {t('admin.teams.logoSave')}
            </Button>
            <Button
              variant="quiet"
              aria-disabled={busy}
              onClick={() => {
                if (busy) return;
                clearFailure();
                setImage(null);
              }}
            >
              {t('admin.cancel')}
            </Button>
          </>
        )}
        {!image && hasLogo && !confirming && (
          <Button
            ref={removeButton}
            variant="quiet"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {t('admin.teams.logoRemove')}
          </Button>
        )}
      </form>
      {confirming && (
        <Confirmation
          confirmLabel={t('admin.teams.logoRemoveYes')}
          busy={busy}
          onConfirm={() => {
            send(
              () => admin.changeTeamLogo(team.id, null),
              () => {
                setConfirming(false);
                forget(team.id);
              },
            );
          }}
          onCancel={() => {
            giveBack();
            clearFailure();
            setConfirming(false);
          }}
        >
          <p>{t('admin.teams.logoRemoveConfirm', { team: team.tag })}</p>
        </Confirmation>
      )}
      {unreadable && <p role="alert">{t('admin.teams.logoUnreadable')}</p>}
      {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
    </>
  );
}
