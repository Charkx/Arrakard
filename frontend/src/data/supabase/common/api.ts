import type { PostgrestClient } from '@supabase/postgrest-js';

/** L'organisation que le site affiche (ADR 0008). Toute lecture se limite à elle. */
export async function organizationId(client: PostgrestClient, slug: string): Promise<string> {
  const organization = await client
    .from('organizations')
    .select('id')
    .eq('slug', slug)
    .maybeSingle<{ id: string }>();
  if (organization.error) throw organization.error;
  if (!organization.data) throw new Error(`Organisation « ${slug} » introuvable.`);
  return organization.data.id;
}

// Un identifiant (joueur, édition, publication) est un UUID : une adresse mal formée ne va pas jusqu'à la base.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Le code de l'API pour une vue que la base n'a pas. */
export const UNKNOWN_VIEW = 'PGRST205';

/** Le code de Postgres pour une colonne que la base n'a pas. */
export const UNKNOWN_COLUMN = '42703';

/** Le code de l'API pour une fonction que la base n'a pas. */
export const UNKNOWN_FUNCTION = 'PGRST202';
