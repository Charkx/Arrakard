-- Ce que la page d'une édition affiche en plus : sous-titre, motif de bannière,
-- diffusion et capacité (ticket #80). Tous facultatifs, et lus par le public.
begin;
select plan(4);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2026-11-20');
insert into editions (id, organization_id, name, type, date, subtitle, banner_pattern, streamed, capacity) values
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH Noël', 'inhouse', '2026-12-19',
   'Nuit sous la neige', 'snow', true, 20);

select throws_ok(
  $$ update editions set banner_pattern = 'sunrise' where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'un motif hors de la liste est refusé');
select throws_ok(
  $$ update editions set capacity = 0 where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une capacité nulle est refusée');

set local role anon;
select results_eq(
  $$ select subtitle, banner_pattern, streamed, capacity from edition_page_view
     where edition_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (null::text, null::text, false, null::int) $$,
  'une édition sans ces champs reste valide : ni sous-titre, ni motif, ni capacité, pas diffusée');
select results_eq(
  $$ select subtitle, banner_pattern, streamed, capacity from edition_page_view
     where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values ('Nuit sous la neige'::text, 'snow'::text, true, 20) $$,
  'un visiteur lit le sous-titre, le motif, la diffusion et la capacité');
select * from finish();
rollback;
