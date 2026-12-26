// Renommer un joueur (ticket #234, ADR 0004), par la chaîne commune des commandes (ADR 0023).
import { renamePlayer } from '../../../backend/src/application/index.ts';
import { renamePlayerRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(renamePlayer, renamePlayerRequest, Deno.env.toObject()));
