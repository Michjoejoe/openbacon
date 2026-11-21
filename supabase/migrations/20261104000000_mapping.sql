-- Mapping: one link for the whole company, one small box for each employee.
-- Answers belong to a department, never to a person. The text people type is never stored,
-- only the cards they approve.

create table mapping_rounds (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  token text not null unique default encode(gen_random_bytes(12), 'hex'),
  question text not null,
  deadline date not null,
  industry text,
  status text not null default 'open' check (status in ('open', 'closed')),
  grouped_at timestamptz,
  created_at timestamptz not null default now()
);

-- One open round per organisation.
create unique index mapping_rounds_one_open on mapping_rounds (org_id) where status = 'open';

alter table mapping_rounds enable row level security;
create policy "members read" on mapping_rounds for select using (is_member(org_id));
create policy "admins write" on mapping_rounds for all using (is_admin(org_id)) with check (is_admin(org_id));

alter table interviews
  add column round_id uuid references mapping_rounds on delete set null,
  add column mode text not null default 'interview' check (mode in ('interview', 'quick'));

alter table use_cases
  add column origin text not null default 'interview' check (origin in ('interview', 'library', 'typed')),
  add column library_id text;

create unique index use_cases_library on use_cases (org_id, library_id) where library_id is not null;

alter table interview_findings
  add column source text not null default 'interview' check (source in ('interview', 'library', 'typed')),
  add column library_id text,
  add column use_case_id uuid references use_cases on delete set null;

-- Admins link findings to the use case they became. Nothing else about a finding can change.
create policy "admins link findings" on interview_findings for update
  using (exists (select 1 from interviews i where i.id = interview_id and is_admin(i.org_id)))
  with check (exists (select 1 from interviews i where i.id = interview_id and is_admin(i.org_id)));

-- What the employee's page needs. Only a round's token gives an answer.
create function mapping_public(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'orgName', o.name,
    'question', r.question,
    'deadline', r.deadline,
    'industry', r.industry,
    'language', o.locale,
    'open', r.status = 'open' and r.deadline >= current_date,
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = o.id), '[]'::jsonb)
  )
  from mapping_rounds r join organizations o on o.id = r.org_id
  where r.token = p_token;
$$;

-- Saves one person's approved cards under their department. Employees have no account, so
-- the token is the only credential, and nothing about the person is stored.
create function mapping_submit(p_token text, p_team text, p_cards jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r mapping_rounds%rowtype;
  v_team uuid;
  v_interview uuid;
  v_min int;
  v_responses int;
  card jsonb;
  v_lib text;
  v_use_case uuid;
  v_source text;
  v_same jsonb;
begin
  select * into r from mapping_rounds where token = p_token and status = 'open' and deadline >= current_date;
  if not found then raise exception 'closed'; end if;

  select id into v_team from teams where org_id = r.org_id and name = p_team;
  if v_team is null then raise exception 'unknown team'; end if;

  if jsonb_typeof(p_cards) <> 'array' or jsonb_array_length(p_cards) not between 1 and 12 then
    raise exception 'invalid cards';
  end if;

  insert into interviews (org_id, team_id, status, language, completed_at, round_id, mode)
  select r.org_id, v_team, 'completed', o.locale, now(), r.id, 'quick'
  from organizations o where o.id = r.org_id
  returning id into v_interview;

  for card in select * from jsonb_array_elements(p_cards) loop
    v_lib := nullif(card->>'libraryId', '');
    v_source := case when v_lib is null then 'typed' else 'library' end;
    v_use_case := null;
    if v_lib is not null then
      update use_cases set mentions = mentions + 1
      where org_id = r.org_id and library_id = v_lib
      returning id into v_use_case;
    end if;

    insert into interview_findings (interview_id, task, minutes_per_week, suggestion, source, library_id, use_case_id)
    values (
      v_interview,
      left(coalesce(card->>'title', ''), 80),
      greatest(0, least(coalesce((card->>'minutesPerWeek')::int, 0), 3600)),
      nullif(left(coalesce(card->>'idea', ''), 160), ''),
      v_source, v_lib, v_use_case
    );
  end loop;

  select min_group_size into v_min from organizations where id = r.org_id;
  select count(*) into v_responses from interviews where round_id = r.id and team_id = v_team;

  -- How many others said the same. Only once the department is big enough to stay anonymous.
  if v_responses >= v_min then
    select coalesce(jsonb_object_agg(library_id, n - 1), '{}'::jsonb) into v_same
    from (
      select f.library_id, count(*) as n
      from interview_findings f join interviews i on i.id = f.interview_id
      where i.round_id = r.id and i.team_id = v_team and f.library_id is not null
      group by f.library_id
    ) s;
  end if;

  return jsonb_build_object('teamResponses', v_responses, 'minGroupSize', v_min, 'same', coalesce(v_same, '{}'::jsonb));
end;
$$;

revoke execute on function mapping_public(text) from public;
revoke execute on function mapping_submit(text, text, jsonb) from public;
grant execute on function mapping_public(text) to anon, authenticated;
grant execute on function mapping_submit(text, text, jsonb) to anon, authenticated;
