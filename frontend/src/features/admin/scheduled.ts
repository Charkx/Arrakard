import { parisTime, type Division } from '@arrakis/backend/domain';
import type { ScheduledMatch } from '../../shared/scheduled-matches.ts';

/** Un match à venir de l'édition, joué ou non. */
export interface AdminScheduledMatch extends ScheduledMatch {
  /** Un match publié l'a joué : il lui donne sa journée, et ne se supprime plus (ADR 0062). */
  readonly played: boolean;
}

/** De quoi saisir les matchs à venir d'une ligue : ceux qu'elle a, et les équipes non archivées. */
export interface ScheduledForm {
  readonly matches: readonly AdminScheduledMatch[];
  readonly teams: readonly {
    readonly id: string;
    readonly name: string;
    readonly divisions: readonly Division[];
  }[];
  /** La base sait dire qu'un match est annulé ou perdu par forfait (ADR 0064) ; vrai sans match. */
  readonly canRule: boolean;
}

/** Ce que l'admin saisit ; le jour (AAAA-MM-JJ) et l'heure (HH:MM) sont ceux de Paris. */
export interface ScheduledEntry {
  readonly matchday: number;
  readonly teamIds: readonly [string, string];
  readonly date: string;
  readonly time: string;
}

/** La saisie à l'écran : la journée peut y être vide, une équipe pas encore choisie (''). */
export interface ScheduledDraft extends Omit<ScheduledEntry, 'matchday'> {
  readonly matchday: number | null;
}

export const BLANK_DRAFT: ScheduledDraft = {
  matchday: 1,
  teamIds: ['', ''],
  date: '',
  time: '21:00',
};

/** La saisie d'un match à venir, pour le corriger. */
export const draftOf = ({ matchday, startsAt, teams: [a, b] }: ScheduledMatch): ScheduledDraft => ({
  matchday,
  teamIds: [a.id, b.id],
  ...parisTime(startsAt),
});
