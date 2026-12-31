import {
  availableBackgrounds,
  availableTitles,
  badgeRarity,
  careerTier,
  CARD_BACKGROUNDS,
  CARD_TITLES,
  CUSTOMIZATION_TIERS,
  collectBadges,
  isRiotId,
  MAX_CARD_BADGES,
  MAX_RIOT_ACCOUNTS,
  sameRiotId,
  shownBadges,
  tierAllows,
  unlockedTitles,
  type BadgeKind,
  type CardBackground,
  type CardTitle,
  type Career,
  type RiotAccount,
  type StoredLook,
} from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { AuthSource } from '../../data/auth-source.ts';
import { useAuthSource, type Loaded } from '../../data/DataContext.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { useDialog } from '../../shared/components/dialog.ts';
import { PlayerCard, type PlayerCardProps } from '../../shared/components/PlayerCard.tsx';
import { useLostFocus } from '../../shared/focus.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { BadgeIcon } from '../../shared/identity/BadgeIcon.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import '../../shared/registration/registration.css';
import {
  backgroundKey,
  cleanRiotId,
  hiddenChoice,
  reasonOf,
  requirementText,
  sameAccounts,
  titleKey,
  withMain,
  withOneMain,
  type CustomizationChange,
  type MyCustomization,
  type PlayerCustomization,
} from './customization.ts';
import { PhotoChoice, type PhotoOwner, type Send } from './PhotoChoice.tsx';
import type { BadgeWinView } from './player.ts';
import { SignInAgain } from './SignInAgain.tsx';
import './customizer.css';

/** Ce que l'écran dit de chaque raison du serveur (ADR 0026). */
const FAILURES: Readonly<Record<string, TextKey>> = {
  unauthenticated: 'registration.expired',
  option_locked: 'customize.failure.locked',
  conflict: 'customize.failure.accounts',
  not_found: 'customize.failure.noCard',
  forbidden: 'registration.notMember',
};

/** Des choix, enregistrés ou en cours. */
export type CardChoices = Pick<PlayerCustomization, 'look' | 'chosenBadges'>;

/** Ce qu'il faut pour choisir ses badges (ADR 0078). */
interface OwnBadges {
  /** Undefined : pas lus. */
  readonly won: readonly BadgeWinView[] | undefined;
  /** La saison de sa carte. */
  readonly seasonId: string | null;
}

/**
 * La fenêtre « Personnaliser ma page » (cas d'usage J2, ADR 0055), sur sa propre page. Elle ne
 * propose que ce que la carte permet, et le serveur le vérifie encore. Sur grand écran, la carte
 * montre les choix en cours ; celle de la page attend qu'ils soient enregistrés.
 */
export function CardCustomizer({
  owner,
  career,
  badges,
  saved,
  cardWith,
  onSaved,
  onClose,
}: {
  readonly owner: PhotoOwner;
  readonly career: Career;
  readonly badges: OwnBadges;
  /** Les choix que la page montre à l'ouverture. */
  readonly saved: CardChoices;
  /** Sa carte avec ces choix ; null s'il n'en a pas en ce moment. */
  readonly cardWith: (choices: CardChoices) => PlayerCardProps | null;
  readonly onSaved: (saved: MyCustomization & CardChoices) => void;
  readonly onClose: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const auth = useAuthSource();
  const { mine, retry } = useMyCustomization(auth);
  const [draft, setDraft] = useState(saved);
  // La ref répond aussitôt à `close`, l'état grise les boutons : un seul envoi à la fois.
  const sending = useRef(false);
  const [isSending, setIsSending] = useState(false);
  const send: Send = async (request) => {
    sending.current = true;
    setIsSending(true);
    try {
      return await request();
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  };
  const { close, props: dialog } = useDialog(onClose, () => !sending.current);
  // « Fermer » disparaît une fois les choix lus : le focus passe au titre.
  const title = useLostFocus<HTMLHeadingElement>(mine.status);
  const card = cardWith(draft);

  return (
    <dialog
      {...dialog}
      className={card === null ? 'ak-dialog' : 'ak-dialog cc--with-card'}
      aria-labelledby={titleId}
    >
      <div className="ak-dialog-content cc">
        {card !== null && (
          <div className="cc-preview">
            <PlayerCard {...card} />
          </div>
        )}
        <div className="cc-choices">
          <h2 ref={title} id={titleId}>
            {t('customize.title')}
          </h2>
          <LoadArea status={mine.status} error={t('customize.error')} onRetry={retry} part>
            {mine.status === 'expired' && <SignInAgain message={t('registration.expired')} />}
            {mine.status === 'ready' && (
              <>
                <PhotoChoice owner={owner} isSending={isSending} send={send} />
                <CustomizationForm
                  stored={mine.data}
                  career={career}
                  badges={badges}
                  chosenBadges={saved.chosenBadges}
                  hasCard={card !== null}
                  isSending={isSending}
                  onPreview={setDraft}
                  onSave={(change) => send(() => auth.customizeCard(change))}
                  onSaved={(choices) => {
                    onSaved(choices);
                    close();
                  }}
                  onClose={close}
                />
              </>
            )}
          </LoadArea>
          {mine.status !== 'ready' && (
            <div className="reg-actions cc-close">
              <Button variant="quiet" onClick={close}>
                {t('tierRise.close')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

type Mine = Loaded<MyCustomization> | { readonly status: 'expired' };

/** Ses choix enregistrés, comptes privés compris : lus à l'ouverture de la fenêtre seulement. */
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

function CustomizationForm({
  stored,
  career,
  badges,
  chosenBadges,
  hasCard,
  isSending,
  onPreview,
  onSave,
  onSaved,
  onClose,
}: {
  readonly stored: MyCustomization;
  readonly career: Career;
  readonly badges: OwnBadges;
  /** Undefined tant que la base en ligne ne montre pas les choix. */
  readonly chosenBadges: readonly string[] | undefined;
  /** Faux s'il n'a pas de note cette saison : aucune carte n'est affichée. */
  readonly hasCard: boolean;
  /** Ses choix ou sa photo partent. */
  readonly isSending: boolean;
  readonly onPreview: (draft: CardChoices) => void;
  readonly onSave: (change: CustomizationChange) => Promise<void>;
  readonly onSaved: (saved: MyCustomization & CardChoices) => void;
  readonly onClose: () => void;
}) {
  const { t } = useI18n();
  const known = withOneMain(stored.riotAccounts);
  /** Seulement ce qu'il a touché : un choix gardé mais non affiché n'est pas renvoyé. */
  const [changes, setChanges] = useState<Omit<CustomizationChange, 'riotAccounts'>>({});
  const [accounts, setAccounts] = useState(known);
  const [typed, setTyped] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const change = (changed: typeof changes) => {
    const next = { ...changes, ...changed };
    setChanges(next);
    onPreview(draftOf(next));
  };

  const draftOf = ({ badges: picked, ...look }: typeof changes): CardChoices => ({
    look: { ...stored.look, ...look },
    chosenBadges: picked ?? chosenBadges,
  });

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
    if (isSending) return;
    // Un compte écrit sans cliquer « Ajouter » compte aussi : il ne se perd pas en silence.
    const riotAccounts = withTyped();
    if (riotAccounts === null) return;
    const accountsChanged = !sameAccounts(riotAccounts, known);
    const malformed = accountsChanged && riotAccounts.find(({ riotId }) => !isRiotId(riotId));
    if (malformed) {
      refuse(t('customize.accounts.malformedKept', { name: malformed.riotId }));
      return;
    }
    const saved = { ...draftOf(changes), riotAccounts };
    if (Object.keys(changes).length > 0 || accountsChanged) {
      setPending(true);
      setFailure(null);
      try {
        await onSave({ ...changes, ...(accountsChanged && { riotAccounts }) });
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
        {badges.won && chosenBadges && (
          <BadgeChoice
            won={badges.won}
            seasonId={badges.seasonId}
            hasCard={hasCard}
            stored={chosenBadges}
            picked={changes.badges}
            onChoose={(kinds) => {
              change({ badges: kinds });
            }}
          />
        )}
        <TitleChoice
          stored={stored.look}
          chosen={changes.title}
          career={career}
          onChoose={(title) => {
            change({ title });
          }}
        />
        <BackgroundChoice
          stored={stored.look}
          chosen={changes.background}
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
        <Button type="submit" aria-disabled={isSending}>
          {t(pending ? 'customize.saving' : 'customize.save')}
        </Button>
        <Button variant="quiet" aria-disabled={isSending} onClick={onClose}>
          {t('registration.cancel')}
        </Button>
      </div>
    </form>
  );
}

/**
 * Trois badges au plus, parmi tous les siens. Un quatrième remplace le dernier ; tout décocher
 * rend à la carte ses plus rares.
 */
function BadgeChoice({
  won,
  seasonId,
  hasCard,
  stored,
  picked,
  onChoose,
}: {
  readonly won: readonly BadgeWinView[];
  readonly seasonId: string | null;
  readonly hasCard: boolean;
  readonly stored: readonly string[];
  /** Le choix en cours, dans l'ordre des clics ; absent tant qu'il n'y a pas touché. */
  readonly picked: readonly BadgeKind[] | undefined;
  readonly onChoose: (kinds: readonly BadgeKind[]) => void;
}) {
  const { t } = useI18n();
  const chosen: readonly string[] = picked ?? stored;
  const own = collectBadges(won);
  const onCard = shownBadges(won, seasonId, chosen).map(({ kind }) => kind);
  const isChoice = own.some(({ kind }) => chosen.includes(kind));
  const shownText = isChoice
    ? t('customize.badges.shown', {
        badges: onCard.map((kind) => t(`badge.${kind}`)).join(', '),
      })
    : t('customize.badges.auto');
  // Au départ, les badges que montre déjà sa carte.
  const checked = picked ?? onCard;
  return (
    <fieldset className="cc-group">
      <legend className="ak-module-title">{t('customize.badges')}</legend>
      {own.length === 0 ? (
        <p className="reg-note">{t('customize.badges.empty')}</p>
      ) : (
        <>
          {own.length > MAX_CARD_BADGES && (
            <p className="reg-note">{t('customize.badges.fourth')}</p>
          )}
          <div className="cc-badges">
            {own.map(({ kind }) => (
              <label key={kind} className="cc-badge">
                <input
                  type="checkbox"
                  checked={checked.includes(kind)}
                  onChange={(event) => {
                    onChoose(
                      event.target.checked
                        ? [...checked.slice(0, MAX_CARD_BADGES - 1), kind]
                        : checked.filter((other) => other !== kind),
                    );
                  }}
                />
                <BadgeIcon kind={kind} />
                <b>{t(`badge.${kind}`)}</b>
                <span className="sr-only"> {t(`rarity.${badgeRarity(kind)}`)}</span>
              </label>
            ))}
          </div>
          <p className="reg-note" aria-live="polite">
            {hasCard ? shownText : t('customize.badges.noCard')}
          </p>
        </>
      )}
    </fieldset>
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
      <legend className="ak-module-title">{legend}</legend>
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
      <legend className="ak-module-title">{t('customize.accounts')}</legend>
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
              <Button
                variant="quiet"
                aria-label={t('customize.accounts.removeOf', { name: riotId })}
                onClick={() => {
                  onRemove(riotId);
                }}
              >
                {t('customize.accounts.remove')}
              </Button>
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
            // Entrée ajoute le compte ; elle n'enregistre pas toute la fenêtre.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            onAdd();
          }}
        />
        <Button variant="quiet" onClick={onAdd}>
          {t('customize.accounts.addButton')}
        </Button>
      </div>
      {error !== null && (
        <p id={`${id}-error`} className="reg-note reg-failure" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
