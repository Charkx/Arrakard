-- L'or de chaque joueur dans les matchs d'une édition (ticket #282) : une série ouverte le montre.
-- `player_matches_view` le donnait déjà au public. La vue ne change que par sa dernière colonne.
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
  se.best_of,
  f.gold
from matches m
join editions e on e.id = m.edition_id
join performances f on f.match_id = m.id
join players p on p.id = f.player_id
left join players mvp on mvp.id = m.mvp_player_id
left join series se on se.id = m.series_id
left join scheduled_match_results r on r.match_id = m.id
left join scheduled_matches s on s.id = r.scheduled_match_id;
