-- ════════════════════════════════════════════════════════════════════════════
-- Les nouveaux d'un récap (ADR 0070, ticket #253) : une ligne par joueur qui
-- reçoit, avec une publication, sa première note de la saison.
--
-- Une projection, écrite par le seul recalcul. Elle ne garde que la première
-- note : rien n'y parle d'une baisse. Vide jusqu'au prochain recalcul, elle
-- laisse le site dire combien ils sont (`publication_recaps.newcomer_count`).
-- ════════════════════════════════════════════════════════════════════════════
create table recap_newcomers (
  organization_id uuid not null,
  publication_id  uuid not null,
  player_id       uuid not null,
  rating          int not null,
  tier            text not null,
  primary key (publication_id, player_id),
  foreign key (organization_id, publication_id)
    references publication_recaps (organization_id, publication_id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade
);

alter table recap_newcomers enable row level security;
revoke all on recap_newcomers from anon, authenticated;
grant select on recap_newcomers to anon, authenticated;
create policy "lecture publique" on recap_newcomers for select using (true);

-- Ce que lisent la page d'un récap et l'accueil, avec les droits du visiteur.
create view recap_newcomers_view with (security_invoker = true) as
select
  n.organization_id,
  n.publication_id,
  n.player_id,
  p.nickname,
  n.rating,
  n.tier
from recap_newcomers n
join players p on p.id = n.player_id;

revoke all on recap_newcomers_view from anon, authenticated;
grant select on recap_newcomers_view to anon, authenticated;
