-- Les récompenses de saison (ADR 0058, ticket #107) : au plus une ligne par saison et
-- par récompense ; une récompense que personne ne gagne n'a pas de ligne. La saison en
-- cours en a aussi : c'est l'aperçu de l'album. Projection : écrite par le seul recalcul
-- (ADR 0003).
create table season_rewards (
  organization_id uuid not null,
  season_id       uuid not null,
  kind            text not null
    check (kind in ('seasonChampion', 'mostImproved', 'breakthrough', 'mostEventMvps', 'bestDuo')),
  player_id       uuid not null,
  -- Le meilleur duo : le partenaire, leurs matchs ensemble et leurs victoires.
  partner_id      uuid,
  games           int,
  wins            int,
  -- La meilleure progression : la note de départ et la note finale.
  rating_before   int,
  rating_after    int,
  -- Le roi des MVP : ses titres de MVP de soirée.
  titles          int,
  primary key (season_id, kind),
  constraint season_rewards_duo
    check (case when kind = 'bestDuo' then num_nulls(partner_id, games, wins) = 0
           else num_nonnulls(partner_id, games, wins) = 0 end),
  constraint season_rewards_improved
    check (case when kind = 'mostImproved' then num_nulls(rating_before, rating_after) = 0
           else num_nonnulls(rating_before, rating_after) = 0 end),
  constraint season_rewards_mvps check ((kind = 'mostEventMvps') = (titles is not null)),
  foreign key (organization_id, season_id) references seasons (organization_id, id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade,
  foreign key (organization_id, partner_id) references players (organization_id, id) on delete cascade
);

alter table season_rewards enable row level security;
revoke all on season_rewards from anon, authenticated;
grant select on season_rewards to anon, authenticated;
create policy "lecture publique" on season_rewards for select using (true);
