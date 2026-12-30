-- Les badges d'une carte (ADR 0078, ticket #286) : les badges choisis deviennent publics, et chaque
-- badge gagné dit sa saison. Les règles restent dans le domaine (`shownBadges`), que le site et le
-- serveur appliquent aux mêmes lignes. Deux colonnes de plus, à la fin de deux vues : rien d'autre
-- ne change.

-- ─── Les badges choisis se lisent ───────────────────────────────────────────
grant select (selected_badges) on card_customizations to anon, authenticated;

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
  r.clutch,
  coalesce(c.selected_badges, '{}') as selected_badges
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

-- ─── La saison d'un badge ───────────────────────────────────────────────────
-- Sans choix, une carte montre les badges de sa saison ; vide hors saison.
create or replace view player_badges_view with (security_invoker = true) as
select
  b.organization_id,
  b.player_id,
  b.kind,
  b.count,
  b.edition_id,
  e.name as edition_name,
  e.type as edition_type,
  e.date as edition_date,
  e.closed_at,
  exists (select 1 from matches m where m.edition_id = e.id and not m.draft)
    as has_published_results,
  exists (select 1 from matches m where m.edition_id = e.id and not m.draft and m.is_final)
    as has_published_final,
  e.season_id
from player_badges b
join editions e on e.id = b.edition_id;
