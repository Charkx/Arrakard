import { permanentTeam, type EditionType, type TeamFact } from '@arrakis/backend/domain';
import { useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Confirmation } from './Confirmation.tsx';
import { losesWinner, teamsOf, type EditionMatch } from './edition-matches.ts';
import { MatchTeam } from './MatchTeam.tsx';
import { placeText } from './SeriesFields.tsx';
import { useCommand } from './useCommand.ts';

/**
 * Les matchs d'une édition, publiés ou en brouillon, à corriger ou à supprimer
 * (cas d'usage A2, ADR 0049).
 */
export function EditionMatches({
  editionId,
  version,
  type,
  teams,
  matches,
  closedSeason,
  onDeleted,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly type: EditionType;
  /** Les équipes permanentes ; vide si l'édition ne se joue pas en séries. */
  readonly teams: readonly TeamFact[];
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
  // La question disparaît avec le bouton cliqué : le focus va au message qui dit le résultat.
  const doneText = useLostFocus<HTMLParagraphElement>(done);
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

  /** Une équipe permanente se montre sous son nom d'aujourd'hui, comme sur le site. */
  const shown = (team: string) => {
    const permanent = permanentTeam(teams, team);
    return (
      <MatchTeam
        name={permanent?.name ?? team}
        tag={permanent?.tag}
        teamId={permanent?.id}
        inhouse={type === 'inhouse'}
      />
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
                      {match.series
                        ? ` · ${placeText(t, type, match.series)} · ${t('series.bestOf', { n: match.series.bestOf })}`
                        : match.isFinal && ` · ${t('admin.entry.final')}`}
                      {match.draft && ` · ${t('admin.matches.draft')}`}
                    </span>
                    {shown(teamA)}
                    <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
                    {shown(teamB)}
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
                      <Button
                        variant="quiet"
                        aria-label={t('admin.matches.deleteLabel', { n })}
                        onClick={(event: MouseEvent<HTMLButtonElement>) => {
                          opener.current = event.currentTarget;
                          setDone(null);
                          setConfirming(match.matchId);
                        }}
                      >
                        {t('admin.matches.delete')}
                      </Button>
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
        <p ref={doneText} role="status">
          {done}
        </p>
      )}
    </>
  );
}
