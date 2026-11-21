-- A mapping round gets a purpose (docs/plan-interview-formaal.md). AI use cases stays the
-- default; "challenges" maps what makes the work harder: tasks, processes, and internal
-- communication and coordination. Existing rounds and findings keep working unchanged.

alter table mapping_rounds
  add column purpose text not null default 'ai_use_cases' check (purpose in ('ai_use_cases', 'challenges'));

-- What kind of challenge a finding is, which other departments it involves, and what kind of
-- fix it needs. other_teams holds department names from the organisation, never people.
alter table interview_findings
  add column kind text not null default 'task' check (kind in ('task', 'process', 'coordination')),
  add column other_teams text[] not null default '{}',
  add column fix text check (fix in ('ai', 'automation', 'process'));

-- Same as before, plus the three new fields. Unknown kinds and fixes fall back to safe values,
-- and other_teams keeps only departments that exist in the organisation (at most five).
create or replace function mapping_add_findings(p_interview uuid, p_org uuid, p_cards jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  card jsonb;
  v_lib text;
  v_use_case uuid;
  v_kind text;
  v_fix text;
  v_teams text[];
begin
  if jsonb_typeof(p_cards) <> 'array' or jsonb_array_length(p_cards) not between 1 and 12 then
    raise exception 'invalid cards';
  end if;
  for card in select * from jsonb_array_elements(p_cards) loop
    v_lib := nullif(card->>'libraryId', '');
    v_use_case := null;
    if v_lib is not null then
      update use_cases set mentions = mentions + 1
      where org_id = p_org and library_id = v_lib
      returning id into v_use_case;
    end if;
    v_kind := case when card->>'kind' in ('task', 'process', 'coordination') then card->>'kind' else 'task' end;
    v_fix := case when card->>'fix' in ('ai', 'automation', 'process') then card->>'fix' end;
    select coalesce(array_agg(distinct t.name), '{}') into v_teams
    from (select name from teams where org_id = p_org) t
    where jsonb_typeof(card->'otherTeams') = 'array'
      and t.name in (select jsonb_array_elements_text(card->'otherTeams') limit 5);
    insert into interview_findings (interview_id, task, minutes_per_week, suggestion, source, library_id, use_case_id, kind, other_teams, fix)
    values (
      p_interview,
      left(coalesce(card->>'title', ''), 80),
      greatest(0, least(coalesce(round((card->>'minutesPerWeek')::numeric)::int, 0), 3600)),
      nullif(left(coalesce(card->>'idea', ''), 160), ''),
      case when v_lib is null then 'typed' else 'library' end, v_lib, v_use_case,
      v_kind, v_teams, v_fix
    );
  end loop;
end;
$$;
revoke execute on function mapping_add_findings(uuid, uuid, jsonb) from public, anon, authenticated;

-- The employee's page learns the round's purpose, so it asks the right question.
create or replace function mapping_public(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'orgName', o.name,
    'question', r.question,
    'purpose', r.purpose,
    'deadline', r.deadline,
    'industry', r.industry,
    'language', o.locale,
    'open', r.status = 'open' and r.deadline >= current_date,
    'published', r.published_at is not null,
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = o.id), '[]'::jsonb)
  )
  from mapping_rounds r join organizations o on o.id = r.org_id
  where r.token = p_token;
$$;

-- What someone sent, now with the new fields, so editing keeps them.
create or replace function mapping_mine(p_token text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return null; end if;
  return jsonb_build_object(
    'team', (select name from teams where id = a.team_id),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'title', f.task, 'minutesPerWeek', f.minutes_per_week, 'idea', f.suggestion, 'libraryId', f.library_id,
        'kind', f.kind, 'otherTeams', to_jsonb(f.other_teams), 'fix', f.fix))
      from interview_findings f where f.interview_id = a.id
    ), '[]'::jsonb)
  );
end;
$$;
