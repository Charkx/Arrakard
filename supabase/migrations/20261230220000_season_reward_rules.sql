-- La règle des récompenses d'une saison (ADR 0083, ticket #293) : une seule par personne.
--
-- Un fait, écrit par `closeSeason`. Vide : la saison est ouverte, ou elle a été close avant
-- cette règle et garde l'ancienne, où un joueur peut cumuler. Les saisons déjà closes restent
-- donc vides, exprès : les remplir changerait leurs gagnants au prochain recalcul.
alter table seasons
  add column reward_rules text check (reward_rules = 'onePerPlayer'),
  add constraint seasons_reward_rules_when_closed check (reward_rules is null or status = 'closed');

-- « Fidélité » (`mostGames`), une récompense de plus, sans valeur à elle.
alter table season_rewards
  drop constraint season_rewards_kind_check,
  add constraint season_rewards_kind_check
    check (kind in ('seasonChampion', 'mostImproved', 'breakthrough', 'mostGames', 'mostEventMvps', 'bestDuo'));
