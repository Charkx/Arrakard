-- La dernière modification d'une édition (ticket #113, plan de la maquette V2,
-- P26). La vision veut qu'un second admin soit prévenu, jamais écrasé en
-- silence : l'espace admin dit « [un autre admin] a modifié ce brouillon il y
-- a 2 min ».
--
-- Elle se lit dans le journal des commandes (ADR 0009) : la dernière commande
-- dont l'entrée ou le résultat nomme l'édition (`createEdition` ne la connaît
-- qu'en résultat). Le nom de l'admin est celui de la carte de joueur liée à
-- son compte Discord ; sans carte liée, il reste inconnu. Une fonction aux
-- droits de son propriétaire, réservée aux admins de l'organisation, comme
-- `admin_editions` (ADR 0031).

create function admin_last_edition_change(org uuid, edition uuid)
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
    and (c.input ->> 'editionId' = edition::text or c.outcome ->> 'editionId' = edition::text)
  order by c.created_at desc
  limit 1;
end;
$$;

revoke execute on function admin_last_edition_change(uuid, uuid) from public, anon;
grant execute on function admin_last_edition_change(uuid, uuid) to authenticated;
