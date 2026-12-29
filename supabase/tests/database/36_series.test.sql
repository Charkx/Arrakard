-- Les séries (ticket #282, ADR 0074) : ce que la base refuse, ce que le public et l'admin lisent.
-- Le regroupement en séries et les manches de trop se vérifient dans le domaine et les commandes.
begin;
select plan(16);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into auth.users (id, email) values ('70000000-0000-0000-0000-000000000001', 'admin@essai.local');
insert into organization_members (organization_id, user_id, role, synced_at) values
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000001', 'admin', now());
insert into teams (id, organization_id, tag, name) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'ARK', 'Arrakis');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai B');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-12-13'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Tournoi', 'tournament', '2026-12-14');
-- Une série publiée, une série encore en brouillon.
insert into series (id, organization_id, edition_id, round, matchday, best_of) values
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', null, 4, 3),
  ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'grandFinal', null, 5);
-- Le match 2 n'a pas de série : sa journée est celle que la v1 a écrite.
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, matchday, series_id, is_final, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'ARK', 1800, null, '80000000-0000-0000-0000-000000000001', false, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'ARK', 1800, 2, null, false, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 3, 'ARK', 1800, null, '80000000-0000-0000-0000-000000000002', true, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', m.id, 0, x.side, x.player::uuid, x.team, 'TOP', 'Garen', x.result, 1, 2, 3, 9000
from matches m
cross join (values
  ('A', '30000000-0000-0000-0000-000000000001', 'ARK', 'win'),
  ('B', '30000000-0000-0000-0000-000000000002', 'VNT', 'loss')
) as x (side, player, team, result)
where m.organization_id = '00000000-0000-0000-0000-00000000000a';

-- ── Ce que la base refuse ────────────────────────────────────────────────────
select throws_ok(
  $$ insert into series (organization_id, edition_id, best_of)
     values ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2) $$,
  '23514', null, 'un format est BO1, BO3 ou BO5');
select throws_ok(
  $$ insert into series (organization_id, edition_id, round, best_of)
     values ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'quarterFinal', 3) $$,
  '23514', null, 'un tour est un de ceux du glossaire');
select throws_ok(
  $$ insert into series (organization_id, edition_id, round, matchday, best_of)
     values ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'grandFinal', 4, 5) $$,
  '23514', null, 'une série de la phase finale n''a pas de journée');
select throws_ok(
  $$ insert into series (organization_id, edition_id, best_of)
     values ('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001', 3) $$,
  '23503', null, 'une série est dans l''organisation de son édition');
select throws_ok(
  $$ insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, series_id)
     values ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'ARK', 1800, '80000000-0000-0000-0000-000000000001') $$,
  '23503', null, 'une manche est dans l''édition de sa série');

-- ── Ce que lit un visiteur ───────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select matchday, best_of::int from series where organization_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values (4, 3) $$,
  'un visiteur ne lit que les séries dont une manche est publiée');
select results_eq(
  $$ select match_number, matchday, series_id, round, best_of::int from edition_matches_view
     where edition_id = '20000000-0000-0000-0000-000000000001' and side = 'A' order by match_number $$,
  $$ values (1, 4, '80000000-0000-0000-0000-000000000001'::uuid, null::text, 3), (2, 2, null, null, null) $$,
  'les matchs d''une édition donnent leur série et sa journée ; un ancien match garde la sienne');
select results_eq(
  $$ select match_number, matchday, best_of::int from player_matches_view
     where player_id = '30000000-0000-0000-0000-000000000001' order by match_number $$,
  $$ values (1, 4, 3), (2, 2, null) $$,
  'ceux d''un joueur aussi');
select results_eq(
  $$ select match_number, matchday, best_of::int from team_matches_view
     where team_id = '60000000-0000-0000-0000-000000000001' order by match_number $$,
  $$ values (1, 4, 3), (2, 2, null) $$,
  'ceux d''une équipe aussi');
select is(
  (select last_matchday from editions_view where edition_id = '20000000-0000-0000-0000-000000000001'),
  4, 'la dernière journée d''une ligue compte celle des séries');
select throws_ok(
  $$ update series set best_of = 1 $$, '42501', null, 'un visiteur ne change pas une série');
select throws_ok(
  $$ select * from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni ne lit les matchs de l''espace admin');
reset role;

-- ── Ce que lit un admin ──────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select match_number, draft, matchday, round, best_of::int
     from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  $$ values (1, false, 4, null::text, 3), (2, false, 2, null, null), (3, true, null, 'grandFinal', 5) $$,
  'un admin lit la série de chaque match, brouillons compris');
select throws_ok(
  $$ delete from series $$, '42501', null, 'un admin ne supprime pas une série sans commande');
reset role;

-- ── Suppressions ─────────────────────────────────────────────────────────────
select throws_ok(
  $$ delete from series where id = '80000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'une série qui a une manche ne se supprime pas');
select lives_ok(
  $$ delete from editions where id = '20000000-0000-0000-0000-000000000001' $$,
  'une édition supprimée emporte ses matchs et ses séries');

select * from finish();
rollback;
