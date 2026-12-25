import { useEffect, useId, useState, type Ref, type SyntheticEvent } from 'react';
import {
  PRESTIGE_MULTIPLIER,
  RATING_RULES,
  TYPE_MULTIPLIER,
  type EditionType,
  type Prestige,
  type RatingRulesName,
} from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n, usePluralForm, type Translate } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { byImpact } from '../../shared/rating-shifts/rating-shifts.ts';
import { ShiftList } from '../../shared/rating-shifts/ShiftList.tsx';
import type { LatestRules } from './admin.ts';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { shiftCounts, type NamedSimulation, type PatchNoteText } from './simulation.ts';
import { useCommand } from './useCommand.ts';

/** Une note de patch qui vient d'être publiée. */
export interface JustPublishedNote {
  readonly rules: RatingRulesName;
  readonly title: string;
}

const RULES = Object.keys(RATING_RULES) as RatingRulesName[];

/** Les champs de la note de patch, avec les longueurs du contrat (`publishPatchNoteRequest`). */
const FIELDS = [
  { name: 'title', label: 'admin.formula.title.field', maxLength: 80 },
  { name: 'reason', label: 'admin.formula.reason', maxLength: 2000 },
  { name: 'changeBefore', label: 'admin.formula.changeBefore', maxLength: 300 },
  { name: 'changeAfter', label: 'admin.formula.changeAfter', maxLength: 300 },
] as const;
const NO_TEXT: PatchNoteText = { title: '', reason: '', changeBefore: '', changeAfter: '' };

/** Le refus du serveur, ou `silence` s'il n'a rien dit : fonction pas encore en ligne, réseau coupé. */
const failureText = (error: unknown, silence: TextKey, t: Translate): string =>
  error instanceof CommandFailed && error.reason !== undefined
    ? t('admin.failed', { message: error.message })
    : t(silence);

/**
 * L'onglet « Simuler la formule » (#118, maquette `admin-formule`) : choisir une formule déjà
 * écrite, voir ce qu'elle changerait, puis la publier avec sa note de patch (ADR 0060).
 */
export function FormulaTab({
  latest,
  published,
  onPublished,
  onReload,
}: {
  /** Un nouvel objet à chaque relecture de la page : la simulation se relit avec elle. */
  readonly latest: LatestRules;
  readonly published: JustPublishedNote | null;
  readonly onPublished: (published: JustPublishedNote) => void;
  /** La formule en vigueur a changé : la page la relit. */
  readonly onReload: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { proposed, state, choose, retry } = useSimulation(latest);
  const [step, setStep] = useState<'closed' | 'writing' | 'confirming'>('closed');
  const [text, setText] = useState(NO_TEXT);
  const { busy, failure, send, clearFailure } = useCommand(onReload);
  const { ref: prepareButton, giveBack: backToPrepare } = useFocusReturn();
  const { ref: continueButton, giveBack: backToContinue } = useFocusReturn();
  // Le bouton cliqué disparaît à chaque étape : le focus va à ce qui le remplace.
  const news = useLostFocus<HTMLDivElement>(published);
  const formTitle = useLostFocus<HTMLHeadingElement>(step);
  const failureLine = useLostFocus<HTMLParagraphElement>(failure);

  const simulation = state.status === 'ready' ? state.simulation : null;
  const changedElsewhere = simulation !== null && simulation.previousRules !== latest.rules;

  const publish = (rules: RatingRulesName) => {
    send(
      () =>
        admin.publishPatchNote(rules, text).catch((error: unknown) => {
          if (error instanceof CommandFailed && error.reason === 'already_done') {
            setStep('closed');
            onReload();
          }
          throw new Error(failureText(error, 'admin.formula.publish.silence', t));
        }),
      () => {
        setStep('closed');
        setText(NO_TEXT);
        onPublished({ rules, title: text.title });
      },
    );
  };

  return (
    <>
      {published !== null && (
        <div ref={news}>
          <PublishedNote published={published} />
        </div>
      )}
      <div className="admin-preview admin-simulation">
        <Block>
          <SectionTitle>{t('admin.formula.title')}</SectionTitle>
          <p className="admin-lead">{t('admin.formula.lead')}</p>
          <RulesChoice
            current={latest.rules}
            selected={proposed ?? latest.rules}
            locked={busy}
            onChoose={(rules) => {
              clearFailure();
              setStep('closed');
              choose(rules);
            }}
          />
          {proposed !== null && simulation !== null && !changedElsewhere && (
            <>
              {step === 'writing' && (
                <PatchNoteForm
                  text={text}
                  titleRef={formTitle}
                  continueRef={continueButton}
                  onChange={setText}
                  onContinue={() => {
                    clearFailure();
                    setStep('confirming');
                  }}
                  onCancel={() => {
                    backToPrepare();
                    setStep('closed');
                  }}
                />
              )}
              {step === 'confirming' && (
                <Confirmation
                  confirmLabel={t('admin.formula.confirmYes')}
                  busy={busy}
                  onConfirm={() => {
                    publish(proposed);
                  }}
                  onCancel={() => {
                    clearFailure();
                    backToContinue();
                    setStep('writing');
                  }}
                >
                  <p>{t('admin.formula.confirm', { formula: t(`admin.rules.${proposed}`) })}</p>
                  <dl className="admin-patch-text">
                    {FIELDS.map(({ name, label }) => (
                      <div key={name}>
                        <dt>{t(label)}</dt>
                        <dd>{text[name]}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>
                    {t(
                      simulation.betweenSeasons
                        ? 'admin.formula.confirm.betweenSeasons'
                        : 'admin.formula.confirm.season',
                    )}
                  </p>
                  <p>{t('admin.formula.confirm.final')}</p>
                </Confirmation>
              )}
            </>
          )}
          {failure !== null && (
            <p ref={failureLine} role="alert">
              {failure}
            </p>
          )}
          <div className="admin-formula-actions">
            {proposed !== null && simulation !== null && !changedElsewhere && step === 'closed' && (
              <button
                ref={prepareButton}
                type="button"
                className="auth-button"
                onClick={() => {
                  setStep('writing');
                }}
              >
                {t('admin.formula.prepare')}
              </button>
            )}
            <Link className="auth-button auth-button-secondary" to="/patch-notes">
              {t('admin.formula.notes')}
            </Link>
          </div>
        </Block>
        <BeforeAfter
          status={proposed === null ? 'none' : changedElsewhere ? 'error' : state.status}
          simulation={changedElsewhere ? null : simulation}
          error={
            state.status === 'error'
              ? failureText(state.error, 'admin.formula.silence', t)
              : t('admin.formula.changedElsewhere')
          }
          onRetry={changedElsewhere ? onReload : retry}
        />
      </div>
    </>
  );
}

/** La note de patch est publiée, dite aussi quand la page n'a pas pu se relire ensuite. */
export function PublishedNote({ published }: { readonly published: JustPublishedNote }) {
  const { t } = useI18n();
  return (
    <Block>
      <p role="status">{t('admin.formula.published', { title: published.title })}</p>
      <Link className="admin-back" to="/patch-notes">
        {t('admin.formula.notes')}
      </Link>
    </Block>
  );
}

type SimulationState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'ready'; readonly simulation: NamedSimulation };

/** La formule proposée, null pour celle en vigueur, et ce que le serveur en dit. */
function useSimulation(latest: LatestRules) {
  const admin = useAdminSource();
  const [choice, setChoice] = useState<RatingRulesName | null>(null);
  const [state, setState] = useState<SimulationState>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const proposed = choice === latest.rules ? null : choice;

  useEffect(() => {
    if (choice === null || choice === latest.rules) return;
    let current = true;
    admin.simulateRules(choice).then(
      (simulation) => {
        if (current) setState({ status: 'ready', simulation });
      },
      (error: unknown) => {
        if (current) setState({ status: 'error', error });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, choice, latest, reading]);

  return {
    proposed,
    state: proposed === null ? ({ status: 'loading' } as const) : state,
    choose: (rules: RatingRulesName) => {
      setState({ status: 'loading' });
      setChoice(rules);
    },
    retry: () => {
      setState({ status: 'loading' });
      setReading((n) => n + 1);
    },
  };
}

/** Les formules du domaine, avec ce que chacune fait ; aucun réglage à inventer. */
function RulesChoice({
  current,
  selected,
  locked,
  onChoose,
}: {
  readonly current: RatingRulesName;
  readonly selected: RatingRulesName;
  readonly locked: boolean;
  readonly onChoose: (rules: RatingRulesName) => void;
}) {
  const { t, language } = useI18n();
  const id = useId();
  const number = new Intl.NumberFormat(language);
  const weights: Readonly<Record<RatingRulesName, readonly string[]>> = {
    v1: (Object.keys(PRESTIGE_MULTIPLIER) as Prestige[]).map(
      (prestige) =>
        `${t(`admin.prestige.${prestige}`)} ×${number.format(PRESTIGE_MULTIPLIER[prestige])}`,
    ),
    e1_e2: (Object.keys(TYPE_MULTIPLIER) as EditionType[])
      .filter((type) => type !== 'inhouse')
      .map((type) => `${t(`edition.type.${type}`)} ×${number.format(TYPE_MULTIPLIER[type])}`),
  };
  return (
    <fieldset className="admin-formulas" disabled={locked}>
      <legend>{t('admin.formula.choice')}</legend>
      {RULES.map((rules) => (
        <div key={rules} className="admin-formula">
          <label>
            <input
              type="radio"
              name={id}
              checked={rules === selected}
              aria-describedby={`${id}-${rules}`}
              onChange={() => {
                onChoose(rules);
              }}
            />
            <span>
              {t(`admin.rules.${rules}`)}
              {rules === current && ` · ${t('admin.formula.current')}`}
            </span>
          </label>
          <div id={`${id}-${rules}`} className="admin-formula-detail">
            <p>{t(`admin.formula.${rules}`)}</p>
            <ul>
              {weights[rules].map((weight) => (
                <li key={weight}>{weight}</li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      <p className="admin-formula-detail">{t('admin.formula.same')}</p>
    </fieldset>
  );
}

function PatchNoteForm({
  text,
  titleRef,
  continueRef,
  onChange,
  onContinue,
  onCancel,
}: {
  readonly text: PatchNoteText;
  readonly titleRef: Ref<HTMLHeadingElement>;
  readonly continueRef: Ref<HTMLButtonElement>;
  readonly onChange: (text: PatchNoteText) => void;
  readonly onContinue: () => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const [incomplete, setIncomplete] = useState(false);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    // Le serveur retire aussi les espaces autour : un champ d'espaces est un champ vide.
    const trimmed: PatchNoteText = {
      title: text.title.trim(),
      reason: text.reason.trim(),
      changeBefore: text.changeBefore.trim(),
      changeAfter: text.changeAfter.trim(),
    };
    onChange(trimmed);
    const missing = Object.values(trimmed).includes('');
    setIncomplete(missing);
    if (!missing) onContinue();
  };

  return (
    <form className="admin-form admin-patch-form" onSubmit={submit}>
      <h3 ref={titleRef}>{t('admin.formula.note')}</h3>
      <p>{t('admin.formula.note.help')}</p>
      {FIELDS.map(({ name, label, maxLength }) => {
        const Field = name === 'reason' ? 'textarea' : 'input';
        return (
          <label key={name}>
            {t(label)}
            <Field
              value={text[name]}
              required
              maxLength={maxLength}
              onChange={(e: { readonly target: { readonly value: string } }) => {
                onChange({ ...text, [name]: e.target.value });
              }}
            />
          </label>
        );
      })}
      {incomplete && <p role="alert">{t('admin.formula.incomplete')}</p>}
      <div className="auth-actions">
        <button ref={continueRef} type="submit" className="auth-button">
          {t('admin.formula.continue')}
        </button>
        <button type="button" className="auth-button auth-button-secondary" onClick={onCancel}>
          {t('admin.cancel')}
        </button>
      </div>
    </form>
  );
}

/** L'avant/après de chaque joueur noté, les plus touchés d'abord. */
function BeforeAfter({
  status,
  simulation,
  error,
  onRetry,
}: {
  /** `none` : la formule en vigueur est choisie, il n'y a rien à comparer. */
  readonly status: 'none' | 'loading' | 'error' | 'ready';
  readonly simulation: NamedSimulation | null;
  readonly error: string;
  readonly onRetry: () => void;
}) {
  const { t } = useI18n();
  const title = useId();
  const summary = useSummary(simulation);
  return (
    <Block>
      <SectionTitle>
        <span id={title}>{t('admin.formula.beforeAfter')}</span>
      </SectionTitle>
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone connue. */}
      <p className="admin-preview-summary" aria-live="polite">
        {status === 'none' ? t('admin.formula.none') : summary}
      </p>
      <LoadArea part status={status} error={error} onRetry={onRetry}>
        {simulation !== null && simulation.shifts.length > 0 && (
          <ShiftList shifts={byImpact(simulation.shifts)} labelledBy={title} />
        )}
      </LoadArea>
    </Block>
  );
}

/** « 3 joueurs montent. 2 joueurs baissent. 1 joueur change de palier. » */
function useSummary(simulation: NamedSimulation | null): string {
  const { t } = useI18n();
  const form = usePluralForm();
  if (simulation === null) return '';
  if (simulation.betweenSeasons) return t('admin.formula.betweenSeasons');
  if (simulation.shifts.length === 0) return t('admin.formula.nobodyRated');
  const { up, down, tierChanges, unrated, newcomers } = shiftCounts(simulation.shifts);
  if (up + down + unrated + newcomers === 0) return t('patch.nothingMoves');
  return [
    t(`admin.formula.up.${form(up)}`, { n: up }),
    t(`admin.formula.down.${form(down)}`, { n: down }),
    t(`recap.tierChanges.${form(tierChanges)}`, { n: tierChanges }),
    ...(unrated > 0 ? [t(`admin.formula.unrated.${form(unrated)}`, { n: unrated })] : []),
    ...(newcomers > 0 ? [t(`admin.formula.newcomers.${form(newcomers)}`, { n: newcomers })] : []),
  ].join(' ');
}
