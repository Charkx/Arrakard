// Donner son logo à une équipe, ou le retirer (ADR 0079).
import { edgeChangeTeamLogoHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeChangeTeamLogoHandler(Deno.env.toObject()));
