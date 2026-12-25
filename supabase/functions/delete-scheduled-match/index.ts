// Supprimer un match à venir (ADR 0062), par la chaîne commune des commandes (ADR 0023).
import { deleteScheduledMatch } from '../../../backend/src/application/index.ts';
import { deleteScheduledMatchRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(
  edgeCommandHandler(deleteScheduledMatch, deleteScheduledMatchRequest, Deno.env.toObject()),
);
