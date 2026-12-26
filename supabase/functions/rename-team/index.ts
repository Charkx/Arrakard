// Renommer une équipe (ticket #236, ADR 0068), par la chaîne commune des commandes (ADR 0023).
import { renameTeam } from '../../../backend/src/application/index.ts';
import { renameTeamRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(renameTeam, renameTeamRequest, Deno.env.toObject()));
