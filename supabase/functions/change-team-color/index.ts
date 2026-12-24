// Changer la couleur d’une équipe (ticket #83), par la chaîne commune des commandes (ADR 0023).
import { changeTeamColor } from '../../../backend/src/application/index.ts';
import { changeTeamColorRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(changeTeamColor, changeTeamColorRequest, Deno.env.toObject()));
