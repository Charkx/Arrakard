-- ════════════════════════════════════════════════════════════════════════════
-- Le récap d'une publication (ADR 0012, ADR 0044, ticket #54).
--
-- Ce qu'une publication a changé, montré à tous. Une projection : écrite
-- uniquement par le recalcul, donc à jour après chaque correction (ADR 0003).
-- Le récap ne nomme pas les joueurs qui baissent : il n'en garde qu'un compte.
-- ════════════════════════════════════════════════════════════════════════════

-- Un récap et sa publication sont de la même organisation (ADR 0008).
alter table publications add unique (organization_id, id);

create table publication_recaps (
  organization_id   uuid not null,
  publication_id    uuid primary key,
  edition_id        uuid not null,
  -- Le vainqueur de l'édition, null tant qu'aucune finale n'est publiée.
  winner_team       text,
  event_mvp_player_id     uuid,
  -- Les joueurs qui changent de palier, à la hausse ou à la baisse.
  tier_change_count int not null,
  -- Les joueurs qui reçoivent leur première note de la saison.
  newcomer_count    int not null,
  unique (organization_id, publication_id),
  foreign key (organization_id, publication_id) references publications (organization_id, id) on delete cascade,
  foreign key (organization_id, edition_id) references editions (organization_id, id) on delete cascade,
  foreign key (organization_id, event_mvp_player_id) references players (organization_id, id) on delete cascade
);

-- Qui monte : une ligne par joueur dont la note de saison augmente.
create table recap_risers (
  organization_id uuid not null,
  publication_id  uuid not null,
  player_id       uuid not null,
  rating_before   int not null,
  rating_after    int not null,
  tier            text not null,
  tier_up         boolean not null,
  primary key (publication_id, player_id),
  foreign key (organization_id, publication_id)
    references publication_recaps (organization_id, publication_id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade,
  check (rating_after > rating_before)
);

alter table publication_recaps enable row level security;
alter table recap_risers enable row level security;
revoke all on publication_recaps, recap_risers from anon, authenticated;
grant select on publication_recaps, recap_risers to anon, authenticated;
create policy "lecture publique" on publication_recaps for select using (true);
create policy "lecture publique" on recap_risers for select using (true);

-- Ce que lit la page d'un récap, avec les droits du visiteur.
create view recap_view with (security_invoker = true) as
select
  r.organization_id,
  r.publication_id,
  pub.published_at,
  r.edition_id,
  e.name as edition_name,
  r.winner_team,
  r.event_mvp_player_id,
  mvp.nickname as event_mvp_nickname,
  r.tier_change_count,
  r.newcomer_count
from publication_recaps r
join publications pub on pub.id = r.publication_id
join editions e on e.id = r.edition_id
left join players mvp on mvp.id = r.event_mvp_player_id;

create view recap_risers_view with (security_invoker = true) as
select
  r.organization_id,
  r.publication_id,
  r.player_id,
  p.nickname,
  r.rating_before,
  r.rating_after,
  r.tier,
  r.tier_up
from recap_risers r
join players p on p.id = r.player_id;

revoke all on recap_view, recap_risers_view from anon, authenticated;
grant select on recap_view, recap_risers_view to anon, authenticated;
