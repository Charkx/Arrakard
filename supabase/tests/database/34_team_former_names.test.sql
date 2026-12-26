-- Une équipe renommée garde ses matchs (ticket #236, ADR 0068). La règle elle-même,
-- `current_team_text`, se vérifie avec les cas du domaine (`team-texts.test.ts`) ; ici, les vues.
begin;
select plan(10);

insert into organizations (id, slug, name) values ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
-- ARK « Arrakis » est devenue NOV « Nova ».
insert into teams (id, organization_id, tag, name, former_tags, former_names) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'NOV', 'Nova', '{ARK}', '{Arrakis}'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'VNT', 'Vent du Sud', default, default);
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai B');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-12-13', 'normal'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH', 'inhouse', '2026-12-14', 'normal');
-- Trois matchs de ligue, dont la finale : par l'ancien tag, l'ancien nom, puis le tag actuel.
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, is_final, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'ARK', 1800, true, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'VNT', 1800, false, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 3, 'NOV', 1800, true, false),
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'ARK', 1800, true, false);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', m::uuid, 0, side, player::uuid, team, 'TOP', 'Garen', result, 1, 2, 3, 9000
from (values
  ('40000000-0000-0000-0000-000000000001', 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'win'),
  ('40000000-0000-0000-0000-000000000001', 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'loss'),
  ('40000000-0000-0000-0000-000000000002', 'A', '30000000-0000-0000-0000-000000000001', 'Arrakis', 'loss'),
  ('40000000-0000-0000-0000-000000000002', 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'win'),
  ('40000000-0000-0000-0000-000000000003', 'A', '30000000-0000-0000-0000-000000000001', 'NOV', 'win'),
  ('40000000-0000-0000-0000-000000000003', 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'loss'),
  ('40000000-0000-0000-0000-000000000004', 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'win'),
  ('40000000-0000-0000-0000-000000000004', 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'loss')
) as played (m, side, player, team, result);

set local role anon;
select results_eq(
  $$ select match_number, is_final, winner_team, team_a, team_b, won from team_matches_view
     where team_id = '60000000-0000-0000-0000-000000000001' order by match_number $$,
  $$ values (1, true, 'NOV'::text, 'NOV'::text, 'VNT'::text, true), (2, false, 'VNT', 'Nova', 'VNT', false), (3, true, 'NOV', 'NOV', 'VNT', true) $$,
  'l''équipe renommée garde tous ses matchs, ses victoires et sa finale');
select results_eq(
  $$ select match_number, team_a from team_matches_view where team_id = '60000000-0000-0000-0000-000000000002' order by match_number $$,
  $$ values (1, 'NOV'::text), (2, 'Nova'), (3, 'NOV') $$,
  'son adversaire garde les siens, contre l''équipe renommée');
select results_eq(
  $$ select match_number, winner_team, team from edition_matches_view
     where edition_id = '20000000-0000-0000-0000-000000000001' and side = 'A' order by match_number $$,
  $$ values (1, 'NOV'::text, 'NOV'::text), (2, 'VNT', 'Nova'), (3, 'NOV', 'NOV') $$,
  'les matchs d''une ligue portent le nom actuel');
select results_eq(
  $$ select winner_team, team from edition_matches_view
     where edition_id = '20000000-0000-0000-0000-000000000002' and side = 'A' $$,
  $$ values ('ARK'::text, 'ARK'::text) $$,
  'une équipe d''un soir garde son nom');
select results_eq(
  $$ select name, final_games -> 0 ->> 'winner_team' from editions_view order by name $$,
  $$ values ('IH'::text, 'ARK'::text), ('Ligue', 'NOV') $$,
  'la liste des éditions nomme le vainqueur par son nom actuel');
select results_eq(
  $$ select teams from player_card_view where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values (array['ARK', 'NOV', 'Nova']) $$,
  'le parcours d''un joueur ne compte pas l''ancien nom en plus de l''actuel');
select results_eq(
  $$ select edition_type, match_number, team from player_matches_view
     where player_id = '30000000-0000-0000-0000-000000000001' order by edition_type, match_number $$,
  $$ values ('inhouse'::text, 1, 'ARK'::text), ('league_div1', 1, 'NOV'), ('league_div1', 2, 'Nova'), ('league_div1', 3, 'NOV') $$,
  'les matchs d''un joueur portent le nom actuel de son équipe, sauf un soir d''In House');
select results_eq(
  $$ select former_tags, former_names from teams where tag = 'NOV' $$,
  $$ values ('{ARK}'::text[], '{Arrakis}'::text[]) $$,
  'un visiteur lit les anciens noms d''une équipe');
select throws_ok(
  $$ update teams set former_tags = '{}' $$, '42501', null, 'un visiteur ne les change pas');
reset role;

set local role authenticated;
select throws_ok(
  $$ update teams set former_names = '{}' $$, '42501', null, 'un membre connecté non plus');
reset role;

select * from finish();
rollback;
