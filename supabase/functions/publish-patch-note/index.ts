// Publier une note de patch (ticket #88), par la chaîne commune des commandes (ADR 0023).
import { publishPatchNote } from '../../../backend/src/application/index.ts';
import { publishPatchNoteRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(publishPatchNote, publishPatchNoteRequest, Deno.env.toObject()));
