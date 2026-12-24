import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { Confirmation } from './Confirmation.tsx';
import { losesWinner, teamsOf, type EditionMatch } from './edition-matches.ts';
import { useCommand } from './useCommand.ts';

/**
 * Les matchs d'une édition, publiés ou en brouillon, à corriger ou à supprimer
 * (cas d'usage A2, ADR 0049).
 */
export function EditionMatches({
  editionId,
  version,
  matches,
  closedSeason,
  onDeleted,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly matches: readonly EditionMatch[];
  /** La saison de l'édition est clôturée : ses notes vont bouger. */
  readonly closedSeason: boolean;
  readonly onDeleted: () => void;
  readonly onStale: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const doneText = useRef<HTMLParagraphElement>(null);
  // La ligne du match disparaît avec ses boutons : le focus va au message qui le dit.
  useEffect(() => {
    if (done !== null) doneText.current?.focus();
  }, [done]);
  const { busy, failure, send } = useCommand(onDeleted, () => {
    setConfirming(null);
    onStale();
  });

  const remove = ({ matchId, matchNumber }: EditionMatch) => {
    send(
      () => admin.deleteMatch(editionId, version, matchId),
      ({ eventMvpRemoved }) => {
        setConfirming(null);
        const deleted = t('admin.matches.deleted', { n: matchNumber });
        setDone(eventMvpRemoved ? `${deleted} ${t('admin.matches.mvpRemoved')}` : deleted);
      },
    );
  };

  return (
    <>
      {matches.length > 0 && (
        <div className="admin-panel">
          <div className="admin-panel-body">
            <h2 className="admin-import-title" id="admin-matches">
              {t('admin.matches.title')}
            </h2>
            <ul className="admin-drafts-list" aria-labelledby="admin-matches">
              {matches.map((match) => {
                const [teamA, teamB] = teamsOf(match);
                const n = match.matchNumber;
                return (
                  <li key={match.matchId} className="admin-draft admin-match-row">
                    <span className="admin-draft-phase">
                      {t('admin.entry.match', { n })}
                      {match.isFinal && ` · ${t('admin.entry.final')}`}
                      {match.draft && ` · ${t('admin.matches.draft')}`}
                    </span>
                    <span className="admin-draft-team" title={teamA}>
                      <TeamCrest teamTag={crestTagOf(teamA)} />
                    </span>
                    <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
                    <span className="admin-draft-team" title={teamB}>
                      <TeamCrest teamTag={crestTagOf(teamB)} />
                    </span>
                    <span className="admin-draft-winner">
                      <span className="admin-card-label">{t('admin.entry.winner')}</span>
                      <strong>{match.winnerTeam}</strong>
                    </span>
                    <span className="admin-match-actions">
                      <Link
                        className="admin-back"
                        to={`/admin/editions/${editionId}/match/${match.matchId}`}
                        aria-label={t('admin.matches.correctLabel', { n })}
                      >
                        {t('admin.matches.correct')}
                      </Link>
                      <button
                        type="button"
                        className="auth-button auth-button-secondary"
                        aria-label={t('admin.matches.deleteLabel', { n })}
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          setDone(null);
                          setConfirming(match.matchId);
                        }}
                      >
                        {t('admin.matches.delete')}
                      </button>
                    </span>
                    {confirming === match.matchId && (
                      <Confirmation
                        confirmLabel={t('admin.matches.deleteYes')}
                        busy={busy}
                        onConfirm={() => {
                          remove(match);
                        }}
                        onCancel={() => {
                          setConfirming(null);
                          opener.current?.focus();
                        }}
                      >
                        <p>{t('admin.matches.confirmDelete', { n, a: teamA, b: teamB })}</p>
                        {!match.draft && <p>{t('admin.matches.published')}</p>}
                        {!match.draft && closedSeason && <p>{t('admin.matches.closedSeason')}</p>}
                        {losesWinner(matches, match) && <p>{t('admin.matches.losesWinner')}</p>}
                      </Confirmation>
                    )}
                  </li>
                );
              })}
            </ul>
            {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
          </div>
        </div>
      )}
      {/* Hors de la liste : il reste affiché quand le dernier match est supprimé. */}
      {done !== null && (
        <p ref={doneText} role="status" tabIndex={-1}>
          {done}
        </p>
      )}
    </>
  );
}
