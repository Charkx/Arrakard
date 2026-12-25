-- Un match à venir annulé ou perdu par forfait (ADR 0064, ticket #166) : public, et écrit par
-- les seules commandes.
begin;
select plan(9);

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-forfait', 'Arrakis');
insert into teams (id, organization_id, tag, name) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'NOX', 'Noxus'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'ION', 'Ionia'),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'ZAU', 'Zaun');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-11-01');
insert into scheduled_matches (id, organization_id, edition_id, matchday, team_a_id, team_b_id, starts_at)
select ('70000000-0000-0000-0000-00000000000' || n)::uuid, '00000000-0000-0000-0000-00000000000a',
  '20000000-0000-0000-0000-000000000001', n, '60000000-0000-0000-0000-000000000001',
  '60000000-0000-0000-0000-000000000002', '2026-12-11T20:00:00Z'
from generate_series(1, 3) as n;

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ update scheduled_matches set forfeit_team_id = '60000000-0000-0000-0000-000000000003'
     where id = '70000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'seule une des deux équipes peut être forfait');
select throws_ok(
  $$ update scheduled_matches set cancelled = true, forfeit_team_id = team_a_id
     where id = '70000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'un match n''est pas à la fois annulé et perdu par forfait');
select lives_ok(
  $$ update scheduled_matches set cancelled = true where id = '70000000-0000-0000-0000-000000000002' $$,
  'un match peut être annulé');
select lives_ok(
  $$ update scheduled_matches set forfeit_team_id = team_b_id where id = '70000000-0000-0000-0000-000000000003' $$,
  'ou perdu par forfait');

-- ── Droits et lecture ────────────────────────────────────────────────────────
select ok(
  not has_table_privilege('anon', 'scheduled_matches_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'scheduled_matches_view', 'INSERT, UPDATE, DELETE')
    and (select 'security_invoker=true' = any (reloptions) from pg_class
         where oid = 'scheduled_matches_view'::regclass),
  'la vue ne s''écrit pas, et lit toujours avec les droits de celui qui l''interroge');

set local role anon;
select throws_ok($$ update scheduled_matches set cancelled = true $$, '42501', null,
  'un visiteur n''annule pas un match');
select results_eq(
  $$ select matchday, cancelled, forfeit_team_id, played from scheduled_matches_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by matchday $$,
  $$ values (1, false, null::uuid, false),
            (2, true, null, false),
            (3, false, '60000000-0000-0000-0000-000000000002', false) $$,
  'un visiteur lit lesquels sont annulés ou perdus par forfait');
reset role;

set local role authenticated;
select throws_ok($$ update scheduled_matches set cancelled = true $$, '42501', null,
  'un utilisateur connecté non plus');
select throws_ok($$ update scheduled_matches set forfeit_team_id = team_a_id $$, '42501', null,
  'et il ne déclare aucun forfait');
reset role;

select * from finish();
rollback;
