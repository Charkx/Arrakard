-- La fin prévue d'une saison (ticket #86) : facultative, jamais avant
-- l'ouverture, lue par le public, et elle ne clôt rien.
begin;
select plan(4);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into seasons (id, organization_id, name, year, start_date) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, '2026-04-01');

select throws_ok(
  $$ update seasons set planned_end_date = '2026-03-31' where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une fin prévue avant l''ouverture est refusée');

set local role anon;
select results_eq(
  $$ select planned_end_date from seasons where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values (null::date) $$,
  'une saison sans fin prévue reste valide');
reset role;

update seasons set planned_end_date = '2026-06-30' where id = '10000000-0000-0000-0000-000000000001';

set local role anon;
select results_eq(
  $$ select planned_end_date from seasons where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-06-30'::date) $$,
  'un visiteur lit la fin prévue');
select results_eq(
  $$ select status from seasons where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('open'::text) $$,
  'une fin prévue passée ne clôt pas la saison');

select * from finish();
rollback;
