-- Les chaînes Twitch suivies (ADR 0059, ticket #89) : une liste ordonnée par organisation,
-- lue par tous, écrite par les seules commandes.
begin;
select plan(12);

select has_table('public', 'followed_channels', 'chaînes suivies');

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-chaines', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-chaines-autre', 'Autre');
insert into followed_channels (organization_id, login, position) values
  ('00000000-0000-0000-0000-00000000000a', 'brise_tv', 2),
  ('00000000-0000-0000-0000-00000000000a', 'arrakis_esport', 1),
  ('00000000-0000-0000-0000-00000000000b', 'arrakis_esport', 1);

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'brise_tv', 3) $$,
  '23505', null, 'une chaîne ne se suit pas deux fois');
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'Brise_TV', 3) $$,
  '23514', null, 'un nom s''écrit en minuscules : la même chaîne ne passe pas sous une autre casse');
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'twitch.tv/zef', 3) $$,
  '23514', null, 'une adresse n''est pas un nom de chaîne');
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'zef', 2) $$,
  '23505', null, 'deux chaînes n''ont pas la même place');
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'zef', 0) $$,
  '23514', null, 'la première place est la 1');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select login from followed_channels
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by position $$,
  $$ values ('arrakis_esport'), ('brise_tv') $$,
  'un visiteur lit les chaînes d''une organisation, dans l''ordre');
select throws_ok($$ delete from followed_channels $$, '42501', null, 'un visiteur n''en retire aucune');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select throws_ok(
  $$ insert into followed_channels values ('00000000-0000-0000-0000-00000000000a', 'zef', 3) $$,
  '42501', null, 'personne ne suit une chaîne sans la commande');
select throws_ok($$ update followed_channels set position = position + 10 $$, '42501', null,
  'ni n''en change l''ordre');
select throws_ok($$ delete from followed_channels $$, '42501', null, 'ni n''en retire');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from organizations where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from followed_channels
           where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'les chaînes suivies disparaissent avec leur organisation');

select * from finish();
rollback;
