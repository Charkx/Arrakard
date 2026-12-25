-- Les matchs à venir d'une ligue (ADR 0062, ticket #115) : une affiche, sa journée, son
-- jour et son heure. Un fait saisi par un admin, public tout de suite ; aucune note n'en dépend.
create table scheduled_matches (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  edition_id      uuid not null,
  matchday        int not null check (matchday between 1 and 99),
  team_a_id       uuid not null,
  team_b_id       uuid not null check (team_b_id <> team_a_id),
  -- Le coup d'envoi : un instant. L'heure de Paris est l'affaire du serveur et du site.
  starts_at       timestamptz not null,
  -- L'instant de la saisie, que la correction ne change pas : il distingue le match retour.
  created_at      timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, edition_id) references editions (organization_id, id) on delete cascade,
  foreign key (organization_id, team_a_id) references teams (organization_id, id) on delete cascade,
  foreign key (organization_id, team_b_id) references teams (organization_id, id) on delete cascade
);
create index scheduled_matches_edition on scheduled_matches (organization_id, edition_id);
create index scheduled_matches_team_a on scheduled_matches (organization_id, team_a_id);
create index scheduled_matches_team_b on scheduled_matches (organization_id, team_b_id);

alter table scheduled_matches enable row level security;
revoke all on scheduled_matches from anon, authenticated;
grant select on scheduled_matches to anon, authenticated;
-- Une édition archivée cache ses matchs à venir, comme ses matchs (ADR 0035).
create policy "lecture publique" on scheduled_matches for select using (
  exists (select 1 from editions e where e.id = scheduled_matches.edition_id and e.archived_at is null)
);

-- Quel match publié a joué quel match à venir. Projection : écrite par le seul recalcul
-- (ADR 0003). Les manches d'une finale jouent toutes le même : un match à venir peut avoir
-- plusieurs lignes, un match publié n'en a qu'une.
create table scheduled_match_results (
  organization_id    uuid not null,
  match_id           uuid primary key,
  scheduled_match_id uuid not null,
  foreign key (organization_id, match_id) references matches (organization_id, id) on delete cascade,
  foreign key (organization_id, scheduled_match_id)
    references scheduled_matches (organization_id, id) on delete cascade
);
create index scheduled_match_results_scheduled on scheduled_match_results (organization_id, scheduled_match_id);

alter table scheduled_match_results enable row level security;
revoke all on scheduled_match_results from anon, authenticated;
grant select on scheduled_match_results to anon, authenticated;
create policy "lecture publique" on scheduled_match_results for select using (true);

-- Ce que lisent les pages, avec les droits du visiteur : chaque match à venir d'une ligue,
-- ses deux équipes, et s'il a été joué.
create view scheduled_matches_view with (security_invoker = true) as
select
  s.organization_id,
  s.id as scheduled_match_id,
  s.edition_id,
  s.matchday,
  s.starts_at,
  s.team_a_id,
  a.tag as team_a_tag,
  a.name as team_a_name,
  s.team_b_id,
  b.tag as team_b_tag,
  b.name as team_b_name,
  exists (select 1 from scheduled_match_results r where r.scheduled_match_id = s.id) as played
from scheduled_matches s
join editions e on e.id = s.edition_id and e.type in ('league_div1', 'league_div2')
join teams a on a.id = s.team_a_id
join teams b on b.id = s.team_b_id;

revoke all on scheduled_matches_view from anon, authenticated;
grant select on scheduled_matches_view to anon, authenticated;

-- La journée d'un match, partout la même : la sienne, que seule la v1 a écrite, sinon celle
-- du match à venir qu'il a joué. Les quatre vues qui la montrent gardent leurs colonnes.
create or replace view edition_matches_view with (security_invoker = true) as
select
  m.organization_id,
  m.edition_id,
  m.id as match_id,
  m.match_number,
  coalesce(m.matchday, s.matchday) as matchday,
  m.is_final,
  m.duration_seconds,
  m.winner_team,
  mvp.nickname as mvp_nickname,
  f.line,
  f.side,
  f.player_id,
  p.nickname,
  f.team,
  f.role,
  f.champion,
  f.result,
  f.kills,
  f.deaths,
  f.assists
from matches m
join performances f on f.match_id = m.id
join players p on p.id = f.player_id
left join players mvp on mvp.id = m.mvp_player_id
left join scheduled_match_results r on r.match_id = m.id
left join scheduled_matches s on s.id = r.scheduled_match_id;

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
  f.team,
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

create or replace view team_matches_view with (security_invoker = true) as
with sides as (
  select f.organization_id, f.match_id, f.side, min(f.team) as team
  from performances f
  group by f.organization_id, f.match_id, f.side
)
select
  m.organization_id,
  t.id as team_id,
  m.id as match_id,
  m.match_number,
  coalesce(m.matchday, s.matchday) as matchday,
  m.is_final,
  m.winner_team,
  mvp.nickname as mvp_nickname,
  e.id as edition_id,
  e.name as edition_name,
  e.date as edition_date,
  e.season_id,
  a.team as team_a,
  b.team as team_b,
  lower(btrim(m.winner_team)) = lower(btrim(own.team)) as won
from sides own
join matches m on m.id = own.match_id and not m.draft
join editions e on e.id = m.edition_id
  and e.archived_at is null
  and e.type in ('league_div1', 'league_div2', 'tournament')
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
  m.last_matchday
from editions e
left join players mvp on mvp.organization_id = e.organization_id and mvp.id = e.event_mvp_player_id
left join lateral (
  select
    count(*) > 0 as has_results,
    bool_or(x.is_final) as has_final,
    jsonb_agg(
      jsonb_build_object('match_number', x.match_number, 'winner_team', x.winner_team)
      order by x.match_number
    ) filter (where x.is_final) as final_games,
    max(coalesce(x.matchday, s.matchday)) as last_matchday
  from matches x
  left join scheduled_match_results r on r.match_id = x.id
  left join scheduled_matches s on s.id = r.scheduled_match_id
  where x.organization_id = e.organization_id and x.edition_id = e.id
) m on true;
