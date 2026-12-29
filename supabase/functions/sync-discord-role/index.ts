// À chaque connexion : l'adhésion d'après le rôle Discord (ADR 0030), puis la photo (ADR 0075).
import { edgeSyncDiscordRoleHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeSyncDiscordRoleHandler(Deno.env.toObject()));
