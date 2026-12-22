// Lire l'aperçu d'une publication, réservé aux admins (ADR 0012, ADR 0042).
import { edgePreviewPublicationHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgePreviewPublicationHandler(Deno.env.toObject()));
