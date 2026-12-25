-- Les notes de patch (ADR 0060, ticket #88) : à partir de quand une formule de note est en
-- vigueur, et ce qu'on en a dit. Cette migration n'en publie aucune : sans note de patch,
-- `organizations.rating_rules` reste la formule de toutes les éditions.

-- L'heure de clôture d'une saison : elle garde la formule en vigueur à cet instant.
-- `end_date` n'est qu'un jour. Les saisons déjà closes la laissent vide : elles l'ont été
-- avant toute note de patch, et gardent donc la formule d'origine.
alter table seasons
  add column closed_at timestamptz,
  add constraint seasons_closed_at_when_closed check (closed_at is null or status = 'closed');

-- Un fait : seule la commande `publishPatchNote` en écrit.
create table patch_notes (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  -- La saison active à cet instant, celle que la formule recalcule ; vide entre deux saisons.
  season_id       uuid,
  rules           text not null check (rules in ('v1', 'e1_e2')),
  title           text not null check (length(title) between 1 and 80),
  reason          text not null check (length(reason) between 1 and 2000),
  change_before   text not null check (length(change_before) between 1 and 300),
  change_after    text not null check (length(change_after) between 1 and 300),
  published_by    uuid not null references auth.users (id),
  published_at    timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, season_id) references seasons (organization_id, id)
);

alter table patch_notes enable row level security;
revoke all on patch_notes from anon, authenticated;
-- Publique, sauf l'auteur : un identifiant de connexion ne se montre pas au public.
grant select (id, organization_id, season_id, rules, title, reason, change_before, change_after, published_at)
  on patch_notes to anon, authenticated;
create policy "lecture publique" on patch_notes for select using (true);

-- L'avant/après de chaque joueur noté. Projection : écrite par le seul recalcul (ADR 0003).
create table patch_note_shifts (
  organization_id uuid not null,
  patch_note_id   uuid not null,
  player_id       uuid not null,
  dominant_role   text not null,
  -- Null si la formule ne note pas ce joueur : aucun de ses matchs n'y compte.
  rating_before   int,
  rating_after    int,
  tier_before     text,
  tier_after      text,
  primary key (patch_note_id, player_id),
  constraint patch_note_shifts_rated check (num_nonnulls(rating_before, rating_after) > 0),
  constraint patch_note_shifts_tiers check (
    (rating_before is null) = (tier_before is null) and (rating_after is null) = (tier_after is null)),
  foreign key (organization_id, patch_note_id) references patch_notes (organization_id, id) on delete cascade,
  foreign key (organization_id, player_id) references players (organization_id, id) on delete cascade
);

alter table patch_note_shifts enable row level security;
revoke all on patch_note_shifts from anon, authenticated;
grant select on patch_note_shifts to anon, authenticated;
create policy "lecture publique" on patch_note_shifts for select using (true);

-- Les notes de patch, avec leur numéro de formule : 1 pour « v1.1 », 2 pour « v1.2 ». Il se
-- déduit de leur ordre ; la formule d'origine est « v1.0 » et n'a pas de ligne.
create view patch_notes_view with (security_invoker = true) as
select
  n.organization_id,
  n.id as patch_note_id,
  (row_number() over (partition by n.organization_id order by n.published_at, n.id))::int as formula_number,
  n.published_at,
  n.season_id,
  n.rules,
  n.title,
  n.reason,
  n.change_before,
  n.change_after
from patch_notes n;

revoke all on patch_notes_view from anon, authenticated;
grant select on patch_notes_view to anon, authenticated;
