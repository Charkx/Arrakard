-- S'inscrire à une édition (ticket #53, ADR 0054).
--
-- Les inscriptions ne s'écrivent plus directement : le serveur vérifie la date,
-- la saison et la capacité, par les commandes `register` et `unregister`.
drop policy "s'inscrire soi-même" on registrations;
drop policy "modifier son inscription" on registrations;
drop policy "annuler son inscription" on registrations;
revoke insert, update, delete on registrations from anon, authenticated;
revoke insert (organization_id, edition_id, discord_user_id, pseudo, role, secondary_role, rank, opgg, alt_riot_id, speaks_english),
       update (pseudo, role, secondary_role, rank, opgg, alt_riot_id, speaks_english)
  on registrations from authenticated;

-- Elles ne se lisent plus directement non plus : l'identifiant d'une ligne et
-- son pseudo permettraient de rapprocher un compte Discord d'une carte.
drop policy "lecture publique" on registrations;
revoke select on registrations from anon, authenticated;
revoke select (id, organization_id, edition_id, pseudo, role, secondary_role, rank, opgg, alt_riot_id, speaks_english, created_at)
  on registrations from anon, authenticated;

-- Les inscrits des éditions publiques : la carte liée à leur compte, ou leur nom
-- Discord s'ils n'en ont pas, jamais les deux. Le lien est privé (ADR 0034) :
-- la fonction le lit avec les droits de son propriétaire et ne le rend pas.
create function public_registrations()
returns table (organization_id uuid, edition_id uuid, role text, player_id uuid, pseudo text)
language sql stable security definer set search_path = '' as $$
  select r.organization_id, r.edition_id, r.role, p.id,
         case when p.id is null then r.pseudo end
  from public.registrations r
  join public.editions e on e.id = r.edition_id and e.archived_at is null
  left join public.players p
    on p.organization_id = r.organization_id
   and p.discord_user_id = r.discord_user_id
   and p.merged_into is null
   and not p.archived;
$$;
revoke execute on function public_registrations() from public;
grant execute on function public_registrations() to anon, authenticated;

-- Une ligne par inscrit, pour la page de l'édition (ADR 0019) : son nom, le rôle
-- qu'il souhaite, son équipe actuelle et sa note de la saison active.
create view edition_registrations_view with (security_invoker = true) as
select
  r.organization_id,
  r.edition_id,
  r.role,
  r.player_id,
  coalesce(p.nickname, r.pseudo) as nickname,
  rating.rating,
  rating.tier,
  t.tag as team_tag
from public_registrations() r
left join players p on p.id = r.player_id
left join seasons s on s.organization_id = r.organization_id and s.status = 'open'
left join player_season_ratings rating on rating.season_id = s.id and rating.player_id = r.player_id
left join team_memberships m on m.player_id = r.player_id and m.left_on is null
left join teams t on t.id = m.team_id;
revoke all on edition_registrations_view from anon, authenticated;
grant select on edition_registrations_view to anon, authenticated;

-- « Suis-je inscrit ? » : le rôle souhaité par l'utilisateur connecté, ou aucune
-- ligne. La fonction le reconnaît elle-même, comme `my_card` (ADR 0053).
create function my_registration(edition uuid)
returns table (role text)
language sql stable security definer set search_path = '' as $$
  select r.role from public.registrations r
  where r.edition_id = edition and r.discord_user_id = public.auth_discord_user_id();
$$;
revoke execute on function my_registration(uuid) from public, anon;
grant execute on function my_registration(uuid) to authenticated;

-- La page d'une édition lit l'état de sa saison : close, elle ne reçoit plus d'inscription.
create or replace view edition_page_view with (security_invoker = true) as
select
  e.organization_id,
  e.id as edition_id,
  e.name,
  e.type,
  e.date,
  e.display_number,
  e.location,
  e.url,
  e.description,
  e.arrakis_won,
  e.season_id,
  s.name as season_name,
  mvp.nickname as event_mvp_nickname,
  (select count(*)::int from matches m where m.edition_id = e.id) as match_count,
  e.closed_at,
  exists (select 1 from matches m where m.edition_id = e.id and m.is_final) as has_final,
  e.subtitle,
  e.banner_pattern,
  e.streamed,
  e.capacity,
  s.status as season_status
from editions e
left join seasons s on s.id = e.season_id
left join players mvp on mvp.id = e.event_mvp_player_id;

-- L'inscription d'un membre entre au journal, mais ne modifie pas l'édition : elle
-- ne doit pas paraître à un admin comme la modification d'un autre admin.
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
    and c.command not in ('register', 'unregister')
    and (c.input ->> 'editionId' = edition::text or c.outcome ->> 'editionId' = edition::text)
  order by c.created_at desc
  limit 1;
end;
$$;
