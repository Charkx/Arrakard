-- Un admin voit les inscrits d'une édition et peut en retirer un (ticket #120,
-- ADR 0031 et 0054).
--
-- Retirer un inscrit demande l'identifiant de son inscription, que la liste
-- publique ne rend pas et ne doit pas rendre. Une fonction aux droits de son
-- propriétaire le donne aux admins de l'organisation, comme `admin_editions`.
-- Comme la liste publique, elle montre la carte liée au compte, ou le nom
-- Discord sans carte, jamais les deux : le lien reste privé (ADR 0034).
create function admin_registrations(org uuid, edition uuid)
returns table (
  registration_id uuid,
  role            text,
  player_id       uuid,
  nickname        text,
  rating          int,
  tier            text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_admin(org) then
    raise exception 'Réservé aux admins de l’organisation.' using errcode = '42501';
  end if;
  -- La même jointure que `public_registrations` (20261224100000_registration.sql) :
  -- les deux listes doivent nommer un inscrit de la même façon. Changer l'une, c'est changer l'autre.
  return query
  select r.id, r.role, p.id, coalesce(p.nickname, r.pseudo), rating.rating, rating.tier
  from public.registrations r
  left join public.players p
    on p.organization_id = r.organization_id
   and p.discord_user_id = r.discord_user_id
   and p.merged_into is null
   and not p.archived
  left join public.seasons s on s.organization_id = r.organization_id and s.status = 'open'
  left join public.player_season_ratings rating
    on rating.season_id = s.id and rating.player_id = p.id
  where r.organization_id = org and r.edition_id = edition;
end;
$$;

revoke execute on function admin_registrations(uuid, uuid) from public, anon;
grant execute on function admin_registrations(uuid, uuid) to authenticated;

-- Retirer un inscrit ne modifie ni l'édition ni ses brouillons, et cette lecture
-- ne rend que la dernière commande : la compter cacherait la saisie d'un autre
-- admin, que le bandeau doit signaler.
create or replace function admin_last_edition_change(org uuid, edition uuid)
returns table (
  by_me      boolean,
  admin_name text,
  changed_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_admin(org) then
    raise exception 'Réservé aux admins de l’organisation.' using errcode = '42501';
  end if;
  return query
  select
    c.actor_user_id = auth.uid(),
    (select p.nickname
       from auth.identities i
       join public.players p
         on p.organization_id = org
        and p.discord_user_id = coalesce(i.identity_data ->> 'provider_id', i.identity_data ->> 'sub')
      where i.user_id = c.actor_user_id and i.provider = 'discord'
      limit 1),
    c.created_at
  from public.command_log c
  where c.organization_id = org
    and c.command not in ('register', 'unregister', 'removeRegistration')
    and (c.input ->> 'editionId' = edition::text or c.outcome ->> 'editionId' = edition::text)
  order by c.created_at desc
  limit 1;
end;
$$;
