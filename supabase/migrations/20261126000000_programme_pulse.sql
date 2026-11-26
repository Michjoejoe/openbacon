-- The weekly pulse: one short form a week per company (or per department in employees mode).
-- Which AI tools they used, how much time AI saved, how far they got with their use cases (1-5)
-- and what they learned. It replaces the old routine check-in and reuses its table and its
-- capped insert (programme_checkin); a pulse answer carries "pulse": 1, so old check-ins are
-- never counted as pulse answers.
--
-- Answers are only read through programme_pulse_rows(), summed per participant and week after
-- the group floor. The owner no longer reads raw answers through row-level security, so free
-- text from one person can't reach them; in employees mode "learned" is only yes or no and is
-- counted. The share page and the respondent's page get the same sums.

-- Internal: the pulse per participant and week. No grants; called by the functions below.
create function programme_pulse_rows(p_programme uuid)
returns table (org_id uuid, period date, answers int, minutes int, progress numeric, tools jsonb, learned jsonb)
language sql stable security definer set search_path = public as $$
  with p as (select * from programmes where id = p_programme),
  raw as (
    select r.org_id, r.period, r.answers as a,
      row_number() over (partition by r.org_id, r.period order by r.created_at desc) as nth
    from programme_responses r
    where r.programme_id = p_programme and r.stage = 'checkin' and r.answers ? 'pulse'
  ),
  -- Ambassador mode: the latest answer in a week counts. Employees mode: every answer.
  picked as (select raw.* from raw, p where p.respondent_mode = 'employees' or raw.nth = 1),
  clean as (
    select org_id, period,
      case when jsonb_typeof(a->'minutes') = 'number' then least(greatest(round((a->>'minutes')::numeric), 0), 2400)::int else 0 end as minutes,
      case when jsonb_typeof(a->'progress') = 'number' and (a->>'progress')::numeric between 1 and 5 then (a->>'progress')::numeric end as progress,
      case when jsonb_typeof(a->'tools') = 'array' then a->'tools' else '[]'::jsonb end as tools,
      a->'learned' as learned
    from picked
  ),
  weeks as (
    select c.org_id, c.period, count(*)::int as answers, sum(c.minutes)::int as minutes, round(avg(c.progress), 1) as progress,
      count(*) filter (where c.learned = 'true'::jsonb)::int as learned_yes
    from clean c group by c.org_id, c.period
  )
  select w.org_id, w.period, w.answers, w.minutes, w.progress,
    -- Tool name -> how many answers named it, at most 20 per week.
    coalesce((
      select jsonb_object_agg(t.name, t.n)
      from (
        select min(btrim(x.v)) as name, count(*)::int as n
        from clean c2, jsonb_array_elements_text(case when jsonb_array_length(c2.tools) <= 20 then c2.tools else '[]'::jsonb end) as x(v)
        where c2.org_id = w.org_id and c2.period = w.period and btrim(x.v) <> '' and length(btrim(x.v)) <= 60
        group by lower(btrim(x.v)) order by 2 desc limit 20
      ) t
    ), '{}'::jsonb),
    case when p.respondent_mode = 'ambassador'
      then (select to_jsonb(left(btrim(c3.learned #>> '{}'), 300)) from clean c3
            where c3.org_id = w.org_id and c3.period = w.period and jsonb_typeof(c3.learned) = 'string' and btrim(c3.learned #>> '{}') <> '' limit 1)
      else to_jsonb(w.learned_yes) end
  from weeks w, p
  where p.respondent_mode = 'ambassador' or w.answers >= group_floor(w.org_id);
$$;
revoke execute on function programme_pulse_rows(uuid) from public, anon, authenticated;

-- The pulse for the programme's owner (with consent) and for each participant's own admins.
create function programme_pulse(p_programme uuid)
returns table (org_id uuid, period date, answers int, minutes int, progress numeric, tools jsonb, learned jsonb)
language sql stable security definer set search_path = public as $$
  select x.* from programme_pulse_rows(p_programme) x
  where is_admin(x.org_id) or can_see_in_programme(p_programme, x.org_id);
$$;
revoke execute on function programme_pulse(uuid) from public, anon;
grant execute on function programme_pulse(uuid) to authenticated;

-- Raw answers stay with the company's own admins; the owner gets sums from programme_pulse.
drop policy if exists "owner reads with consent" on programme_responses;

-- Same as in 20261124000300_programme_group_floor.sql, without the routine (focus, own
-- check-ins) and with what the pulse form needs: the company's baseline tools to pick from,
-- and whether the ambassador already answered this week.
create or replace function programme_public(p_key text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'programme', p.name,
    'orgName', o.name,
    'team', t.name,
    'language', p.locale,
    'respondentMode', p.respondent_mode,
    'startsOn', p.starts_on,
    'endsOn', p.ends_on,
    'running', p.status = 'running' and current_date between p.starts_on and p.ends_on,
    'config', p.config,
    'stage', (select jsonb_build_object('stage', r.stage, 'token', r.token) from mapping_rounds r
              where r.programme_id = p.id and r.org_id = l.org_id and r.status = 'open' and r.deadline >= current_date
              order by r.created_at desc limit 1),
    'baselineTools', coalesce((
      select jsonb_agg(x.name order by x.mentions desc, x.name)
      from (
        select min(tl.name) as name, count(distinct i.id) as mentions
        from interview_tools tl
        join interviews i on i.id = tl.interview_id
        join mapping_rounds b on b.id = i.round_id
        where b.programme_id = p.id and b.org_id = l.org_id and b.stage = 'baseline'
        group by lower(btrim(tl.name))
        having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(l.org_id)
        order by 2 desc, 1
        limit 12
      ) x
    ), '[]'::jsonb),
    'answered', p.respondent_mode = 'ambassador' and exists (
      select 1 from programme_responses r
      where r.programme_id = p.id and r.org_id = l.org_id and r.stage = 'checkin' and r.answers ? 'pulse'
        and r.period = date_trunc('week', current_date)::date
    )
  )
  from programme_links l
  join programmes p on p.id = l.programme_id
  join organizations o on o.id = l.org_id
  left join teams t on t.id = l.team_id
  where l.key_hash = encode(digest(p_key, 'sha256'), 'hex');
$$;

-- Same as in 20261125000000_interview_tools.sql, plus the weekly pulse.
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
    ), '[]'::jsonb),
    -- The weekly pulse per participant and week, already past the group floor.
    'pulse', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', x.org_id, 'period', x.period, 'answers', x.answers, 'minutes', x.minutes, 'progress', x.progress, 'tools', x.tools, 'learned', x.learned) order by x.period)
      from programme_pulse_rows(p.id) x join seen s on s.org_id = x.org_id
    ), '[]'::jsonb)
  )
  from p;
$$;
grant execute on function programme_share(text) to anon, authenticated;

