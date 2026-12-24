-- La page d'une équipe (ticket #106) : un visiteur lit les matchs publiés d'une
-- équipe permanente, qu'ils la nomment par son tag ou par son nom.
begin;
select plan(5);

insert into organizations (id, slug, name) values ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into teams (id, organization_id, tag, name, archived_at) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'ARK', 'Arrakis', null),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'VNT', 'Vent du Sud', null),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'OLD', 'Vent du Sud', now());
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A'), ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai B');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-12-13', 'normal'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH', 'inhouse', '2026-12-14', 'normal');
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'ARK', 1800, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'VNT', 1800, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 3, 'ARK', 1800, true),
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 4, 'ARK', 1800, false);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold) values
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000001', 0, 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'TOP', 'Garen', 'win', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000001', 0, 'B', '30000000-0000-0000-0000-000000000002', 'Vent du Sud', 'TOP', 'Garen', 'loss', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', 0, 'A', '30000000-0000-0000-0000-000000000001', 'VNT', 'TOP', 'Garen', 'win', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', 0, 'B', '30000000-0000-0000-0000-000000000002', ' ark ', 'TOP', 'Garen', 'loss', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000003', 0, 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'TOP', 'Garen', 'win', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000003', 0, 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'TOP', 'Garen', 'loss', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000004', 0, 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'TOP', 'Garen', 'win', 1, 2, 3, 9000),
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000004', 0, 'B', '30000000-0000-0000-0000-000000000002', 'VNT', 'TOP', 'Garen', 'loss', 1, 2, 3, 9000);

select ok(
  not has_table_privilege('anon', 'team_matches_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'team_matches_view', 'INSERT, UPDATE, DELETE'),
  'personne n''y écrit');
select ok(
  (select coalesce('security_invoker=true' = any (reloptions), false) from pg_class where oid = 'team_matches_view'::regclass),
  'la vue lit avec les droits de celui qui l''interroge');

set local role anon;
select results_eq(
  $$ select match_number, team_a, team_b, won from team_matches_view where team_id = '60000000-0000-0000-0000-000000000001' order by match_number $$,
  $$ values (1, 'ARK'::text, 'Vent du Sud'::text, true), (2, 'VNT', ' ark ', false) $$,
  'une équipe a ses matchs publiés de ligue et de tournoi, ni brouillon ni soirée');
select results_eq(
  $$ select match_number, won from team_matches_view where team_id = '60000000-0000-0000-0000-000000000002' order by match_number $$,
  $$ values (1, false), (2, true) $$,
  'un match qui la nomme par son nom est aussi le sien');
select is_empty(
  $$ select 1 from team_matches_view where team_id = '60000000-0000-0000-0000-000000000003' $$,
  'une équipe archivée du même nom ne le prend pas');

select * from finish();
rollback;
