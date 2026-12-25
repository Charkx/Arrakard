// Simuler une formule sans rien écrire, réservé aux admins (ADR 0042, ADR 0060).
import { edgeSimulateRulesHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeSimulateRulesHandler(Deno.env.toObject()));
