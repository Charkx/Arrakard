-- La fin prévue d'une saison (ticket #86, plan de la maquette V2, P57, écart
-- E18). L'accueil et l'album l'annoncent : « la saison se clôt le 4 janvier ».
-- Elle est seulement affichée : une date passée ne clôt rien, seule la
-- commande `closeSeason` clôt une saison. Facultative : une saison sans elle
-- reste valide. Les saisons se lisent déjà en public : la colonne aussi.
alter table seasons
  add column planned_end_date date,
  add constraint seasons_planned_end_after_start check (planned_end_date >= start_date);
