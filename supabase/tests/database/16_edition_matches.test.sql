-- Corriger ou supprimer un match (ADR 0049, ticket #48) : l'admin lit tous les
-- matchs d'une édition avec leur feuille, et le récap d'une publication vidée le dit.
begin;
select plan(9);

select has_function('public', 'admin_edition_matches', array['uuid', 'uuid'],
  'l''espace admin lit les matchs d''une édition par une fonction');

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'admin@essai.local'),
  ('70000000-0000-0000-0000-000000000002', 'membre@essai.local'),
  ('70000000-0000-0000-0000-000000000003', 'perime@essai.local');
insert into organization_members (organization_id, user_id, role, synced_at) values
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000001', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000002', 'member', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000003', 'admin', now() - interval '8 days');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #6', 'inhouse', '2026-12-13', 'normal');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A');
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'ZAU', 1800, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'NOX', 1900, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold) values
  ('00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000002', 0, 'A', '30000000-0000-0000-0000-000000000001', 'NOX', 'TOP', 'Garen', 'win', 1, 2, 3, 9000);
insert into publications (id, organization_id, edition_id, match_ids) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', '{40000000-0000-0000-0000-000000000001}');
insert into publication_recaps (organization_id, publication_id, edition_id, tier_change_count, newcomer_count) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 0, 0);

set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select match_number, draft, duration_seconds, winner_team, json_array_length(performances)
     from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  $$ values (1, false, 1800, 'ZAU'::text, 0), (2, true, 1900, 'NOX'::text, 1) $$,
  'un admin voit les matchs publiés et en brouillon, dans l''ordre');
select is(
  (select performances -> 0 ->> 'champion'
   from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001')
   where draft),
  'Garen', 'avec leur feuille');
select throws_ok(
  $$ select * from admin_edition_matches('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'un admin ne lit pas les matchs d''une autre organisation');

set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'un simple membre non plus');
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000003", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un admin dont le rôle est périmé');
reset role;

set local role anon;
select throws_ok(
  $$ select * from admin_edition_matches('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un visiteur');
select is((select emptied from recap_view where publication_id = '60000000-0000-0000-0000-000000000001'),
  false, 'un récap dont un match reste n''est pas vide');
reset role;

delete from matches where id = '40000000-0000-0000-0000-000000000001';
set local role anon;
select is((select emptied from recap_view where publication_id = '60000000-0000-0000-0000-000000000001'),
  true, 'sans aucun de ses matchs, il le dit au visiteur');
reset role;

select * from finish();
rollback;
