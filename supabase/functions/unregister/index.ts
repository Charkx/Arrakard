// Annuler sa propre inscription à une édition à venir (ADR 0054), par la chaîne commune des commandes (ADR 0023).
import { unregister } from '../../../backend/src/application/index.ts';
import { unregisterRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(unregister, unregisterRequest, Deno.env.toObject()));
