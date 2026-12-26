import { teamKnownAs } from '../../domain/index.ts';
import type { Command } from '../command.ts';
import { teamTextTaken, type NewTeam } from '../teams.ts';

export type CreateTeamInput = NewTeam;

export interface CreateTeamOutcome {
  readonly teamId: string;
}

/**
 * Crée une équipe, sans joueur : ses joueurs y arrivent par des transferts. Son tag et son nom
 * ne désignent aucune autre équipe, même par un ancien nom (ADR 0068).
 */
export const createTeam: Command<CreateTeamInput, CreateTeamOutcome> = {
  name: 'createTeam',
  async run({ teams }, { organizationId }, team) {
    const others = await teams.all(organizationId);
    for (const text of [team.tag, team.name]) {
      const taken = teamKnownAs(others, text);
      if (taken) throw teamTextTaken(text, taken);
    }
    return { teamId: await teams.create(organizationId, team) };
  },
};
