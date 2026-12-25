-- Les matchs à venir d'une ligue (ADR 0062, ticket #115) : un fait public, que seules les
-- commandes écrivent, et la journée qu'il donne au match publié qui l'a joué.
begin;
select plan(22);

select has_table('public', 'scheduled_matches', 'matchs à venir');
select has_table('public', 'scheduled_match_results', 'matchs à venir joués');
select has_view('public', 'scheduled_matches_view', 'vue des matchs à venir');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-a-venir', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-a-venir-autre', 'Autre structure');
insert into teams (id, organization_id, tag, name) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'NOX', 'Noxus'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'ION', 'Ionia'),
  ('60000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'ZAU', 'Zaun');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Sirocco');
insert into editions (id, organization_id, name, type, date, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-11-01', null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Archivée', 'league_div1', '2026-11-01', now()),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Devenue IH', 'inhouse', '2026-11-01', null);

-- Le match 1 garde sa journée de la v1, le 2 prend celle du match à venir, le 3 n'en a pas,
-- le 4 est un brouillon.
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, matchday, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'NOX', 1800, 1, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'NOX', 1800, null, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 3, 'NOX', 1800, null, false),
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 4, 'NOX', 1800, null, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', ('40000000-0000-0000-0000-00000000000' || n)::uuid, 0, s.side, s.player_id, s.team, 'TOP', 'Garen', s.result, 1, 2, 3, 9000
from generate_series(1, 4) as n
cross join (values
  ('A', '30000000-0000-0000-0000-000000000001'::uuid, 'NOX', 'win'),
  ('B', '30000000-0000-0000-0000-000000000002'::uuid, 'Ionia', 'loss')
) as s (side, player_id, team, result);

insert into scheduled_matches (id, organization_id, edition_id, matchday, team_a_id, team_b_id, starts_at)
select x.id, '00000000-0000-0000-0000-00000000000a', x.edition_id, x.matchday,
  '60000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', x.starts_at
from (values
  ('70000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 7, '2026-12-11T20:00:00Z'::timestamptz),
  ('70000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 8, '2026-12-18T20:00:00Z'::timestamptz),
  ('70000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 9, '2026-12-18T20:00:00Z'::timestamptz),
  ('70000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 9, '2026-12-18T20:00:00Z'::timestamptz),
  ('70000000-0000-0000-0000-000000000005'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 6, '2026-11-11T20:00:00Z'::timestamptz)
) as x (id, edition_id, matchday, starts_at);
-- Le match 1 a aussi joué un match à venir, d'une autre journée : la sienne passe d'abord.
insert into scheduled_match_results (organization_id, match_id, scheduled_match_id) values
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000005'),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001');

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ update scheduled_matches set team_b_id = team_a_id where id = '70000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une équipe ne joue pas contre elle-même');
select throws_ok(
  $$ update scheduled_matches set matchday = 0 where id = '70000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une journée commence à 1');
select throws_ok(
  $$ update scheduled_matches set team_b_id = '60000000-0000-0000-0000-00000000000b'
     where id = '70000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'une équipe d''une autre organisation est refusée');
select throws_ok(
  $$ insert into scheduled_match_results (organization_id, match_id, scheduled_match_id) values
       ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000002') $$,
  '23505', null, 'un match publié ne joue qu''un match à venir');

-- ── Droits ───────────────────────────────────────────────────────────────────
select ok(
  not has_table_privilege('anon', 'scheduled_matches_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'scheduled_matches_view', 'INSERT, UPDATE, DELETE'),
  'personne n''écrit par la vue');
select is(
  (select count(*)::int from pg_class
   where oid in ('scheduled_matches_view'::regclass, 'edition_matches_view'::regclass, 'player_matches_view'::regclass,
                 'team_matches_view'::regclass, 'editions_view'::regclass)
     and 'security_invoker=true' = any (reloptions)),
  5, 'les cinq vues lisent avec les droits de celui qui les interroge');

set local role anon;
select throws_ok($$ insert into scheduled_matches select * from scheduled_matches $$, '42501', null,
  'un visiteur n''écrit pas de match à venir');
select throws_ok($$ update scheduled_matches set matchday = 1 $$, '42501', null, 'ne les modifie pas');
select throws_ok($$ delete from scheduled_matches $$, '42501', null, 'ni ne les efface');
select throws_ok($$ delete from scheduled_match_results $$, '42501', null, 'ni ne dit lequel est joué');

-- ── Lecture ──────────────────────────────────────────────────────────────────
select results_eq(
  $$ select matchday, starts_at, team_a_tag, team_a_name, team_b_tag, team_b_name, played
     from scheduled_matches_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by matchday $$,
  $$ values (6, '2026-11-11T20:00:00Z'::timestamptz, 'NOX', 'Noxus', 'ION', 'Ionia', true),
            (7, '2026-12-11T20:00:00Z', 'NOX', 'Noxus', 'ION', 'Ionia', true),
            (8, '2026-12-18T20:00:00Z', 'NOX', 'Noxus', 'ION', 'Ionia', false) $$,
  'un visiteur lit les matchs à venir des ligues, et lesquels sont joués, sans l''édition archivée');
select is_empty(
  $$ select 1 from scheduled_matches where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  'la table non plus ne montre rien d''une édition archivée');
select results_eq(
  $$ select match_number, matchday from edition_matches_view
     where edition_id = '20000000-0000-0000-0000-000000000001' and side = 'A' order by match_number $$,
  $$ values (1, 1), (2, 7), (3, null) $$,
  'page de l''édition : la journée du match, sinon celle du match à venir qu''il a joué');
select results_eq(
  $$ select match_number, matchday from player_matches_view
     where player_id = '30000000-0000-0000-0000-000000000001' order by match_number $$,
  $$ values (1, 1), (2, 7), (3, null) $$,
  'profil : la même');
select results_eq(
  $$ select match_number, matchday from team_matches_view
     where team_id = '60000000-0000-0000-0000-000000000002' order by match_number $$,
  $$ values (1, 1), (2, 7), (3, null) $$,
  'page de l''équipe : la même');
select results_eq(
  $$ select last_matchday from editions_view where edition_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (7) $$,
  'liste des événements : la dernière journée jouée');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select throws_ok($$ delete from scheduled_matches $$, '42501', null,
  'un utilisateur connecté non plus n''efface pas un match à venir');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from matches where id = '40000000-0000-0000-0000-000000000002';
select is(
  (select played from scheduled_matches_view where scheduled_match_id = '70000000-0000-0000-0000-000000000001'),
  false, 'le match publié supprimé, le match à venir est de nouveau à jouer');
delete from editions where id = '20000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from scheduled_matches where edition_id = '20000000-0000-0000-0000-000000000001'),
  0, 'un match à venir disparaît avec son édition');

select * from finish();
rollback;
