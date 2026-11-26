-- The AI tools people use, recorded in a programme conversation next to the cards: which tool,
-- what for, how many use it and what it gives them. A programme's baseline answers where a
-- company is now (tools and heavy tasks); there are no weekly check-ins any more, so the share
-- page returns tools instead of check-in tallies. The check-in tables and functions stay in
-- place, unused, so no answer already given is lost.

create table interview_tools (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  used_for text check (char_length(used_for) <= 160),
  users int check (users between 1 and 10000),
  value text check (char_length(value) <= 200),
  minutes_saved_per_week int check (minutes_saved_per_week between 0 and 2400),
  created_at timestamptz not null default now()
);
create index interview_tools_interview_id_idx on interview_tools (interview_id);
create index interview_tools_org_id_idx on interview_tools (org_id);

-- One row is one person's answer, so only admins read rows; everyone else gets sums from the
-- functions below, behind the same group limits as the cards.
alter table interview_tools enable row level security;
create policy "admins read" on interview_tools for select using (is_admin(org_id));
revoke all on interview_tools from anon;
revoke insert, update, delete, truncate, trigger, references on interview_tools from authenticated;

-- Adds the tools to an answer the employee just sent, found by the round's token and the
-- answer's own key. Replaces earlier tools on that answer. At most 12, every field trimmed.
create function mapping_add_tools(p_token text, p_key text, p_tools jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  if jsonb_typeof(p_tools) <> 'array' or jsonb_array_length(p_tools) > 12 or length(p_tools::text) > 8000 then
    raise exception 'invalid tools';
  end if;
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return false; end if;

  delete from interview_tools where interview_id = a.id;
  insert into interview_tools (org_id, interview_id, name, used_for, users, value, minutes_saved_per_week)
  select a.org_id, a.id,
    left(btrim(t->>'name'), 60),
    nullif(left(btrim(coalesce(t->>'usedFor', '')), 160), ''),
    case when jsonb_typeof(t->'users') = 'number' then least(greatest(round((t->>'users')::numeric), 1), 10000)::int end,
    nullif(left(btrim(coalesce(t->>'value', '')), 200), ''),
    case when jsonb_typeof(t->'minutesSavedPerWeek') = 'number' then least(greatest(round((t->>'minutesSavedPerWeek')::numeric), 0), 2400)::int end
  from jsonb_array_elements(p_tools) t
  where jsonb_typeof(t) = 'object' and coalesce(btrim(t->>'name'), '') <> '';
  return true;
end;
$$;
revoke execute on function mapping_add_tools(text, text, jsonb) from public;
grant execute on function mapping_add_tools(text, text, jsonb) to anon, authenticated;

-- The tools per participant and stage, for the programme's owner and the participant itself.
-- Summed per tool name, never per interview or person. In employees mode a tool only shows
-- when enough people in that company named it.
create function programme_tools(p_programme uuid) returns table (org_id uuid, stage text, name text, used_for text[], users int, value text[], minutes_saved_per_week int, interviews int)
language sql stable security definer set search_path = public as $$
  select b.org_id, b.stage, min(t.name),
    (array_agg(distinct t.used_for) filter (where t.used_for is not null))[1:3],
    sum(t.users)::int,
    (array_agg(distinct t.value) filter (where t.value is not null))[1:3],
    sum(coalesce(t.minutes_saved_per_week, 0))::int,
    count(distinct i.id)::int
  from mapping_rounds b
  join programmes p on p.id = b.programme_id
  join interviews i on i.round_id = b.id
  join interview_tools t on t.interview_id = i.id
  where b.programme_id = p_programme
    and (is_admin(b.org_id) or can_see_in_programme(p_programme, b.org_id))
  group by b.org_id, b.stage, lower(btrim(t.name)), p.respondent_mode
  having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(b.org_id);
$$;
revoke execute on function programme_tools(uuid) from public, anon;
grant execute on function programme_tools(uuid) to authenticated;

-- Same as in 20261124000300_programme_group_floor.sql, plus the baseline tools at the end and
-- follow-up, so the interviewer can ask about the same tools again.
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
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = o.id), '[]'::jsonb),
    'programme', case when p.id is null then null else jsonb_build_object(
      'profileId', p.config->'profile'->>'id',
      'profileVersion', (p.config->'profile'->>'version')::int,
      'stage', r.stage,
      'context', p.config->>'context',
      'respondentMode', p.respondent_mode,
      'baselineCards', case when r.stage = 'baseline' then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('title', c.title, 'minutesPerWeek', c.minutes, 'isFocus', c.focus) order by c.focus desc, c.mentions desc, c.minutes desc)
        from (
          select min(f.task) as title,
                 round(avg(f.minutes_per_week))::int as minutes,
                 case when p.respondent_mode = 'ambassador' then bool_or(f.is_focus)
                      else count(distinct i.id) filter (where f.is_focus) >= group_floor(r.org_id) end as focus,
                 count(distinct i.id) as mentions
          from interview_findings f
          join interviews i on i.id = f.interview_id
          join mapping_rounds b on b.id = i.round_id
          where b.programme_id = p.id and b.org_id = r.org_id and b.stage = 'baseline'
          group by lower(trim(f.task))
          having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(r.org_id)
          order by 3 desc, 4 desc, 2 desc
          limit 12
        ) c
      ), '[]'::jsonb) end,
      'baselineTools', case when r.stage = 'baseline' then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('name', x.name, 'usedFor', x.used_for) order by x.mentions desc, x.name)
        from (
          select min(t.name) as name, min(t.used_for) as used_for, count(distinct i.id) as mentions
          from interview_tools t
          join interviews i on i.id = t.interview_id
          join mapping_rounds b on b.id = i.round_id
          where b.programme_id = p.id and b.org_id = r.org_id and b.stage = 'baseline'
          group by lower(btrim(t.name))
          having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(r.org_id)
          order by 3 desc, 1
          limit 12
        ) x
      ), '[]'::jsonb) end
    ) end
  )
  from mapping_rounds r
  join organizations o on o.id = r.org_id
  left join programmes p on p.id = r.programme_id
  where r.token = p_token;
$$;

-- Same as in 20261124000300_programme_group_floor.sql, with the AI tools instead of the
-- check-in tallies. Every row passes its company's group floor before it leaves the database.
create or replace function programme_share(p_key text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with p as (
    select * from programmes where share_key_hash = encode(digest(p_key, 'sha256'), 'hex')
  ),
  seen as (
    select po.*, group_floor(po.org_id) as floor from programme_orgs po join p on p.id = po.programme_id
    where po.org_id = p.owner_org_id or (po.consent_at is not null and po.revoked_at is null)
  )
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'scope', p.scope,
    'respondentMode', p.respondent_mode,
    'locale', p.locale,
    'startsOn', p.starts_on,
    'endsOn', p.ends_on,
    'status', p.status,
    'config', p.config,
    'minGroupSize', coalesce((select min(floor) from seen), 5),
    'participants', coalesce((select jsonb_agg(jsonb_build_object('orgId', s.org_id, 'name', s.name, 'cohort', s.cohort, 'track', s.track) order by s.name) from seen s), '[]'::jsonb),
    'teams', case when p.respondent_mode = 'employees'
      then coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = p.owner_org_id), '[]'::jsonb) else '[]'::jsonb end,
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', c.org_id, 'stage', c.stage, 'title', c.task, 'minutesPerWeek', c.minutes, 'hoursSavedPerWeek', c.saved, 'isFocus', c.focus, 'interviews', c.interviews))
      from (
        select b.org_id, b.stage, f.task, sum(f.minutes_per_week)::int as minutes, sum(coalesce(f.hours_saved_per_week, 0)) as saved, bool_or(f.is_focus) as focus, count(distinct i.id)::int as interviews
        from mapping_rounds b
        join seen s on s.org_id = b.org_id
        join interviews i on i.round_id = b.id
        join interview_findings f on f.interview_id = i.id
        where b.programme_id = p.id
        group by b.org_id, b.stage, f.task, s.floor
        having p.respondent_mode = 'ambassador' or count(distinct i.id) >= s.floor
      ) c
    ), '[]'::jsonb),
    'tools', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', x.org_id, 'stage', x.stage, 'name', x.name, 'usedFor', x.used_for, 'users', x.users, 'value', x.value, 'minutesSavedPerWeek', x.saved, 'interviews', x.interviews))
      from (
        select b.org_id, b.stage, min(t.name) as name,
          to_jsonb((array_agg(distinct t.used_for) filter (where t.used_for is not null))[1:3]) as used_for,
          sum(t.users)::int as users,
          to_jsonb((array_agg(distinct t.value) filter (where t.value is not null))[1:3]) as value,
          sum(coalesce(t.minutes_saved_per_week, 0))::int as saved,
          count(distinct i.id)::int as interviews
        from mapping_rounds b
        join seen s on s.org_id = b.org_id
        join interviews i on i.round_id = b.id
        join interview_tools t on t.interview_id = i.id
        where b.programme_id = p.id
        group by b.org_id, b.stage, lower(btrim(t.name)), s.floor
        having p.respondent_mode = 'ambassador' or count(distinct i.id) >= s.floor
      ) x
    ), '[]'::jsonb)
  )
  from p;
$$;
grant execute on function programme_share(text) to anon, authenticated;
