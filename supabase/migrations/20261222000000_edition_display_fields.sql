-- Ce que la page d'une édition affiche en plus (ticket #80, plan de la maquette
-- V2, P14) : un sous-titre, un motif de bannière, la diffusion sur Twitch et une
-- capacité. Le lieu existe déjà. Ce sont des faits saisis par l'admin, en un
-- seul texte (écart E13, ADR 0018) ; tous facultatifs, si bien qu'une édition
-- déjà en base reste valide sans eux.
--
-- Sans motif choisi, la page déduit celui du type (`bannerPatternOf`, dans le
-- domaine) : le motif déduit ne s'enregistre pas.
alter table editions
  add column subtitle       text,
  add column banner_pattern text check (banner_pattern in (
                              'dunes', 'waves', 'storm', 'moon', 'snow', 'city', 'hexagons', 'ice')),
  add column streamed       boolean not null default false,
  -- Le nombre maximal d'inscriptions (glossaire, écart E17), borné comme le contrat.
  add column capacity       int check (capacity between 1 and 10000);

-- Quatre colonnes, à la fin : les colonnes existantes ne bougent pas.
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
  e.capacity
from editions e
left join seasons s on s.id = e.season_id
left join players mvp on mvp.id = e.event_mvp_player_id;
