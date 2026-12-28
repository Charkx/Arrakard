-- ════════════════════════════════════════════════════════════════════════════
-- Les champions de la carte (ADR 0071, ticket #303) : le recalcul les range avec
-- la note de saison, chacun sous son nom officiel.
--
-- La vue les comptait sur les noms écrits en base : « Kai'sa » et « Kai'Sa » y
-- faisaient deux champions. Elle le fait encore pour une note sans cette liste,
-- donc jusqu'au prochain recalcul.
-- ════════════════════════════════════════════════════════════════════════════
alter table player_season_ratings add column top_champions text[];

create or replace view player_profile_view with (security_invoker = true) as
select
  p.organization_id,
  p.id as player_id,
  p.nickname,
  p.archived,
  t.tag as team_tag,
  t.name as team_name,
  coalesce(t.divisions, '{}') as divisions,
  s.id as season_id,
  s.name as season_name,
  r.dominant_role,
  r.rating,
  r.impact,
  r.consistency,
  r.clutch,
  r.tier,
  r.games,
  r.wins,
  r.losses,
  r.winrate,
  r.kda,
  r.recent_form,
  r.previous_rating,
  (select count(*)::int
   from player_edition_history h join editions e on e.id = h.edition_id
   where h.player_id = p.id and e.season_id = s.id) as editions_played,
  coalesce(
    r.top_champions,
    (select array_agg(c.champion order by c.games desc, c.champion)
     from (
       select f.champion, count(*) as games
       from performances f
       join matches m on m.id = f.match_id
       join editions e on e.id = m.edition_id
       where f.player_id = p.id and e.season_id = s.id
       group by f.champion
       order by count(*) desc, f.champion
       limit 3
     ) c),
    '{}'
  ) as top_champions,
  r.breakdown
from players p
left join seasons s on s.organization_id = p.organization_id and s.status = 'open'
left join player_season_ratings r on r.player_id = p.id and r.season_id = s.id
left join team_memberships ms on ms.player_id = p.id and ms.left_on is null
left join teams t on t.id = ms.team_id
where p.merged_into is null;
