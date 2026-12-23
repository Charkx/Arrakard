// Supprimer un match, en brouillon ou publié (ADR 0049), par la chaîne commune des commandes (ADR 0023).
import { deleteMatch } from '../../../backend/src/application/index.ts';
import { deleteMatchRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(deleteMatch, deleteMatchRequest, Deno.env.toObject()));
