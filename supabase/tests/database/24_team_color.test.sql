-- La couleur d'une équipe (ticket #83) : facultative, bien écrite, lue par le
-- public, et changée seulement par la commande `changeTeamColor`.
begin;
select plan(5);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into teams (id, organization_id, tag, name) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'ARK', 'Arrakis');

select throws_ok(
  $$ update teams set color = 'bleu' where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une couleur mal écrite est refusée');

set local role anon;
select results_eq(
  $$ select color from teams where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (null::text) $$,
  'une équipe sans couleur reste valide');
reset role;

update teams set color = '#3fb8c9' where id = '20000000-0000-0000-0000-000000000001';

set local role anon;
select results_eq(
  $$ select color from teams where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values ('#3fb8c9'::text) $$,
  'un visiteur lit la couleur d''une équipe');
select throws_ok(
  $$ update teams set color = null where id = '20000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'un visiteur ne change pas la couleur');
reset role;

set local role authenticated;
select throws_ok(
  $$ update teams set color = null where id = '20000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'un membre connecté ne la change pas non plus sans la commande');
reset role;

select * from finish();
rollback;
