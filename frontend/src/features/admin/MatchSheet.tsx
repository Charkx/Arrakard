import { useId, useState, type SyntheticEvent } from 'react';
import {
  CHAMPIONS,
  matchEntryProblems,
  type EntrySide,
  type MatchEntryProblem,
  type Side,
} from '@arrakis/backend/domain';
import { useI18n, type Translate } from '../../shared/i18n/i18n.tsx';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import type { EditionForm } from './edition-form.ts';
import type { SheetInSeries, StartingSheet } from './edition-matches.ts';
import {
  joinedSeries,
  seriesChoiceOf,
  type SeriesContext,
  type SeriesDraft,
} from './match-series.ts';
import { parseClock } from './match-entry.ts';
import { SeriesFields } from './SeriesFields.tsx';
import { useCommand } from './useCommand.ts';
import { useSeriesFailure } from './useSeriesFailure.ts';

const SIDES: readonly Side[] = ['A', 'B'];
const STATS = ['kills', 'deaths', 'assists', 'gold'] as const;

/** Les séries de l'édition, et la place de ce match à l'ouverture de sa feuille. */
export interface SheetSeries {
  readonly edition: SeriesContext;
  readonly start: SeriesDraft;
  /** On corrige un match : il peut n'avoir aucune série. */
  readonly canLeave: boolean;
}

/**
 * La feuille d'un match : les deux côtés face à face, une ligne par rôle. Elle
 * sert à le saisir (ADR 0037) et à le corriger (ADR 0049). Dans une édition qui se joue en séries
 * (ADR 0074), le tour dit la finale ; ailleurs, une case.
 */
export function MatchSheet<T>({
  players,
  start,
  series,
  submitLabel,
  uncheckedFinalWarning,
  save,
  onSaved,
  onStale,
  onClear,
}: {
  readonly players: EditionForm['players'];
  readonly start: StartingSheet;
  /** Null dans une In House, ou si la base en ligne n'a pas encore les séries. */
  readonly series: SheetSeries | null;
  readonly submitLabel: string;
  /** Ce que l'admin doit savoir si le match n'est plus dans la finale. */
  readonly uncheckedFinalWarning?: string | undefined;
  /** `draft` est la place choisie, pour proposer la manche suivante ; null sans série. */
  readonly save: (match: SheetInSeries, draft: SeriesDraft | null) => Promise<T>;
  readonly onSaved: (result: T) => void;
  readonly onStale: () => void;
  /** Repartir d'une feuille vide ; sans lui, pas de bouton « Tout vider ». */
  readonly onClear?: () => void;
}) {
  const { t } = useI18n();
  // Ce que la feuille montrait à l'ouverture : la page peut changer `start` ensuite.
  const [opened] = useState(start);
  const [openedDraft] = useState(series?.start ?? null);
  const [match, setMatch] = useState(opened.match);
  const [clock, setClock] = useState(opened.clock);
  const [winner, setWinner] = useState(opened.winner);
  const [draft, setDraft] = useState(openedDraft);
  const [tried, setTried] = useState(false);
  // Enregistrée, la feuille attend que la page la recharge à la nouvelle version.
  const [sent, setSent] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const championsId = useId();
  const { ref: clearButton, giveBack } = useFocusReturn();
  const { busy, failure, send } = useCommand(() => undefined, onStale);
  const explainingRefusals = useSeriesFailure();
  const durationSeconds = parseClock(clock);
  const problems = matchEntryProblems(match);
  const nickname = (id: string) => players.find((p) => p.id === id)?.nickname ?? id;

  const setSide = (line: number, side: number, change: Partial<EntrySide>) => {
    setMatch((current) => ({
      ...current,
      lines: current.lines.map((l, i) =>
        i !== line
          ? l
          : {
              ...l,
              sides: [
                side === 0 ? { ...l.sides[0], ...change } : l.sides[0],
                side === 1 ? { ...l.sides[1], ...change } : l.sides[1],
              ],
            },
      ),
    }));
  };

  const ready = durationSeconds !== null && winner !== null && problems.length === 0;

  const touched =
    match !== opened.match ||
    clock !== opened.clock ||
    winner !== opened.winner ||
    draft !== openedDraft;

  /** La feuille avec sa série ; un ancien match laissé sans série garde sa marque de finale. */
  const inSeries = (): SheetInSeries => {
    if (series === null || draft === null) return match;
    const choice = seriesChoiceOf(series.edition, draft, match.teams);
    if (choice === undefined) return match;
    const joined = joinedSeries(series.edition, draft, match.teams);
    const round = joined === null ? draft.round : joined.series.round;
    return { ...match, series: choice, isFinal: !draft.outside && round === 'grandFinal' };
  };
  const isFinal = inSeries().isFinal === true;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (sent) return;
    // Les erreurs ne s'affichent qu'au premier essai : une feuille vierge n'en est pas une.
    setTried(true);
    if (durationSeconds === null || winner === null || problems.length > 0) return;
    const sending = () => save({ ...inSeries(), durationSeconds, winner }, draft);
    send(
      () => (series === null ? sending() : explainingRefusals(sending)),
      (result) => {
        setSent(true);
        onSaved(result);
      },
    );
  };

  return (
    <form className="admin-panel admin-match" onSubmit={submit}>
      <div className="admin-panel-body">
        <div className="admin-form">
          <label>
            {t('admin.match.duration')}
            <input
              value={clock}
              placeholder="32:10"
              required
              inputMode="numeric"
              onChange={(e) => {
                setClock(e.target.value);
              }}
            />
          </label>
          <fieldset className="admin-checks">
            <legend>{t('admin.match.winner')}</legend>
            {SIDES.map((side) => (
              <label key={side}>
                <input
                  type="radio"
                  name="winner"
                  checked={winner === side}
                  onChange={() => {
                    setWinner(side);
                  }}
                />
                {t(`admin.match.side.${side}`)}
              </label>
            ))}
          </fieldset>
          {series === null && (
            <fieldset className="admin-checks">
              <legend>{t('admin.entry.final')}</legend>
              <label>
                <input
                  type="checkbox"
                  checked={match.isFinal === true}
                  aria-describedby="final-help"
                  onChange={(e) => {
                    const isFinal = e.target.checked;
                    setMatch((current) => ({ ...current, isFinal }));
                  }}
                />
                {t('admin.match.isFinal')}
              </label>
            </fieldset>
          )}
        </div>
        {series === null || draft === null ? (
          <p id="final-help">{t('admin.final.help')}</p>
        ) : (
          <SeriesFields
            edition={series.edition}
            draft={draft}
            teams={match.teams}
            canLeave={series.canLeave}
            onChange={setDraft}
          />
        )}
        {uncheckedFinalWarning !== undefined && !isFinal && (
          <p role="status">{uncheckedFinalWarning}</p>
        )}
        {/* Le navigateur filtre ces champions dès les premières lettres, au clavier aussi. */}
        <datalist id={championsId}>
          {CHAMPIONS.map(({ name }) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <div className="admin-match-sides">
          {SIDES.map((side, s) => (
            <fieldset key={side} className="admin-match-side">
              <legend>{t(`admin.match.side.${side}`)}</legend>
              <label className="admin-match-team">
                {t('admin.match.team')}
                <input
                  value={match.teams[s]}
                  maxLength={40}
                  onChange={(e) => {
                    const name = e.target.value;
                    setMatch((current) => ({
                      ...current,
                      teams: s === 0 ? [name, current.teams[1]] : [current.teams[0], name],
                    }));
                  }}
                />
              </label>
              <div className="admin-match-line admin-match-head" aria-hidden="true">
                <span className="admin-match-role" />
                <span className="admin-match-head-player">{t('admin.match.player')}</span>
                <span className="admin-match-head-champion">{t('admin.match.champion')}</span>
                <span className="admin-match-stat">{t('admin.match.k')}</span>
                <span className="admin-match-stat">{t('admin.match.d')}</span>
                <span className="admin-match-stat">{t('admin.match.a')}</span>
                <span className="admin-match-gold">{t('admin.match.gold')}</span>
              </div>
              {match.lines.map((line, l) => {
                const place = line.sides[s] ?? line.sides[0];
                const label = (what: string) => `${what} ${line.role} ${side}`;
                return (
                  <div key={line.role} className="admin-match-line">
                    <span className="admin-match-role">{line.role}</span>
                    <select
                      aria-label={label(t('admin.match.player'))}
                      value={place.playerId}
                      onChange={(e) => {
                        setSide(l, s, { playerId: e.target.value });
                      }}
                    >
                      <option value="">—</option>
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nickname}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={label(t('admin.match.champion'))}
                      value={place.champion}
                      list={championsId}
                      maxLength={40}
                      placeholder={t('admin.match.champion')}
                      onChange={(e) => {
                        setSide(l, s, { champion: e.target.value });
                      }}
                    />
                    {STATS.map((stat) => (
                      <input
                        key={stat}
                        aria-label={label(t(`admin.match.${stat}`))}
                        className={stat === 'gold' ? 'admin-match-gold' : 'admin-match-stat'}
                        type="number"
                        min={0}
                        value={place[stat]}
                        onChange={(e) => {
                          setSide(l, s, { [stat]: Math.max(0, Number(e.target.value)) });
                        }}
                      />
                    ))}
                  </div>
                );
              })}
            </fieldset>
          ))}
        </div>
        {tried && !ready && (
          <ul
            className="admin-match-problems"
            aria-label={t('admin.match.problems')}
            aria-live="polite"
          >
            {durationSeconds === null && <li>{t('admin.match.badDuration')}</li>}
            {winner === null && <li>{t('admin.match.noWinner')}</li>}
            {problems.map((problem) => (
              <li key={problemKey(problem)}>{explain(t, problem, nickname)}</li>
            ))}
          </ul>
        )}
        <div className="auth-actions">
          <button type="submit" className="auth-button" aria-disabled={busy || sent}>
            {submitLabel}
          </button>
          {onClear !== undefined && !confirmingClear && (
            <button
              ref={clearButton}
              type="button"
              className="auth-button auth-button-secondary"
              aria-disabled={busy}
              onClick={() => {
                if (busy) return;
                if (touched) setConfirmingClear(true);
                else onClear();
              }}
            >
              {t('admin.match.clear')}
            </button>
          )}
          {onClear !== undefined && confirmingClear && (
            <Confirmation
              confirmLabel={t('admin.match.clearYes')}
              busy={busy}
              onConfirm={() => {
                if (!busy) onClear();
              }}
              onCancel={() => {
                giveBack();
                setConfirmingClear(false);
              }}
            >
              <p>{t('admin.match.confirmClear')}</p>
            </Confirmation>
          )}
        </div>
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </form>
  );
}

const problemKey = (p: MatchEntryProblem): string =>
  p.kind === 'missingPlayer' || p.kind === 'missingChampion' || p.kind === 'unknownChampion'
    ? `${p.kind}-${p.role}-${p.side}`
    : p.kind === 'samePlayerTwice'
      ? `${p.kind}-${p.playerId}`
      : p.kind;

/** Ce que l'admin doit corriger, en mots. */
function explain(t: Translate, p: MatchEntryProblem, nickname: (id: string) => string): string {
  switch (p.kind) {
    case 'roles':
      return t('admin.match.problem.roles');
    case 'teams':
      return t('admin.match.problem.teams');
    case 'missingPlayer':
      return t('admin.match.problem.missingPlayer', { role: p.role, side: p.side });
    case 'missingChampion':
      return t('admin.match.problem.missingChampion', { role: p.role, side: p.side });
    case 'unknownChampion':
      return t('admin.match.problem.unknownChampion', {
        champion: p.champion,
        role: p.role,
        side: p.side,
      });
    case 'samePlayerTwice':
      return t('admin.match.problem.samePlayerTwice', { player: nickname(p.playerId) });
  }
}
