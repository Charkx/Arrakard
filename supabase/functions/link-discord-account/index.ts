// Lier une carte à un compte Discord (ADR 0034), puis supprimer la photo d'un compte sans carte (ADR 0075).
import { edgeLinkDiscordAccountHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeLinkDiscordAccountHandler(Deno.env.toObject()));
