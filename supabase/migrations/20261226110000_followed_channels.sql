-- Les chaînes Twitch suivies (ADR 0059, ticket #89) : une liste ordonnée par organisation.
-- L'accueil montrera la première qui est en direct (ticket #124).
-- Ni un fait de jeu, ni une projection : une configuration de l'organisation, écrite par les
-- seules commandes `followChannel`, `unfollowChannel` et `reorderFollowedChannels`.
create table followed_channels (
  organization_id uuid not null references organizations (id) on delete cascade,
  -- Le nom de la chaîne, celui de son adresse. Toujours en minuscules : la clé refuse ainsi
  -- la même chaîne écrite autrement.
  login           text not null check (login ~ '^[a-z0-9_]{1,25}$'),
  -- 1 pour la première.
  position        int not null check (position > 0),
  primary key (organization_id, login),
  unique (organization_id, position)
);

alter table followed_channels enable row level security;
revoke all on followed_channels from anon, authenticated;
-- Publique : ce sont des chaînes que tout le monde peut regarder.
grant select on followed_channels to anon, authenticated;
create policy "lecture publique" on followed_channels for select using (true);
