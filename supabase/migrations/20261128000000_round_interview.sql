-- The interview plan of a mapping round. Bacon proposes it and the AI lead can edit it: what the
-- answers are for (the goal, never shown to employees), how long the interview is, the points to
-- cover with a depth and what a good answer contains, and a short context.
-- A follow-up round points to the round it follows (its baseline), inherits the plan and lets the
-- interviewer ask about the baseline's tasks and tools again, so before and after can be compared.
-- The plan is data for the interviewer, never instructions: it is added after the fixed rules.

alter table mapping_rounds
  add column minutes int not null default 10 check (minutes in (5, 10, 15, 20)),
  -- The purpose's standard points come first, then up to five of the AI lead's own:
  -- [{ "text", "depth": "short" | "some" | "deep", "good", "standard" }].
  add column points jsonb not null default '[]' check (jsonb_typeof(points) = 'array' and jsonb_array_length(points) <= 8 and length(points::text) <= 6000),
  add column goal text check (char_length(goal) <= 300),
  add column context text check (char_length(context) <= 600),
  add column follows_round_id uuid references mapping_rounds(id) on delete set null;
create index mapping_rounds_follows_round_id_idx on mapping_rounds (follows_round_id);

-- A round can only follow a closed round of the same organisation, and not itself.
create function mapping_rounds_follows_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.follows_round_id is null then return new; end if;
  if new.follows_round_id = new.id or not exists (
    select 1 from mapping_rounds b where b.id = new.follows_round_id and b.org_id = new.org_id and b.status = 'closed'
  ) then
    raise exception 'a round can only follow a closed round of the same organisation';
  end if;
  return new;
end;
$$;
revoke execute on function mapping_rounds_follows_check() from public, anon, authenticated;
create trigger mapping_rounds_follows_check before insert or update of follows_round_id on mapping_rounds
  for each row execute function mapping_rounds_follows_check();

-- Same as in 20261125000000_interview_tools.sql, plus the round's plan. A follow-up round gets
-- its baseline's tasks and tools, summed per task or tool and only above the group floor, like a
-- programme's end measurement.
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
    'minutes', r.minutes,
    'points', r.points,
    'goal', r.goal,
    'context', r.context,
    'followUp', case when r.follows_round_id is null or r.programme_id is not null then null else jsonb_build_object(
      'baselineCards', coalesce((
        select jsonb_agg(jsonb_build_object('title', c.title, 'minutesPerWeek', c.minutes) order by c.mentions desc, c.minutes desc)
        from (
          select min(f.task) as title, round(avg(f.minutes_per_week))::int as minutes, count(distinct i.id) as mentions
          from interview_findings f
          join interviews i on i.id = f.interview_id
          join mapping_rounds b on b.id = i.round_id
          where b.id = r.follows_round_id and b.org_id = r.org_id
          group by lower(btrim(f.task))
          having count(distinct i.id) >= group_floor(r.org_id)
          order by 3 desc, 2 desc
          limit 12
        ) c
      ), '[]'::jsonb),
      'baselineTools', coalesce((
        select jsonb_agg(jsonb_build_object('name', x.name, 'usedFor', x.used_for) order by x.mentions desc, x.name)
        from (
          select min(t.name) as name, min(t.used_for) as used_for, count(distinct i.id) as mentions
          from interview_tools t
          join interviews i on i.id = t.interview_id
          join mapping_rounds b on b.id = i.round_id
          where b.id = r.follows_round_id and b.org_id = r.org_id
          group by lower(btrim(t.name))
          having count(distinct i.id) >= group_floor(r.org_id)
          order by 3 desc, 1
          limit 12
        ) x
      ), '[]'::jsonb)
    ) end,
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

-- What a follow-up measures besides time: whether AI is used for a task now, which of the round's
-- points an interview covered, and what the interviewer noticed that is not a task (a blocker, an
-- idea, a pattern, a quote without names). All of it sits on the answer, never on a person.
alter table interview_findings add column ai_in_use boolean;
alter table interviews add column point_coverage jsonb check (point_coverage is null or (jsonb_typeof(point_coverage) = 'object' and length(point_coverage::text) <= 400));

create table interview_insights (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  kind text not null check (kind in ('blocker', 'idea', 'pattern', 'quote')),
  text text not null check (char_length(text) between 1 and 200),
  point int check (point between 1 and 8),
  created_at timestamptz not null default now()
);
create index interview_insights_interview_id_idx on interview_insights (interview_id);
create index interview_insights_org_id_idx on interview_insights (org_id);

-- One row is one person's answer, so only admins read rows, as with the cards and tools.
alter table interview_insights enable row level security;
create policy "admins read" on interview_insights for select using (is_admin(org_id));
revoke all on interview_insights from anon;
revoke insert, update, delete, truncate, trigger, references on interview_insights from authenticated;
grant select on interview_insights to authenticated;

-- Adds the interviewer's notes to an answer the employee just sent, found by the round's token
-- and the answer's own key: insights (replacing earlier ones), which points were covered, and
-- whether AI is used for each task, matched on the card's title.
create function mapping_add_notes(p_token text, p_key text, p_insights jsonb, p_coverage jsonb, p_ai_in_use jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  if jsonb_typeof(p_insights) <> 'array' or jsonb_array_length(p_insights) > 12 or length(p_insights::text) > 4000
     or jsonb_typeof(p_coverage) <> 'object' or length(p_coverage::text) > 400
     or jsonb_typeof(p_ai_in_use) <> 'array' or jsonb_array_length(p_ai_in_use) > 40 or length(p_ai_in_use::text) > 6000 then
    raise exception 'invalid notes';
  end if;
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return false; end if;

  delete from interview_insights where interview_id = a.id;
  insert into interview_insights (org_id, interview_id, kind, text, point)
  select a.org_id, a.id, x->>'kind', left(btrim(x->>'text'), 200),
    case when jsonb_typeof(x->'point') = 'number' and (x->>'point')::numeric between 1 and 8 then (x->>'point')::int end
  from jsonb_array_elements(p_insights) x
  where jsonb_typeof(x) = 'object' and x->>'kind' in ('blocker', 'idea', 'pattern', 'quote') and coalesce(btrim(x->>'text'), '') <> '';

  update interviews set point_coverage = (
    select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each_text(p_coverage) as e(k, v)
    where k ~ '^[1-8]$' and v in ('partial', 'complete')
  ) where id = a.id;

  update interview_findings f set ai_in_use = (x->>'aiInUse')::boolean
  from jsonb_array_elements(p_ai_in_use) x
  where f.interview_id = a.id and jsonb_typeof(x->'aiInUse') = 'boolean' and lower(btrim(f.task)) = lower(btrim(x->>'title'));
  return true;
end;
$$;
revoke execute on function mapping_add_notes(text, text, jsonb, jsonb, jsonb) from public;
grant execute on function mapping_add_notes(text, text, jsonb, jsonb, jsonb) to anon, authenticated;
