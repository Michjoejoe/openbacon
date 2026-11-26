-- Nobody selects programme_responses any more. 20261126000000_programme_pulse.sql dropped the
-- owner's policy, but a company's own admins could still select raw rows through row-level
-- security: per department and week, also for a department of one or two. The app reads the
-- pulse only through programme_pulse(), which sums after the group floor, so the policy goes.
-- Rows are written by programme_checkin() and read by the security definer functions.
drop policy if exists "company admins read" on programme_responses;
revoke all on table programme_responses from anon, authenticated;

-- In employees mode a card's focus flag needs as many people as the card itself, as in
-- mapping_public and programme_public. Before, one person choosing it set the flag.

-- Same as in 20261123010000_programme_flows.sql, plus the floor in employees mode.
create or replace function programme_cards(p_programme uuid) returns table (org_id uuid, stage text, title text, minutes_per_week int, hours_saved_per_week numeric, is_focus boolean, interviews int)
language sql stable security definer set search_path = public as $$
  select b.org_id, b.stage, f.task, sum(f.minutes_per_week)::int, sum(coalesce(f.hours_saved_per_week, 0)),
    case when p.respondent_mode = 'ambassador' then bool_or(f.is_focus)
         else count(distinct i.id) filter (where f.is_focus) >= group_floor(b.org_id) end,
    count(distinct i.id)::int
  from mapping_rounds b
  join programmes p on p.id = b.programme_id
  join interviews i on i.round_id = b.id
  join interview_findings f on f.interview_id = i.id
  where b.programme_id = p_programme
    and (is_admin(b.org_id) or can_see_in_programme(p_programme, b.org_id))
  group by b.org_id, b.stage, f.task, p.respondent_mode
  having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(b.org_id);
$$;

-- Same as in 20261126000000_programme_pulse.sql, with the focus rule for cards.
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
        select b.org_id, b.stage, f.task, sum(f.minutes_per_week)::int as minutes, sum(coalesce(f.hours_saved_per_week, 0)) as saved, case when p.respondent_mode = 'ambassador' then bool_or(f.is_focus) else count(distinct i.id) filter (where f.is_focus) >= s.floor end as focus, count(distinct i.id)::int as interviews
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
