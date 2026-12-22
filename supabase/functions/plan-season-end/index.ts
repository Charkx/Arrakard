// Prévoir la fin d'une saison (écart E18), par la chaîne commune des commandes (ADR 0023).
import { planSeasonEnd } from '../../../backend/src/application/index.ts';
import { planSeasonEndRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(planSeasonEnd, planSeasonEndRequest, Deno.env.toObject()));
