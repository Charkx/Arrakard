// Saisir un match à venir (ADR 0062), par la chaîne commune des commandes (ADR 0023).
import { scheduleMatch } from '../../../backend/src/application/index.ts';
import { scheduleMatchRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(scheduleMatch, scheduleMatchRequest, Deno.env.toObject()));
