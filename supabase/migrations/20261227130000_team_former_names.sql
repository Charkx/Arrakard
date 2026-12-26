-- Renommer une équipe (ticket #236, ADR 0068). Un match écrit ses équipes en texte : une équipe
-- retient les tags et les noms qu'elle a portés, et un match garde le sien. Les droits de la table
-- suffisent : tous lisent ces colonnes, seul le serveur les écrit (`renameTeam`).
alter table teams
  add column former_tags text[] not null default '{}',
  add column former_names text[] not null default '{}';

-- Le texte d'une équipe dans un match, comme si elle s'était toujours appelée ainsi. La même règle
-- que `currentTeamText` du domaine ; les mêmes cas de test vérifient les deux. Seules une ligue et
-- un tournoi opposent des équipes permanentes (`teamsAreRosters`).
create function current_team_text(org uuid, edition_type text, team text) returns text
language sql stable set search_path = '' as $$
  select case
    when edition_type not in ('league_div1', 'league_div2', 'tournament') then team
    else coalesce(
      (select team from public.teams t
       where t.organization_id = org and lower(btrim(t.tag)) = lower(btrim(team)) limit 1),
      (select t.tag from public.teams t
       where t.organization_id = org
         and exists (select 1 from unnest(t.former_tags) as f (tag) where lower(btrim(f.tag)) = lower(btrim(team)))
       order by t.id limit 1),
      (select t.name from public.teams t
       where t.organization_id = org
         and exists (select 1 from unnest(t.former_names) as f (name) where lower(btrim(f.name)) = lower(btrim(team)))
       order by t.id limit 1),
      team)
  end;
$$;

revoke execute on function current_team_text(uuid, text, text) from public;
grant execute on function current_team_text(uuid, text, text) to anon, authenticated;

-- Les vues publiques qui montrent l'équipe d'un match, avec son texte actuel. Leurs colonnes ne
-- changent pas.
create or replace view edition_matches_view with (security_invoker = true) as
select
  m.organization_id,
  m.edition_id,
  m.id as match_id,
  m.match_number,
  coalesce(m.matchday, s.matchday) as matchday,
  m.is_final,
  m.duration_seconds,
  current_team_text(m.organization_id, e.type, m.winner_team) as winner_team,
  mvp.nickname as mvp_nickname,
  f.line,
  f.side,
  f.player_id,
  p.nickname,
  current_team_text(m.organization_id, e.type, f.team) as team,
  f.role,
  f.champion,
  f.result,
  f.kills,
  f.deaths,
  f.assists
from matches m
join editions e on e.id = m.edition_id
join performances f on f.match_id = m.id
join players p on p.id = f.player_id
left join players mvp on mvp.id = m.mvp_player_id
left join scheduled_match_results r on r.match_id = m.id
left join scheduled_matches s on s.id = r.scheduled_match_id;

create or replace view team_matches_view with (security_invoker = true) as
with sides as (
  select f.organization_id, f.match_id, f.side,
    current_team_text(f.organization_id, e.type, min(f.team)) as team
  from performances f
  join matches m on m.id = f.match_id
  join editions e on e.id = m.edition_id
  group by f.organization_id, f.match_id, f.side, e.type
)
select
  m.organization_id,
  t.id as team_id,
  m.id as match_id,
  m.match_number,
  coalesce(m.matchday, s.matchday) as matchday,
  m.is_final,
  w.winner_team,
  mvp.nickname as mvp_nickname,
  e.id as edition_id,
  e.name as edition_name,
  e.date as edition_date,
  e.season_id,
  a.team as team_a,
  b.team as team_b,
  lower(btrim(w.winner_team)) = lower(btrim(own.team)) as won
from sides own
join matches m on m.id = own.match_id and not m.draft
join editions e on e.id = m.edition_id
  and e.archived_at is null
  and e.type in ('league_div1', 'league_div2', 'tournament')
cross join lateral (
  select current_team_text(m.organization_id, e.type, m.winner_team) as winner_team
) w
join sides a on a.match_id = m.id and a.side = 'A'
join sides b on b.match_id = m.id and b.side = 'B'
join lateral (
  select x.id
  from teams x
  where x.organization_id = m.organization_id
    and lower(btrim(own.team)) in (lower(x.tag), lower(btrim(x.name)))
  order by lower(x.tag) = lower(btrim(own.team)) desc, x.archived_at is not null, x.id
  limit 1
) t on true
left join players mvp on mvp.id = m.mvp_player_id
left join scheduled_match_results r on r.match_id = m.id
left join scheduled_matches s on s.id = r.scheduled_match_id;

create or replace view editions_view with (security_invoker = true) as
select
  e.organization_id,
  e.id as edition_id,
  e.name,
  e.type,
  e.date,
  e.subtitle,
  e.location,
  e.banner_pattern,
  e.streamed,
  e.closed_at,
  coalesce(m.has_results, false) as has_published_results,
  coalesce(m.has_final, false) as has_published_final,
  coalesce(m.final_games, '[]'::jsonb) as final_games,
  e.arrakis_won,
  mvp.nickname as event_mvp_nickname,
  m.last_matchday,
  e.start_time
from editions e
left join players mvp on mvp.organization_id = e.organization_id and mvp.id = e.event_mvp_player_id
left join lateral (
  select
    count(*) > 0 as has_results,
    bool_or(x.is_final) as has_final,
    jsonb_agg(
      jsonb_build_object('match_number', x.match_number, 'winner_team',
        current_team_text(x.organization_id, e.type, x.winner_team))
      order by x.match_number
    ) filter (where x.is_final) as final_games,
    max(coalesce(x.matchday, s.matchday)) as last_matchday
  from matches x
  left join scheduled_match_results r on r.match_id = x.id
  left join scheduled_matches s on s.id = r.scheduled_match_id
  where x.organization_id = e.organization_id and x.edition_id = e.id
) m on true;

create or replace view player_matches_view with (security_invoker = true) as
select
  f.organization_id,
  f.player_id,
  p.nickname,
  e.id as edition_id,
  e.name as edition_name,
  e.type as edition_type,
  e.date as edition_date,
  e.season_id,
  m.id as match_id,
  m.match_number,
  coalesce(m.matchday, s.matchday) as matchday,
  m.duration_seconds,
  current_team_text(f.organization_id, e.type, f.team) as team,
  f.role,
  f.champion,
  f.result,
  f.kills,
  f.deaths,
  f.assists,
  f.gold
from performances f
join players p on p.id = f.player_id
join matches m on m.id = f.match_id
join editions e on e.id = m.edition_id
left join scheduled_match_results r on r.match_id = m.id
left join scheduled_matches s on s.id = r.scheduled_match_id;

-- Les équipes d'un joueur (titre « Nomade ») : l'ancien et le nouveau tag d'une équipe n'en font
-- qu'une, comme l'ancien et le nouveau nom. Son tag et son nom restent deux textes, comme avant.
create or replace view player_card_view with (security_invoker = true) as
select
  p.organization_id,
  p.id as player_id,
  c.title,
  c.background,
  c.main_riot_id,
  t.games,
  t.wins,
  t.kills,
  t.deaths,
  t.assists,
  t.roles,
  t.teams,
  (select count(*)::int from editions e
   where e.organization_id = p.organization_id and e.event_mvp_player_id = p.id
     and e.archived_at is null) as event_mvps,
  r.rating,
  r.impact,
  r.consistency,
  r.clutch
from players p
left join card_customizations c on c.player_id = p.id
left join seasons s on s.organization_id = p.organization_id and s.status = 'open'
left join player_season_ratings r on r.season_id = s.id and r.player_id = p.id
cross join lateral (
  select
    count(*)::int as games,
    (count(*) filter (where f.result = 'win'))::int as wins,
    coalesce(sum(f.kills), 0)::int as kills,
    coalesce(sum(f.deaths), 0)::int as deaths,
    coalesce(sum(f.assists), 0)::int as assists,
    coalesce(array_agg(distinct f.role), '{}') as roles,
    coalesce(array_agg(distinct current_team_text(f.organization_id, e.type, f.team)), '{}') as teams
  from performances f
  join matches m on m.id = f.match_id
  join editions e on e.id = m.edition_id
  where f.organization_id = p.organization_id and f.player_id = p.id and not m.draft
) t
where p.merged_into is null and not p.archived;
