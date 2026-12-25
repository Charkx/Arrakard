// Corriger un match à venir (ADR 0062), par la chaîne commune des commandes (ADR 0023).
import { correctScheduledMatch } from '../../../backend/src/application/index.ts';
import { correctScheduledMatchRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(
  edgeCommandHandler(correctScheduledMatch, correctScheduledMatchRequest, Deno.env.toObject()),
);
