// Changer les divisions d’une équipe (ticket #235), par la chaîne commune des commandes (ADR 0023).
import { changeTeamDivisions } from '../../../backend/src/application/index.ts';
import { changeTeamDivisionsRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(
  edgeCommandHandler(changeTeamDivisions, changeTeamDivisionsRequest, Deno.env.toObject()),
);
