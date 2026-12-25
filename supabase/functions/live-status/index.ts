// Dire quelles chaînes suivies sont en direct (ticket #124), sans connexion (ADR 0059).
import { edgeLiveStatusHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeLiveStatusHandler(Deno.env.toObject()));
