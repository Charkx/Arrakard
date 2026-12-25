-- Les notes de patch (ADR 0060, ticket #88) : un fait public, sauf son auteur, et son
-- avant/après, une projection écrite par le seul recalcul.
begin;
select plan(20);

select has_table('public', 'patch_notes', 'notes de patch');
select has_table('public', 'patch_note_shifts', 'avant/après des notes de patch');
select has_view('public', 'patch_notes_view', 'vue des notes de patch');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-patch', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-patch-autre', 'Autre');
select is((select count(*)::int from patch_notes where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'une organisation commence sans note de patch : sa formule d''origine est en vigueur');

insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'Saison 1', 2026, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into auth.users (id, email) values ('50000000-0000-0000-0000-000000000001', 'admin@patch.local');
-- La plus récente d'abord : le numéro suit la date, pas l'ordre d'écriture.
insert into patch_notes (id, organization_id, season_id, rules, title, reason, change_before, change_after, published_by, published_at) values
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', null, 'v1',
   'Retour', 'Pourquoi', 'Avant', 'Après', '50000000-0000-0000-0000-000000000001', '2026-11-02T12:00:00Z'),
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'e1_e2',
   'Première', 'Pourquoi', 'Avant', 'Après', '50000000-0000-0000-0000-000000000001', '2026-11-01T12:00:00Z'),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', null, 'e1_e2',
   'Ailleurs', 'Pourquoi', 'Avant', 'Après', '50000000-0000-0000-0000-000000000001', '2026-10-01T12:00:00Z');
insert into patch_note_shifts (organization_id, patch_note_id, player_id, dominant_role, rating_before, rating_after, tier_before, tier_after) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', 'MID', 92, 78, 'elite', 'silver');

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ update patch_notes set rules = 'e3' where id = '60000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une formule inconnue est refusée');
select throws_ok(
  $$ update patch_notes set season_id = '10000000-0000-0000-0000-000000000002'
     where id = '60000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'une note de patch ne cite pas la saison d''une autre organisation');
select throws_ok(
  $$ update patch_note_shifts set rating_before = null, rating_after = null, tier_before = null, tier_after = null
     where patch_note_id = '60000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'un avant/après a au moins une note');
select throws_ok(
  $$ update patch_note_shifts set rating_after = null
     where patch_note_id = '60000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'pas de palier sans note');
select throws_ok(
  $$ update seasons set closed_at = now() where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une saison ouverte n''a pas d''heure de clôture');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select formula_number, title, rules from patch_notes_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by formula_number $$,
  $$ values (1, 'Première', 'e1_e2'), (2, 'Retour', 'v1') $$,
  'un visiteur lit les notes de patch, numérotées par date dans leur organisation');
select throws_ok($$ select published_by from patch_notes $$, '42501', null,
  'l''auteur d''une note de patch ne se montre pas au public');
select results_eq(
  $$ select rating_before, rating_after, tier_after from patch_note_shifts
     where patch_note_id = '60000000-0000-0000-0000-000000000001' $$,
  $$ values (92, 78, 'silver') $$,
  'un visiteur lit l''avant/après, baisses comprises');
select throws_ok($$ update patch_notes set title = 'Faux' $$, '42501', null,
  'un visiteur ne modifie pas une note de patch');
select throws_ok($$ delete from patch_note_shifts $$, '42501', null, 'ni n''efface un avant/après');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from patch_notes_view where organization_id = '00000000-0000-0000-0000-00000000000a'), 2,
  'un utilisateur connecté lit les notes de patch');
select throws_ok($$ select published_by from patch_notes $$, '42501', null,
  'l''auteur ne se montre pas non plus à un utilisateur connecté');
select throws_ok(
  $$ insert into patch_notes (organization_id, rules, title, reason, change_before, change_after, published_by)
     values ('00000000-0000-0000-0000-00000000000a', 'e1_e2', 'Faux', 'Faux', 'Faux', 'Faux',
             '50000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'personne ne publie une note de patch sans la commande');
select throws_ok($$ insert into patch_note_shifts select * from patch_note_shifts $$, '42501', null,
  'personne n''écrit un avant/après directement');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from players where id = '30000000-0000-0000-0000-000000000001';
select is((select count(*)::int from patch_note_shifts where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'un avant/après disparaît avec son joueur');
delete from organizations where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from patch_notes where id = '60000000-0000-0000-0000-000000000001'), 0,
  'une note de patch disparaît avec son organisation');

select * from finish();
rollback;
