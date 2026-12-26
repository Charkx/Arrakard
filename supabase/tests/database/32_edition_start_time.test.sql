-- L'heure de début d'une édition (ticket #227, ADR 0067) : facultative, lue par le
-- public, écrite par le seul serveur.
begin;
select plan(7);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2026-11-20');
insert into editions (id, organization_id, name, type, date, start_time) values
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH Noël', 'inhouse', '2026-12-19', '20:30');
insert into auth.users (id, email) values
  ('50000000-0000-0000-0000-000000000001', 'admin@example.com');
insert into organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-000000000001', 'admin');

select col_type_is('editions', 'start_time', 'time without time zone',
  'une heure de Paris, sans date ni fuseau : la date est à côté');

set local role anon;
select results_eq(
  $$ select edition_id, start_time from edition_page_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by date $$,
  $$ values ('20000000-0000-0000-0000-000000000001'::uuid, null::time),
            ('20000000-0000-0000-0000-000000000002'::uuid, '20:30'::time) $$,
  'un visiteur lit l''heure sur la page d''une édition ; elle peut manquer');
select results_eq(
  $$ select edition_id, start_time from editions_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by date $$,
  $$ values ('20000000-0000-0000-0000-000000000001'::uuid, null::time),
            ('20000000-0000-0000-0000-000000000002'::uuid, '20:30'::time) $$,
  'et dans la liste des événements');
select throws_ok(
  $$ update editions set start_time = '03:00' where id = '20000000-0000-0000-0000-000000000002' $$,
  '42501', null, 'un visiteur n''écrit pas l''heure');

-- Même un admin passe par la commande, qui vérifie son rôle (ADR 0005).
set local role authenticated;
set local request.jwt.claims = '{"sub": "50000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select throws_ok(
  $$ update editions set start_time = '03:00' where id = '20000000-0000-0000-0000-000000000002' $$,
  '42501', null, 'un connecté, même admin, n''écrit pas l''heure dans la table');
select results_eq(
  $$ select start_time from editions where id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values ('20:30'::time) $$,
  'mais la lit, pour la corriger');

reset role;
select ok(
  (select bool_and('security_invoker=true' = any (reloptions)) from pg_class
   where oid in ('edition_page_view'::regclass, 'editions_view'::regclass)),
  'les deux vues lisent toujours avec les droits de celui qui les interroge');

select * from finish();
rollback;
