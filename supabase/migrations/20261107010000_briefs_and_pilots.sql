-- The use case brief Bacon drafts and the AI lead confirms, kept on the use case itself.
alter table use_cases add column brief jsonb;
alter table use_cases add column brief_confirmed text[] not null default '{}';
alter table use_cases add column brief_written_at timestamptz;

-- A pilot's plan: when it starts, what counts as success, and who helps test it.
alter table pilots add column start_at date;
alter table pilots add column success_metric text;
alter table pilots add column testers text;
