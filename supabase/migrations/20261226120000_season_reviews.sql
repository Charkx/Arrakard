-- Le bilan de saison (ADR 0063, ticket #129) : une ligne par joueur et par saison où il a une
-- note, celle en cours comprise (un aperçu). Sa note finale, ses éditions et ses parties n'y
-- sont pas : ce sont celles de sa carte. Projection : écrite par le seul recalcul (ADR 0003).
create table season_reviews (
  organization_id   uuid not null,
  season_id         uuid not null,
  player_id         uuid not null,
  -- Sa note après la première étape de sa frise dans la saison ; nulle sans étape.
  start_rating      int,
  -- L'édition qui a le plus fait monter sa note, et de combien ; nulles si aucune.
  best_edition_id   uuid,
  best_edition_gain int check (best_edition_gain > 0),
  -- Son rang et le nombre de joueurs classés ; nuls sous le minimum de parties.
  rank              int,
  ranked_players    int,
  event_mvp_titles  int not null check (event_mvp_titles >= 0),
  primary key (season_id, player_id),
  constraint season_reviews_best_edition
    check (num_nulls(best_edition_id, best_edition_gain) in (0, 2)),
  constraint season_reviews_position
    check (num_nulls(rank, ranked_players) in (0, 2) and rank between 1 and ranked_players),
  foreign key (organization_id, season_id) references seasons (organization_id, id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade,
  foreign key (organization_id, best_edition_id) references editions (organization_id, id) on delete cascade
);

alter table season_reviews enable row level security;
revoke all on season_reviews from anon, authenticated;
grant select on season_reviews to anon, authenticated;
create policy "lecture publique" on season_reviews for select using (true);
