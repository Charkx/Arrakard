// S'inscrire à une édition à venir, ou y changer de rôle (ADR 0054), par la chaîne commune des commandes (ADR 0023).
import { register } from '../../../backend/src/application/index.ts';
import { registerRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(register, registerRequest, Deno.env.toObject()));
