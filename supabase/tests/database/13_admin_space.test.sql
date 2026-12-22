-- Ce que l'espace admin en onglets lit en plus (ticket #104, plan de la
-- maquette V2, P25) : la capacité et les inscrits de chaque édition, et les
-- matchs en brouillon d'une édition. Réservé aux admins (ADR 0031).
begin;
select plan(8);

select has_function('public', 'admin_draft_matches', array['uuid', 'uuid'],
  'l''espace admin lit les matchs en brouillon d''une édition par une fonction');

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'admin@essai.local'),
  ('70000000-0000-0000-0000-000000000002', 'membre@essai.local');
insert into organization_members (organization_id, user_id, role, synced_at) values
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000001', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000002', 'member', now());
insert into editions (id, organization_id, name, type, date, prestige, capacity) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Tournoi de Noël', 'tournament', '2026-12-20', 'normal', 20),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH #6', 'inhouse', '2026-12-13', 'normal', null),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', 'Autre', 'inhouse', '2026-12-13', 'normal', null);
insert into registrations (organization_id, edition_id, discord_user_id, pseudo, role) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'discord-essai-1', 'Joueur Un', 'MID'),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'discord-essai-2', 'Joueur Deux', 'TOP');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai B');
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft, is_final) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'ZAU', 1800, false, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 2, 'NOX', 1800, true, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 3, 'FRE', 1800, true, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold) values
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', 0, 'A', '30000000-0000-0000-0000-000000000001', 'ZAU', 'TOP', 'Garen', 'loss', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', 0, 'B', '30000000-0000-0000-0000-000000000002', 'NOX', 'TOP', 'Darius', 'win', 2, 1, 3, 9500),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000003', 0, 'A', '30000000-0000-0000-0000-000000000002', 'NOX', 'TOP', 'Darius', 'loss', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000003', 0, 'B', '30000000-0000-0000-0000-000000000001', 'FRE', 'TOP', 'Garen', 'win', 2, 1, 3, 9500);

set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select name, capacity, registration_count
     from admin_editions('00000000-0000-0000-0000-00000000000a') order by name $$,
  $$ values ('IH #6'::text, null::int, 0), ('Tournoi de Noël'::text, 20, 2) $$,
  'un admin voit la capacité et les inscrits de chaque édition');
select results_eq(
  $$ select match_number, is_final, team_a, team_b, winner_team
     from admin_draft_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  $$ values (2, false, 'ZAU'::text, 'NOX'::text, 'NOX'::text), (3, true, 'NOX'::text, 'FRE'::text, 'FRE'::text) $$,
  'un admin voit les seuls matchs en brouillon d''une édition, dans l''ordre, avec leurs deux équipes');
select is_empty(
  $$ select * from admin_draft_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003') $$,
  'une édition d''une autre organisation ne rend rien');
select throws_ok(
  $$ select * from admin_draft_matches('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'un admin ne lit pas les brouillons d''une autre organisation');

set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_draft_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'un simple membre non plus');
reset role;

set local role anon;
select throws_ok(
  $$ select * from admin_draft_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'ni un visiteur');
reset role;

-- Les brouillons restent cachés par ailleurs, même pour l'admin.
set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select is((select count(*)::int from performances where match_id = '40000000-0000-0000-0000-000000000002'), 0,
  'l''API des tables ne montre toujours pas les performances d''un brouillon');
reset role;

select * from finish();
rollback;
