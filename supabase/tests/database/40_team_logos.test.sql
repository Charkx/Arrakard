-- Le logo d'une équipe (ticket #288, ADR 0079) : facultatif, nommé par le serveur, lu par le
-- public, et changé seulement par la commande `changeTeamLogo`.
begin;
select plan(8);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into teams (id, organization_id, tag, name) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'ARK', 'Arrakis');

create function pg_temp.give_logo(file text) returns void language sql as $$
  update teams set logo_file = file where id = '20000000-0000-0000-0000-000000000001';
$$;

-- ── Ce que la base refuse ────────────────────────────────────────────────────
select throws_ok(
  $$ select pg_temp.give_logo('https://exemple.test/logo.png') $$,
  '23514', null, 'une adresse extérieure n''est pas un logo');
select throws_ok(
  $$ select pg_temp.give_logo('20000000-0000-0000-0000-000000000001/0123456789abcdef0123456789abcdef.svg') $$,
  '23514', null, 'un SVG non plus');
select throws_ok(
  $$ select pg_temp.give_logo('20000000-0000-0000-0000-000000000002/0123456789abcdef0123456789abcdef.png') $$,
  '23514', null, 'une équipe ne porte pas l''image d''une autre');

-- ── Ce que chacun peut faire ─────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select logo_file from teams where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (null::text) $$,
  'une équipe sans logo reste valide');
reset role;

select lives_ok(
  $$ select pg_temp.give_logo('20000000-0000-0000-0000-000000000001/0123456789abcdef0123456789abcdef.webp') $$,
  'le serveur donne un logo');

set local role anon;
select results_eq(
  $$ select logo_file from teams where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values ('20000000-0000-0000-0000-000000000001/0123456789abcdef0123456789abcdef.webp'::text) $$,
  'un visiteur lit le nom de l''image');
select throws_ok(
  $$ update teams set logo_file = null where id = '20000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'un visiteur ne retire pas le logo');
reset role;

set local role authenticated;
select throws_ok(
  $$ update teams set logo_file = null where id = '20000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'un membre connecté non plus, sans la commande');
reset role;

select * from finish();
rollback;
