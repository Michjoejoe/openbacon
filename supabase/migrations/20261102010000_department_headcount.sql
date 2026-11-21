-- Departments (the teams table) get a headcount, and organisations a minimum group size.
-- Results are never shown for a group smaller than min_group_size, so no one can be identified.
-- Bacon stores how many people work in a department, never who they are.

alter table teams
  add column headcount int check (headcount >= 0),
  add column source text not null default 'manual' check (source in ('manual', 'paste', 'entra', 'google'));

alter table organizations
  add column min_group_size int not null default 5 check (min_group_size >= 5);
