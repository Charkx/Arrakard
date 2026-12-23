-- Corriger ou supprimer un match depuis l'espace admin (ADR 0049, ticket #48).

-- Tous les matchs d'une édition, publiés ou en brouillon, avec leur feuille :
-- l'admin les liste, et ouvre l'un d'eux déjà rempli. Le public ne voit pas les
-- brouillons (ADR 0028) : une fonction aux droits de son propriétaire, réservée
-- aux admins de l'organisation, comme `admin_draft_matches`.
create function admin_edition_matches(org uuid, edition uuid)
returns table (
  match_id         uuid,
  match_number     int,
  draft            boolean,
  is_final         boolean,
  duration_seconds int,
  winner_team      text,
  performances     json
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_admin(org) then
    raise exception 'Réservé aux admins de l’organisation.' using errcode = '42501';
  end if;
  return query
  select
    m.id, m.match_number, m.draft, m.is_final, m.duration_seconds, m.winner_team,
    (select coalesce(json_agg(json_build_object(
              'line', p.line, 'side', p.side, 'player_id', p.player_id, 'team', p.team,
              'role', p.role, 'champion', p.champion, 'result', p.result,
              'kills', p.kills, 'deaths', p.deaths, 'assists', p.assists, 'gold', p.gold
            ) order by p.line, p.side), '[]')
     from public.performances p where p.match_id = m.id)
  from public.matches m
  where m.organization_id = org and m.edition_id = edition
  order by m.match_number;
end;
$$;

revoke execute on function admin_edition_matches(uuid, uuid) from public, anon;
grant execute on function admin_edition_matches(uuid, uuid) to authenticated;

-- Une publication dont tous les matchs ont été supprimés garde sa page, qui le
-- dit : `emptied`, ajouté à la fin des colonnes.
create or replace view recap_view with (security_invoker = true) as
select
  r.organization_id,
  r.publication_id,
  pub.published_at,
  r.edition_id,
  e.name as edition_name,
  r.winner_team,
  r.event_mvp_player_id,
  mvp.nickname as event_mvp_nickname,
  r.tier_change_count,
  r.newcomer_count,
  not exists (select 1 from matches m where m.id = any(pub.match_ids)) as emptied
from publication_recaps r
join publications pub on pub.id = r.publication_id
join editions e on e.id = r.edition_id
left join players mvp on mvp.id = r.event_mvp_player_id;
