// Changer ou retirer le MVP de soirée sans publier (ADR 0050), par la chaîne commune des commandes (ADR 0023).
import { changeEventMvp } from '../../../backend/src/application/index.ts';
import { changeEventMvpRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(changeEventMvp, changeEventMvpRequest, Deno.env.toObject()));
