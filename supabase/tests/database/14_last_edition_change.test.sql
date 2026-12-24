-- La dernière modification d'une édition, lue dans le journal des commandes
-- (ticket #113, plan de la maquette V2, P26) : qui, quand, et si c'est
-- l'admin qui lit. Réservé aux admins de l'organisation (ADR 0031).
begin;
select plan(10);

select has_function('public', 'admin_last_edition_change', array['uuid', 'uuid'],
  'l''espace admin lit la dernière modification d''une édition par une fonction');

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'admin-un@essai.local'),
  ('70000000-0000-0000-0000-000000000002', 'admin-deux@essai.local'),
  ('70000000-0000-0000-0000-000000000003', 'admin-trois@essai.local'),
  ('70000000-0000-0000-0000-000000000004', 'membre@essai.local'),
  ('70000000-0000-0000-0000-000000000005', 'admin-perime@essai.local');
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values
  ('discord-essai-2', '70000000-0000-0000-0000-000000000002', '{"sub": "discord-essai-2", "provider_id": "discord-essai-2"}', 'discord', now(), now(), now());
insert into organization_members (organization_id, user_id, role, synced_at) values
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000001', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000002', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000003', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000004', 'member', now()),
  -- Un admin dont le rôle n'a pas été revérifié depuis 7 jours (ADR 0030).
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000005', 'admin', now() - interval '8 days');
insert into players (id, organization_id, nickname, discord_user_id) values
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai Deux', 'discord-essai-2');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #6', 'inhouse', '2026-12-13', 'normal'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH #7', 'inhouse', '2026-12-20', 'normal'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'IH #8', 'inhouse', '2026-12-27', 'normal'),
  ('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000b', 'Autre', 'inhouse', '2026-12-13', 'normal');
insert into command_log (organization_id, command, actor_user_id, input, outcome, created_at) values
  -- IH #6 : créée par l'admin un, puis un match saisi par l'admin deux.
  ('00000000-0000-0000-0000-00000000000a', 'createEdition', '70000000-0000-0000-0000-000000000001',
   '{"name": "IH #6"}', '{"editionId": "20000000-0000-0000-0000-000000000001"}', '2026-12-22 20:00+00'),
  ('00000000-0000-0000-0000-00000000000a', 'recordMatch', '70000000-0000-0000-0000-000000000002',
   '{"editionId": "20000000-0000-0000-0000-000000000001"}', '{"matchNumber": 1}', '2026-12-22 20:10+00'),
  -- IH #7 : seulement l'admin un, celui qui lit.
  ('00000000-0000-0000-0000-00000000000a', 'createEdition', '70000000-0000-0000-0000-000000000001',
   '{"name": "IH #7"}', '{"editionId": "20000000-0000-0000-0000-000000000002"}', '2026-12-22 20:20+00'),
  -- IH #8 : l'admin trois, sans carte de joueur liée à son compte Discord.
  ('00000000-0000-0000-0000-00000000000a', 'updateEdition', '70000000-0000-0000-0000-000000000003',
   '{"editionId": "20000000-0000-0000-0000-000000000003"}', '{}', '2026-12-22 20:30+00'),
  -- IH #7, ensuite : l'inscription puis la désinscription d'un membre (ADR 0054).
  ('00000000-0000-0000-0000-00000000000a', 'register', '70000000-0000-0000-0000-000000000004',
   '{"editionId": "20000000-0000-0000-0000-000000000002", "role": "TOP"}', '{"editionId": "20000000-0000-0000-0000-000000000002"}', '2026-12-22 20:40+00'),
  ('00000000-0000-0000-0000-00000000000a', 'unregister', '70000000-0000-0000-0000-000000000004',
   '{"editionId": "20000000-0000-0000-0000-000000000002"}', '{"editionId": "20000000-0000-0000-0000-000000000002"}', '2026-12-22 20:50+00'),
  -- IH #6, ensuite : l'admin un, celui qui lit, retire un inscrit (#120).
  ('00000000-0000-0000-0000-00000000000a', 'removeRegistration', '70000000-0000-0000-0000-000000000001',
   '{"editionId": "20000000-0000-0000-0000-000000000001", "registrationId": "80000000-0000-0000-0000-000000000001"}',
   '{"editionId": "20000000-0000-0000-0000-000000000001"}', '2026-12-22 21:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select by_me, admin_name, changed_at
     from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  $$ values (false, 'Essai Deux'::text, '2026-12-22 20:10+00'::timestamptz) $$,
  'la dernière commande sur l''édition dit qui l''a envoyée, par sa carte de joueur, et quand ; retirer ensuite un inscrit ne la cache pas');
select results_eq(
  $$ select by_me from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  $$ values (true) $$,
  'elle dit aussi quand c''est l''admin qui lit, y compris par la création de l''édition');
select results_eq(
  $$ select changed_at from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  $$ values ('2026-12-22 20:20+00'::timestamptz) $$,
  'l''inscription d''un membre n''est pas une modification de l''édition');
select results_eq(
  $$ select by_me, admin_name from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003') $$,
  $$ values (false, null::text) $$,
  'un admin sans carte de joueur liée reste sans nom');
select is_empty(
  $$ select * from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000004') $$,
  'une édition sans commande dans le journal ne rend rien');
select throws_ok(
  $$ select * from admin_last_edition_change('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000004') $$,
  '42501', null, 'un admin ne lit pas le journal d''une autre organisation');

set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000004", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'un simple membre non plus');

set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000005", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un admin à revérifier');
reset role;

set local role anon;
select throws_ok(
  $$ select * from admin_last_edition_change('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un visiteur');
reset role;

select * from finish();
rollback;
