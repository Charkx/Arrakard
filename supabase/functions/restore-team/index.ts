// Restaurer une équipe archivée (ticket #235), par la chaîne commune des commandes (ADR 0023).
import { restoreTeam } from '../../../backend/src/application/index.ts';
import { restoreTeamRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(restoreTeam, restoreTeamRequest, Deno.env.toObject()));
