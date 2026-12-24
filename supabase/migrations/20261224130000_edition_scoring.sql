-- L'onglet Format d'une édition montre son barème (ticket #109) : la page lit
-- `editions.scoring`, le fait saisi. Vide, l'édition suit le barème officiel, qui
-- n'est écrit que dans le domaine (`OFFICIAL_SCORING`).
--
-- Une colonne, à la fin : les colonnes existantes ne bougent pas.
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
  e.scoring
from editions e
left join seasons s on s.id = e.season_id
left join players mvp on mvp.id = e.event_mvp_player_id;
