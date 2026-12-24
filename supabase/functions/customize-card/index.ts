// Personnaliser sa carte (ADR 0055), par la chaîne commune des commandes (ADR 0023).
import { customizeCard } from '../../../backend/src/application/index.ts';
import { customizeCardRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(customizeCard, customizeCardRequest, Deno.env.toObject()));
