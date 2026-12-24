import {
  availableBackgrounds,
  availableTitles,
  careerTier,
  CARD_BACKGROUNDS,
  CARD_TITLES,
  CUSTOMIZATION_TIERS,
  isRiotId,
  MAX_RIOT_ACCOUNTS,
  sameRiotId,
  tierAllows,
  unlockedTitles,
  type CardBackground,
  type CardTitle,
  type Career,
  type RiotAccount,
  type StoredLook,
} from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { CommandFailed } from '../../data/admin-source.ts';
import type { AuthSource } from '../../data/auth-source.ts';
import { useAuthSource, type Loaded } from '../../data/DataContext.tsx';
import { rememberReturnPath } from '../../data/discord-return.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useEscape } from '../../shared/escape.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import '../../shared/registration/registration.css';
import {
  backgroundKey,
  cleanRiotId,
  hiddenChoice,
  requirementText,
  sameAccounts,
  titleKey,
  withMain,
  withOneMain,
  type CustomizationChange,
  type MyCustomization,
} from './customization.ts';
import './customizer.css';

/** Ce que l'écran dit de chaque raison du serveur (ADR 0026). */
const FAILURES: Readonly<Record<string, TextKey>> = {
  unauthenticated: 'registration.expired',
  option_locked: 'customize.failure.locked',
  conflict: 'customize.failure.accounts',
  not_found: 'customize.failure.noCard',
  forbidden: 'registration.notMember',
};

const reasonOf = (error: unknown): string =>
  (error instanceof CommandFailed ? error.reason : undefined) ?? 'other';

/**
 * Personnaliser sa carte (cas d'usage J2, ADR 0055), sur sa propre page. Le
 * panneau ne propose que ce que la carte permet, et le serveur le vérifie encore.
 */
export function CardCustomizer({
  id,
  career,
  onPreview,
  onSaved,
  onClose,
}: {
  readonly id: string;
  readonly career: Career;
  /** Les choix en cours : la carte les montre avant qu'ils soient enregistrés. */
  readonly onPreview: (look: StoredLook) => void;
  readonly onSaved: (saved: MyCustomization) => void;
  readonly onClose: () => void;
}) {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { mine, retry } = useMyCustomization(auth);
  const sending = useRef(false);
  useEscape(true, () => {
    if (!sending.current) onClose();
  });

  return (
    <section id={id} className="cc" aria-label={t('customize.title')}>
      <Block>
        <SectionTitle>{t('customize.title')}</SectionTitle>
        <LoadArea status={mine.status} error={t('customize.error')} onRetry={retry} part>
          {mine.status === 'expired' && <SignInAgain message={t('registration.expired')} />}
          {mine.status === 'ready' && (
            <CustomizationForm
              stored={mine.data}
              career={career}
              onPreview={onPreview}
              onSave={(change) => {
                sending.current = true;
                return auth.customizeCard(change).finally(() => {
                  sending.current = false;
                });
              }}
              onSaved={onSaved}
              onClose={onClose}
            />
          )}
        </LoadArea>
      </Block>
    </section>
  );
}

type Mine = Loaded<MyCustomization> | { readonly status: 'expired' };

/** Ses choix enregistrés, comptes privés compris : lus à l'ouverture du panneau seulement. */
function useMyCustomization(auth: AuthSource) {
  const [mine, setMine] = useState<Mine>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    auth.myCustomization().then(
      (data) => {
        if (current) setMine({ status: 'ready', data });
      },
      (error: unknown) => {
        if (!current) return;
        setMine({ status: reasonOf(error) === 'unauthenticated' ? 'expired' : 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [auth, attempt]);
  return {
    mine,
    retry: () => {
      setMine({ status: 'loading' });
      setAttempt((n) => n + 1);
    },
  };
}

function SignInAgain({ message }: { readonly message: string }) {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { pathname, search } = useLocation();
  const [failed, setFailed] = useState(false);
  return (
    <div className="cc-group">
      <p className="reg-note reg-failure" role="alert">
        {failed ? t('registration.failure.signIn') : message}
      </p>
      <button
        type="button"
        className="reg-button"
        onClick={() => {
          rememberReturnPath(`${pathname}${search}`);
          auth.signIn().catch(() => {
            setFailed(true);
          });
        }}
      >
        {t('registration.signInAgain')}
      </button>
    </div>
  );
}

function CustomizationForm({
  stored,
  career,
  onPreview,
  onSave,
  onSaved,
  onClose,
}: {
  readonly stored: MyCustomization;
  readonly career: Career;
  readonly onPreview: (look: StoredLook) => void;
  readonly onSave: (change: CustomizationChange) => Promise<void>;
  readonly onSaved: (saved: MyCustomization) => void;
  readonly onClose: () => void;
}) {
  const { t } = useI18n();
  const known = withOneMain(stored.riotAccounts);
  /** Seulement ce qu'il a touché : un choix gardé mais non affiché n'est pas renvoyé. */
  const [look, setLook] = useState<Pick<CustomizationChange, 'title' | 'background'>>({});
  const [accounts, setAccounts] = useState(known);
  const [typed, setTyped] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const change = (changed: typeof look) => {
    const next = { ...look, ...changed };
    setLook(next);
    onPreview({ ...stored.look, ...next });
  };

  const refuse = (message: string) => {
    setAccountError(message);
    field.current?.focus();
    return null;
  };

  /** La liste avec le compte écrit dans le champ ; null s'il n'est pas valable. */
  const withTyped = (): readonly RiotAccount[] | null => {
    const riotId = cleanRiotId(typed);
    if (riotId === '') return accounts;
    if (!isRiotId(riotId)) return refuse(t('customize.accounts.malformed'));
    if (accounts.some((account) => sameRiotId(account.riotId, riotId))) {
      return refuse(t('customize.accounts.duplicate'));
    }
    if (accounts.length >= MAX_RIOT_ACCOUNTS) {
      return refuse(t('customize.accounts.tooMany', { n: MAX_RIOT_ACCOUNTS }));
    }
    const next = [...accounts, { riotId, main: accounts.length === 0 }];
    setAccounts(next);
    setTyped('');
    setAccountError(null);
    return next;
  };

  const save = async () => {
    if (pending) return;
    // Un compte écrit sans cliquer « Ajouter » compte aussi : il ne se perd pas en silence.
    const riotAccounts = withTyped();
    if (riotAccounts === null) return;
    const accountsChanged = !sameAccounts(riotAccounts, known);
    const malformed = accountsChanged && riotAccounts.find(({ riotId }) => !isRiotId(riotId));
    if (malformed) {
      refuse(t('customize.accounts.malformedKept', { name: malformed.riotId }));
      return;
    }
    const saved = { look: { ...stored.look, ...look }, riotAccounts };
    if (Object.keys(look).length > 0 || accountsChanged) {
      setPending(true);
      setFailure(null);
      try {
        await onSave({ ...look, ...(accountsChanged && { riotAccounts }) });
      } catch (error) {
        setPending(false);
        setFailure(reasonOf(error));
        return;
      }
    }
    onSaved(saved);
  };

  return (
    <form
      className="cc-form"
      noValidate
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {/* Pendant l'envoi, rien ne change : l'écran montre ce qui part. */}
      <fieldset className="cc-fields" disabled={pending}>
        <TitleChoice
          stored={stored.look}
          chosen={look.title}
          career={career}
          onChoose={(title) => {
            change({ title });
          }}
        />
        <BackgroundChoice
          stored={stored.look}
          chosen={look.background}
          career={career}
          onChoose={(background) => {
            change({ background });
          }}
        />
        <Accounts
          accounts={accounts}
          typed={typed}
          error={accountError}
          field={field}
          onType={(value) => {
            setTyped(value);
            setAccountError(null);
          }}
          onAdd={() => {
            // Vide, le bouton dit quoi écrire au lieu de ne rien faire.
            if (cleanRiotId(typed) === '') refuse(t('customize.accounts.malformed'));
            else if (withTyped() !== null) field.current?.focus();
          }}
          onMain={(riotId) => {
            setAccounts(withMain(accounts, riotId));
          }}
          onRemove={(riotId) => {
            setAccounts(accounts.filter((account) => account.riotId !== riotId));
            setAccountError(null);
            field.current?.focus();
          }}
        />
      </fieldset>
      {failure === 'unauthenticated' ? (
        <SignInAgain message={t('registration.expired')} />
      ) : (
        failure !== null && (
          <p className="reg-note reg-failure" role="alert">
            {t(FAILURES[failure] ?? 'customize.failure.other')}
          </p>
        )
      )}
      <div className="reg-actions">
        <button type="submit" className="reg-button">
          {t(pending ? 'customize.saving' : 'customize.save')}
        </button>
        <button type="button" className="reg-button reg-button-quiet" onClick={onClose}>
          {t('registration.cancel')}
        </button>
      </div>
    </form>
  );
}

function TitleChoice({
  stored,
  chosen,
  career,
  onChoose,
}: {
  readonly stored: StoredLook;
  /** Le choix en cours ; absent tant qu'il n'y a pas touché. */
  readonly chosen: CardTitle | null | undefined;
  readonly career: Career;
  readonly onChoose: (title: CardTitle | null) => void;
}) {
  const { t, language } = useI18n();
  const plural = usePluralForm();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const unlocked = unlockedTitles(career);
  const locked = CARD_TITLES.filter(({ id }) => !unlocked.includes(id));
  const kept = CARD_TITLES.find(({ id }) => id === stored.title);

  return (
    <Choice
      legend={t('customize.titles')}
      none={t('customize.titles.none')}
      options={availableTitles(career).map((title) => ({ id: title, label: t(titleKey(title)) }))}
      stored={stored.title}
      chosen={chosen}
      onChoose={onChoose}
    >
      {!tierAllows(careerTier(career), 'title') ? (
        <>
          <p className="reg-note">
            {t('customize.titles.tier', { tier: t(`tier.${CUSTOMIZATION_TIERS.title}`) })}
          </p>
          {unlocked.length > 0 && (
            <p className="reg-note">
              {t('customize.titles.unlocked', {
                titles: unlocked.map((title) => t(titleKey(title))).join(', '),
              })}
            </p>
          )}
        </>
      ) : (
        unlocked.length === 0 && <p className="reg-note">{t('customize.titles.empty')}</p>
      )}
      {chosen === undefined && hiddenChoice(stored, career, 'title') && (
        <p className="reg-note">
          {kept
            ? t('customize.titles.kept', { title: t(titleKey(kept.id)) })
            : t('customize.titles.keptUnknown')}
        </p>
      )}
      {locked.length > 0 && (
        <details className="cc-locked">
          <summary>{t('customize.titles.locked', { n: locked.length })}</summary>
          <ul>
            {locked.map(({ id, requirements }) => (
              <li key={id}>
                <strong>{t(titleKey(id))}</strong>
                <span>
                  {requirements.map((r) => requirementText(r, t, locale, plural)).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          <p className="reg-note">{t('customize.titles.counted')}</p>
        </details>
      )}
    </Choice>
  );
}

function BackgroundChoice({
  stored,
  chosen,
  career,
  onChoose,
}: {
  readonly stored: StoredLook;
  readonly chosen: CardBackground | null | undefined;
  readonly career: Career;
  readonly onChoose: (background: CardBackground | null) => void;
}) {
  const { t } = useI18n();
  const kept = CARD_BACKGROUNDS.find((background) => background === stored.background);
  return (
    <Choice
      legend={t('customize.backgrounds')}
      none={t('customize.backgrounds.none')}
      options={availableBackgrounds(career).map((background) => ({
        id: background,
        label: t(backgroundKey(background)),
      }))}
      stored={stored.background}
      chosen={chosen}
      onChoose={onChoose}
    >
      {!tierAllows(careerTier(career), 'background') && (
        <p className="reg-note">
          {t('customize.backgrounds.tier', { tier: t(`tier.${CUSTOMIZATION_TIERS.background}`) })}
        </p>
      )}
      {chosen === undefined && kept && hiddenChoice(stored, career, 'background') && (
        <p className="reg-note">
          {t('customize.backgrounds.kept', { background: t(backgroundKey(kept)) })}
        </p>
      )}
    </Choice>
  );
}

/**
 * Un choix parmi ce que la carte permet, ou aucun. Un choix gardé mais non affiché ne
 * coche rien ; il peut quand même être retiré.
 */
function Choice<T extends string>({
  legend,
  none,
  options,
  stored,
  chosen,
  onChoose,
  children,
}: {
  readonly legend: string;
  readonly none: string;
  readonly options: readonly { readonly id: T; readonly label: string }[];
  readonly stored: string | null;
  readonly chosen: T | null | undefined;
  readonly onChoose: (choice: T | null) => void;
  readonly children?: ReactNode;
}) {
  const name = useId();
  const current = chosen === undefined ? stored : chosen;
  const radio = (id: T | null, label: string) => (
    <label key={id ?? ''} className="reg-role">
      <input
        type="radio"
        name={name}
        checked={current === id}
        onChange={() => {
          onChoose(id);
        }}
      />
      {label}
    </label>
  );
  return (
    <fieldset className="cc-group">
      <legend>{legend}</legend>
      {(options.length > 0 || stored !== null) && (
        <div className="reg-roles">
          {radio(null, none)}
          {options.map(({ id, label }) => radio(id, label))}
        </div>
      )}
      {children}
    </fieldset>
  );
}

function Accounts({
  accounts,
  typed,
  error,
  field,
  onType,
  onAdd,
  onMain,
  onRemove,
}: {
  readonly accounts: readonly RiotAccount[];
  readonly typed: string;
  readonly error: string | null;
  readonly field: React.RefObject<HTMLInputElement | null>;
  readonly onType: (value: string) => void;
  readonly onAdd: () => void;
  readonly onMain: (riotId: string | null) => void;
  readonly onRemove: (riotId: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return (
    <fieldset className="cc-group">
      <legend>{t('customize.accounts')}</legend>
      <p className="reg-note">{t('customize.accounts.privacy')}</p>
      {accounts.length > 0 && (
        <ul className="cc-accounts">
          {accounts.map(({ riotId, main }) => (
            <li key={riotId}>
              <span className="cc-account-name">{riotId}</span>
              <label className="reg-role">
                <input
                  type="radio"
                  name={`${id}-main`}
                  checked={main}
                  aria-label={t('customize.accounts.mainOf', { name: riotId })}
                  onChange={() => {
                    onMain(riotId);
                  }}
                />
                {t('customize.accounts.main')}
              </label>
              <button
                type="button"
                className="reg-button reg-button-quiet"
                aria-label={t('customize.accounts.removeOf', { name: riotId })}
                onClick={() => {
                  onRemove(riotId);
                }}
              >
                {t('customize.accounts.remove')}
              </button>
            </li>
          ))}
          <li>
            <label className="reg-role">
              <input
                type="radio"
                name={`${id}-main`}
                checked={!accounts.some(({ main }) => main)}
                onChange={() => {
                  onMain(null);
                }}
              />
              {t('customize.accounts.noMain')}
            </label>
          </li>
        </ul>
      )}
      <label className="cc-label" htmlFor={`${id}-field`}>
        {t('customize.accounts.add')}
      </label>
      <div className="cc-add">
        <input
          ref={field}
          id={`${id}-field`}
          type="text"
          value={typed}
          placeholder="Nom#TAG"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error !== null}
          aria-describedby={error === null ? undefined : `${id}-error`}
          onChange={(event) => {
            onType(event.target.value);
          }}
          onKeyDown={(event) => {
            // Entrée ajoute le compte ; elle n'enregistre pas tout le panneau.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            onAdd();
          }}
        />
        <button type="button" className="reg-button reg-button-quiet" onClick={onAdd}>
          {t('customize.accounts.addButton')}
        </button>
      </div>
      {error !== null && (
        <p id={`${id}-error`} className="reg-note reg-failure" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
