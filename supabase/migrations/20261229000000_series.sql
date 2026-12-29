-- Les séries (ticket #282, ADR 0074) : plusieurs manches entre les deux mêmes équipes. Un fait :
-- ce que l'admin a dit de la série. Son score, son vainqueur et sa fin se lisent dans ses manches.
-- Les anciens matchs n'en reçoivent aucune : le domaine les regroupe à la lecture (`toSeries`).
create table series (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  edition_id      uuid not null,
  -- Son tour dans la phase finale ; null en dehors.
  round           text check (round in ('winnerSemifinal', 'loserRound', 'winnerFinal', 'loserFinal', 'grandFinal')),
  matchday        int check (matchday between 1 and 99),
  best_of         smallint not null check (best_of in (1, 3, 5)),
  check (round is null or matchday is null),
  -- Cible de la clé de `matches` : une manche et sa série sont dans la même édition.
  unique (organization_id, edition_id, id),
  foreign key (organization_id, edition_id) references editions (organization_id, id) on delete cascade
);

alter table matches add column series_id uuid;
alter table matches add constraint matches_series_fkey
  foreign key (organization_id, edition_id, series_id) references series (organization_id, edition_id, id);
create index matches_series_idx on matches (series_id);

alter table series enable row level security;
revoke all on series from anon, authenticated;
grant select on series to anon, authenticated;
-- Une série dont aucune manche n'est publiée annoncerait un brouillon (ADR 0012).
create policy "lecture des séries publiées" on series for select using (
  exists (select 1 from matches m where m.series_id = series.id and not m.draft)
);

-- Les vues publiques d'un match donnent sa série, à la fin de leurs colonnes. La journée est celle
-- de la série, sinon celle que la v1 a écrite, sinon celle du match à venir qu'il a joué.
create or replace view edition_matches_view with (security_invoker = true) as
select
  m.organization_id,
  m.edition_id,
  m.id as match_id,
  m.match_number,
  coalesce(se.matchday, m.matchday, s.matchday) as matchday,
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
  f.assists,
  m.series_id,
  se.round,
  se.best_of
from matches m
join editions e on e.id = m.edition_id
join performances f on f.match_id = m.id
join players p on p.id = f.player_id
left join players mvp on mvp.id = m.mvp_player_id
left join series se on se.id = m.series_id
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
  coalesce(se.matchday, m.matchday, s.matchday) as matchday,
  m.is_final,
  w.winner_team,
  mvp.nickname as mvp_nickname,
  e.id as edition_id,
  e.name as edition_name,
  e.date as edition_date,
  e.season_id,
  a.team as team_a,
  b.team as team_b,
  lower(btrim(w.winner_team)) = lower(btrim(own.team)) as won,
  m.series_id,
  se.round,
  se.best_of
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
left join series se on se.id = m.series_id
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
  coalesce(se.matchday, m.matchday, s.matchday) as matchday,
  m.duration_seconds,
  current_team_text(f.organization_id, e.type, f.team) as team,
  f.role,
  f.champion,
  f.result,
  f.kills,
  f.deaths,
  f.assists,
  f.gold,
  m.series_id,
  se.round,
  se.best_of
from performances f
join players p on p.id = f.player_id
join matches m on m.id = f.match_id
join editions e on e.id = m.edition_id
left join series se on se.id = m.series_id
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
    max(coalesce(se.matchday, x.matchday, s.matchday)) as last_matchday
  from matches x
  left join series se on se.id = x.series_id
  left join scheduled_match_results r on r.match_id = x.id
  left join scheduled_matches s on s.id = r.scheduled_match_id
  where x.organization_id = e.organization_id and x.edition_id = e.id
) m on true;

-- L'espace admin lit la série de chaque match, en brouillon ou publié. Une fonction ne change pas
-- de colonnes : on la supprime et on la recrée, avec les mêmes droits.
drop function admin_edition_matches(uuid, uuid);
create function admin_edition_matches(org uuid, edition uuid)
returns table (
  match_id         uuid,
  match_number     int,
  draft            boolean,
  is_final         boolean,
  duration_seconds int,
  winner_team      text,
  performances     json,
  matchday         int,
  series_id        uuid,
  round            text,
  best_of          smallint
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
     from public.performances p where p.match_id = m.id),
    coalesce(se.matchday, m.matchday), m.series_id, se.round, se.best_of
  from public.matches m
  left join public.series se on se.id = m.series_id
  where m.organization_id = org and m.edition_id = edition
  order by m.match_number;
end;
$$;

revoke execute on function admin_edition_matches(uuid, uuid) from public, anon;
grant execute on function admin_edition_matches(uuid, uuid) to authenticated;
