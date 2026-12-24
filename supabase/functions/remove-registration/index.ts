// Retirer un inscrit d'une édition (ADR 0054), par la chaîne commune des commandes (ADR 0023).
import { removeRegistration } from '../../../backend/src/application/index.ts';
import { removeRegistrationRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(removeRegistration, removeRegistrationRequest, Deno.env.toObject()));
