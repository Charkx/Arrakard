-- Les badges des joueurs (ADR 0061, ticket #117) : une ligne par joueur, par badge et par
-- édition où il l'a gagné, `count` fois (deux matchs sans mort : « Sans Faille » ×2).
-- Projection : écrite par le seul recalcul (ADR 0003).
create table player_badges (
  organization_id uuid not null,
  player_id       uuid not null,
  -- Un badge du domaine (`BADGE_KINDS`).
  kind            text not null check (kind in (
                    'winner', 'champion', 'backToBack', 'tripleCrown', 'eventMvp', 'flawless',
                    'carnage', 'unbeaten', 'untouchable', 'finalist', 'globetrotter', 'surgeon',
                    'executioner', 'fortress', 'steady', 'tycoon', 'blitz', 'marathoner',
                    'altruist', 'streak', 'specialist', 'chameleon', 'veteran', 'lan',
                    'playmaker', 'matchMvp', 'workhorse', 'podium', 'attendee')),
  -- Son origine ; pour un badge de carrière, l'édition où le seuil a été atteint.
  edition_id      uuid not null,
  count           int not null check (count > 0),
  primary key (player_id, kind, edition_id),
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade,
  foreign key (organization_id, edition_id) references editions (organization_id, id) on delete cascade
);
create index player_badges_edition on player_badges (organization_id, edition_id);

alter table player_badges enable row level security;
revoke all on player_badges from anon, authenticated;
grant select on player_badges to anon, authenticated;
create policy "lecture publique" on player_badges for select using (true);

-- Ce que lit l'onglet Trophées du profil, avec les droits du visiteur. Le recalcul écrit
-- déjà les badges des participants d'une édition à venir : la vue donne les faits de son
-- statut, et le site les écarte jusqu'au jour dit (`editionStatus`, ADR 0027).
create view player_badges_view with (security_invoker = true) as
select
  b.organization_id,
  b.player_id,
  b.kind,
  b.count,
  b.edition_id,
  e.name as edition_name,
  e.type as edition_type,
  e.date as edition_date,
  e.closed_at,
  exists (select 1 from matches m where m.edition_id = e.id and not m.draft)
    as has_published_results,
  exists (select 1 from matches m where m.edition_id = e.id and not m.draft and m.is_final)
    as has_published_final
from player_badges b
join editions e on e.id = b.edition_id;

revoke all on player_badges_view from anon, authenticated;
grant select on player_badges_view to anon, authenticated;
