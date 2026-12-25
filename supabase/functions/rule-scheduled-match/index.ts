// Trancher un match à venir : annulé, forfait, ou de nouveau à jouer (ADR 0064), par la chaîne
// commune des commandes (ADR 0023).
import { ruleScheduledMatch } from '../../../backend/src/application/index.ts';
import { ruleScheduledMatchRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(ruleScheduledMatch, ruleScheduledMatchRequest, Deno.env.toObject()));
