-- Les nouveaux d'un récap (ADR 0070, ticket #253) : une projection publique, écrite par
-- le seul recalcul, qui ne dit rien d'une baisse.
begin;
select plan(9);

-- Structure
select columns_are('public', 'recap_newcomers',
  array['organization_id', 'publication_id', 'player_id', 'rating', 'tier'],
  'un nouveau n''a que sa première note et son palier');
select columns_are('public', 'recap_newcomers_view',
  array['organization_id', 'publication_id', 'player_id', 'nickname', 'rating', 'tier'],
  'la vue y ajoute son pseudo, et rien d''autre');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-nouveaux', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-nouveaux-b', 'Autre');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'Mistral');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2026-11-20', 'normal');
insert into auth.users (id, email) values ('50000000-0000-0000-0000-000000000001', 'admin@nouveaux.local');
insert into publications (id, organization_id, edition_id, published_by, match_ids) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '{}');
insert into publication_recaps (organization_id, publication_id, edition_id, tier_change_count, newcomer_count) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 0, 1);
insert into recap_newcomers (organization_id, publication_id, player_id, rating, tier) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', 72, 'silver');

select throws_ok(
  $$ insert into recap_newcomers (organization_id, publication_id, player_id, rating, tier) values
     ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000002', 72, 'silver') $$,
  '23503', null, 'un nouveau est un joueur de la même organisation');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select nickname, rating, tier from recap_newcomers_view
     where publication_id = '60000000-0000-0000-0000-000000000001' $$,
  $$ values ('Zéphyr', 72, 'silver') $$,
  'un visiteur lit les nouveaux, avec leur note et leur palier');
select throws_ok(
  $$ insert into recap_newcomers (organization_id, publication_id, player_id, rating, tier) values
     ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001', 72, 'silver') $$,
  '42501', null, 'un visiteur n''ajoute pas de nouveau');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from recap_newcomers_view
  where publication_id = '60000000-0000-0000-0000-000000000001'), 1,
  'un utilisateur connecté lit les nouveaux');
select throws_ok($$ update recap_newcomers set rating = 99 $$, '42501', null,
  'un utilisateur connecté ne change pas une première note');
select throws_ok($$ delete from recap_newcomers $$, '42501', null,
  'et ne retire pas un nouveau');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from publications where id = '60000000-0000-0000-0000-000000000001';
select is((select count(*)::int from recap_newcomers
  where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'les nouveaux disparaissent avec la publication');

select * from finish();
rollback;
