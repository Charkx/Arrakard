-- Le barème d'une édition (ticket #109) : lu par le public dans l'en-tête de sa
-- page, vide quand l'édition suit le barème officiel. Les éditions archivées
-- restent cachées, et les brouillons ne comptent pas.
begin;
select plan(6);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into editions (id, organization_id, name, type, date, scoring, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2026-11-20', null, null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH Noël', 'inhouse', '2026-12-19',
   '{"win": 7, "loss": 0, "kill": 1, "assist": 1, "death": -1, "mvpEvent": 20, "mvpMatch": 2}', null),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Erreur', 'inhouse', '2026-12-20',
   '{"win": 1}', now());
insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, is_final, draft) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'Zaun', 1800, true, true);

select ok(
  (select coalesce('security_invoker=true' = any (reloptions), false) from pg_class where oid = 'edition_page_view'::regclass),
  'la vue lit avec les droits de celui qui l''interroge');
select ok(
  not has_table_privilege('anon', 'edition_page_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'edition_page_view', 'INSERT, UPDATE, DELETE'),
  'personne n''y écrit');

set local role anon;
select results_eq(
  $$ select scoring from edition_page_view where edition_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (null::jsonb) $$,
  'une édition sans barème à elle n''en montre pas : c''est l''officiel');
select results_eq(
  $$ select scoring from edition_page_view where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values ('{"win": 7, "loss": 0, "kill": 1, "assist": 1, "death": -1, "mvpEvent": 20, "mvpMatch": 2}'::jsonb) $$,
  'un visiteur lit le barème propre à une édition');
select results_eq(
  $$ select match_count, has_final from edition_page_view where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values (0, false) $$,
  'une finale en brouillon ne se voit toujours pas');
select is_empty(
  $$ select 1 from edition_page_view where edition_id = '20000000-0000-0000-0000-000000000003' $$,
  'une édition archivée reste cachée');

select * from finish();
rollback;
