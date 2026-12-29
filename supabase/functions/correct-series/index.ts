// Corriger le tour, la journée et le format d'une série (ADR 0074), par la chaîne commune des commandes (ADR 0023).
import { correctSeries } from '../../../backend/src/application/index.ts';
import { correctSeriesRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(correctSeries, correctSeriesRequest, Deno.env.toObject()));
