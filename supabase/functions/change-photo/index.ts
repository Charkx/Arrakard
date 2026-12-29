// Retirer sa photo Discord du site, ou la remettre (ADR 0075).
import { edgeChangePhotoHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeChangePhotoHandler(Deno.env.toObject()));
