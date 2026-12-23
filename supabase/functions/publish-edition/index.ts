// Publier les brouillons d'une édition (ADR 0012), puis l'annoncer sur Discord (ADR 0046).
import { edgePublishEditionHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgePublishEditionHandler(Deno.env.toObject()));
