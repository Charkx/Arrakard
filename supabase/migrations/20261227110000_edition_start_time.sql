-- L'heure de début d'une édition (ticket #227, ADR 0067) : l'heure de Paris, telle que l'admin
-- la saisit, à côté de la date. Facultative ; ni le statut, ni les inscriptions, ni les notes
-- n'en dépendent. Les droits de la table suffisent : tous la lisent, seul le serveur l'écrit.
alter table editions add column start_time time;

-- Une colonne à la fin de chaque vue : les colonnes existantes ne bougent pas.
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
  s.status as season_status,
  e.scoring,
  e.start_time
from editions e
left join seasons s on s.id = e.season_id
left join players mvp on mvp.id = e.event_mvp_player_id;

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
      jsonb_build_object('match_number', x.match_number, 'winner_team', x.winner_team)
      order by x.match_number
    ) filter (where x.is_final) as final_games,
    max(coalesce(x.matchday, s.matchday)) as last_matchday
  from matches x
  left join scheduled_match_results r on r.match_id = x.id
  left join scheduled_matches s on s.id = r.scheduled_match_id
  where x.organization_id = e.organization_id and x.edition_id = e.id
) m on true;
