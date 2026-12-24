-- La frise d'un joueur (ADR 0056, ticket #116) : sa note de saison après chaque
-- publication où il a joué, et ce que sa carte montrait alors. Projection : écrite
-- par le seul recalcul (ADR 0003).
create table player_timeline (
  organization_id uuid not null,
  publication_id  uuid not null,
  player_id       uuid not null,
  season_id       uuid not null,
  -- Null si la publication lui donne sa première note de la saison.
  rating_before   int,
  rating          int not null,
  impact          int not null,
  consistency     int not null,
  clutch          int not null,
  tier            text not null,
  dominant_role   text not null,
  games           int not null,
  editions_played int not null,
  top_champions   text[] not null,
  primary key (publication_id, player_id),
  foreign key (organization_id, publication_id) references publications (organization_id, id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade,
  foreign key (organization_id, season_id) references seasons (organization_id, id) on delete cascade
);
create index player_timeline_player on player_timeline (organization_id, player_id);

alter table player_timeline enable row level security;
revoke all on player_timeline from anon, authenticated;
grant select on player_timeline to anon, authenticated;
create policy "lecture publique" on player_timeline for select using (true);

-- Ce que lit l'onglet Frise du profil, avec les droits du visiteur.
create view player_timeline_view with (security_invoker = true) as
select
  t.organization_id,
  t.player_id,
  t.season_id,
  t.publication_id,
  pub.published_at,
  pub.edition_id,
  e.name as edition_name,
  e.date as edition_date,
  t.rating_before,
  t.rating,
  t.impact,
  t.consistency,
  t.clutch,
  t.tier,
  t.dominant_role,
  t.games,
  t.editions_played,
  t.top_champions
from player_timeline t
join publications pub on pub.id = t.publication_id
join editions e on e.id = pub.edition_id;

revoke all on player_timeline_view from anon, authenticated;
grant select on player_timeline_view to anon, authenticated;
