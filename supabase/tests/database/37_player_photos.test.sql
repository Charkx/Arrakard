-- La photo Discord des joueurs (ticket #283, ADR 0075) : le public lit le nom d'une image,
-- jamais le compte Discord ; personne n'écrit sans passer par le serveur.
begin;
select plan(18);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into players (id, organization_id, nickname, discord_user_id, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', 'secret-discord-1', false),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise', 'secret-discord-2', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Ancien', 'secret-discord-3', true),
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'Doublon', 'secret-discord-4', false),
  ('30000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000a', 'Sans-compte', null, false),
  ('30000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-00000000000b', 'Zéphyr ailleurs', 'secret-discord-1', false);
update players set merged_into = '30000000-0000-0000-0000-000000000001'
  where id = '30000000-0000-0000-0000-000000000004';

-- Zéphyr, l'archivé, le fusionné et un compte délié ont une image ; Brise a retiré la sienne.
insert into discord_photos (organization_id, discord_user_id, file, avatar_hash, withdrawn) values
  ('00000000-0000-0000-0000-00000000000a', 'secret-discord-1', '90000000-0000-0000-0000-000000000001.webp', 'empreinte-1', false),
  ('00000000-0000-0000-0000-00000000000a', 'secret-discord-2', null, null, true),
  ('00000000-0000-0000-0000-00000000000a', 'secret-discord-3', '90000000-0000-0000-0000-000000000003.webp', 'empreinte-3', false),
  ('00000000-0000-0000-0000-00000000000a', 'secret-discord-4', '90000000-0000-0000-0000-000000000004.webp', 'empreinte-4', false),
  ('00000000-0000-0000-0000-00000000000a', 'secret-discord-9', '90000000-0000-0000-0000-000000000009.webp', 'empreinte-9', false);

-- ── Ce que la base refuse ────────────────────────────────────────────────────
select throws_ok(
  $$ update discord_photos set file = '90000000-0000-0000-0000-000000000002.webp', avatar_hash = 'x'
     where discord_user_id = 'secret-discord-2' $$,
  '23514', null, 'une photo retirée ne garde pas d''image');
select throws_ok(
  $$ update discord_photos set file = 'secret-discord-1.webp' where discord_user_id = 'secret-discord-1' $$,
  '23514', null, 'le nom d''une image est opaque');

-- ── Ce que la fonction est ───────────────────────────────────────────────────
select is(
  pg_get_function_result('public.player_photos(uuid)'::regprocedure),
  'TABLE(player_id uuid, file text)',
  'elle ne rend que le joueur et le nom de l''image');
select is_definer('public', 'player_photos', array['uuid'], 'elle lit le lien privé avec les droits de son propriétaire');
select volatility_is('public', 'player_photos', array['uuid'], 'stable', 'elle ne modifie rien');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc where oid = 'public.player_photos(uuid)'::regprocedure),
  'son chemin de recherche est vide');

-- ── Un visiteur ──────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select * from player_photos('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('30000000-0000-0000-0000-000000000001'::uuid, '90000000-0000-0000-0000-000000000001.webp'::text) $$,
  'il lit la seule photo d''un joueur en service : ni retirée, ni archivée, ni fusionnée, ni déliée');
select is_empty($$ select * from player_photos('00000000-0000-0000-0000-00000000000b') $$,
  'le même compte, dans une autre organisation, n''y a pas de photo');
select throws_ok($$ select * from discord_photos $$, '42501', null, 'il ne lit pas les comptes des photos');
select throws_ok($$ select * from photo_deletions $$, '42501', null, 'ni les images à supprimer');
reset role;

-- ── Un membre connecté ───────────────────────────────────────────────────────
set local role authenticated;
select throws_ok($$ select * from discord_photos $$, '42501', null, 'un membre ne lit pas non plus les comptes');
select throws_ok(
  $$ insert into discord_photos (organization_id, discord_user_id)
     values ('00000000-0000-0000-0000-00000000000a', 'secret-discord-5') $$,
  '42501', null, 'il n''écrit pas de photo sans passer par le serveur');
select throws_ok($$ delete from photo_deletions $$, '42501', null, 'ni n''empêche une suppression');
select throws_ok($$ select discord_user_id from players $$, '42501', null, 'le lien Discord reste privé');
reset role;

-- ── Rien de public ne donne le compte Discord ────────────────────────────────
-- Toutes les vues que lit un visiteur, présentes et à venir : aucune ligne ne contient l'un des
-- comptes d'essai, ni l'empreinte de leur photo.
create function pg_temp.views_leaking(pattern text) returns setof text language plpgsql as $$
declare
  view_name text;
  leaks boolean;
begin
  for view_name in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v' and has_table_privilege('anon', c.oid, 'select')
  loop
    execute format('select exists (select 1 from public.%I v where v::text like $1)', view_name)
      into leaks using pattern;
    if leaks then return next view_name; end if;
  end loop;
end;
$$;
select isnt_empty(
  $$ select * from pg_temp.views_leaking('%Zéphyr%') $$,
  'le contrôle voit bien les vues où un joueur apparaît');
select is_empty(
  $$ select * from pg_temp.views_leaking('%secret-discord-%')
     union all select * from pg_temp.views_leaking('%empreinte-%') $$,
  'aucune vue publique ne donne le compte Discord ni l''empreinte de la photo');
select is_empty(
  $$ select c.relname, a.attname from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
       and (a.attname like '%discord_user%' or a.attname in ('avatar_hash', 'avatar_url'))
       and has_column_privilege('anon', c.oid, a.attnum, 'select') $$,
  'un visiteur ne lit aucune colonne qui le porte');

-- ── Une organisation supprimée ───────────────────────────────────────────────
delete from players where organization_id = '00000000-0000-0000-0000-00000000000a' and merged_into is not null;
delete from players where organization_id = '00000000-0000-0000-0000-00000000000a';
delete from organizations where id = '00000000-0000-0000-0000-00000000000a';
select is_empty(
  $$ select 1 from discord_photos where organization_id = '00000000-0000-0000-0000-00000000000a' $$,
  'elle emporte ce qu''on savait des photos');

select * from finish();
rollback;
