-- La couleur d'une équipe (ticket #83) : son écu en est détouré. Facultative :
-- sans elle, l'écu reste neutre. La base vérifie l'écriture (#rrggbb, en
-- minuscules) ; le contraste avec le fond est une règle du domaine
-- (`teamColorProblem`), vérifiée par la commande `changeTeamColor`.
-- Les équipes se lisent déjà en public : la colonne aussi.
alter table teams
  add column color text,
  add constraint teams_color_format check (color ~ '^#[0-9a-f]{6}$');
