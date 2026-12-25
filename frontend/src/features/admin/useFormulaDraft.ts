import { useEffect, useState } from 'react';
import type { RatingRulesName } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed } from '../../data/admin-source.ts';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n, type Translate } from '../../shared/i18n/i18n.tsx';
import type { LatestRules } from './admin.ts';
import type { NamedSimulation, PatchNoteText } from './simulation.ts';
import { useCommand } from './useCommand.ts';

/** Une note de patch qui vient d'être publiée. */
export interface JustPublishedNote {
  readonly rules: RatingRulesName;
  readonly title: string;
}

const NO_TEXT: PatchNoteText = { title: '', reason: '', changeBefore: '', changeAfter: '' };

/** Le refus du serveur, ou `silence` s'il n'a rien dit : fonction pas encore en ligne, réseau coupé. */
export const failureText = (error: unknown, silence: TextKey, t: Translate): string =>
  error instanceof CommandFailed && error.reason !== undefined
    ? t('admin.failed', { message: error.message })
    : t(silence);

/**
 * La formule essayée, sa note de patch en cours d'écriture et son envoi. La page les garde :
 * l'onglet disparaît quand l'admin en ouvre un autre, pas son texte ni la réponse du serveur.
 */
export function useFormulaDraft(
  /** La dernière formule, un nouvel objet à chaque relecture ; null tant qu'elle n'est pas lue. */
  latest: LatestRules | null,
  onPublished: (published: JustPublishedNote) => void,
  /** La formule en vigueur a changé : la page la relit. */
  onReload: () => void,
) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const simulation = useSimulation(latest);
  const [step, setStep] = useState<'closed' | 'writing' | 'confirming'>('closed');
  const [text, setText] = useState(NO_TEXT);
  const { busy, failure, send, clearFailure } = useCommand(onReload);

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

  return { ...simulation, step, setStep, text, setText, busy, failure, clearFailure, publish };
}

export type FormulaDraft = ReturnType<typeof useFormulaDraft>;

type SimulationState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'ready'; readonly simulation: NamedSimulation };

/** La formule proposée, null pour celle en vigueur, et ce que le serveur en dit. */
function useSimulation(latest: LatestRules | null) {
  const admin = useAdminSource();
  const [choice, setChoice] = useState<RatingRulesName | null>(null);
  const [state, setState] = useState<SimulationState>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const proposed = choice === latest?.rules ? null : choice;

  useEffect(() => {
    if (latest === null || choice === null || choice === latest.rules) return;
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
