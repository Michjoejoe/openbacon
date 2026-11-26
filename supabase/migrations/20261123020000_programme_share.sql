-- A read-only link to a programme's overview for a steering group without a Bacon account.
-- The owner turns it on and off. It shows only companies that have consented, only per company
-- (ambassador mode) or per department with enough answers (employees mode, checked in the app
-- and here), and never contact details, links or invites.

alter table programmes
  add column share_id uuid,
  add column share_key_hash text unique;

create function programme_share(p_key text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with p as (
    select * from programmes where share_key_hash = encode(digest(p_key, 'sha256'), 'hex')
  ),
  seen as (
    select po.* from programme_orgs po join p on p.id = po.programme_id
    where po.org_id = p.owner_org_id or (po.consent_at is not null and po.revoked_at is null)
  ),
  floor as (
    select greatest(5, coalesce(o.min_group_size, 5)) as n from p join organizations o on o.id = p.owner_org_id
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
    'minGroupSize', (select n from floor),
    'participants', coalesce((select jsonb_agg(jsonb_build_object('orgId', s.org_id, 'name', s.name, 'cohort', s.cohort, 'track', s.track) order by s.name) from seen s), '[]'::jsonb),
    'teams', case when p.respondent_mode = 'employees'
      then coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = p.owner_org_id), '[]'::jsonb) else '[]'::jsonb end,
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', r.org_id, 'team', t.name, 'stage', r.stage, 'period', r.period, 'answers', r.answers))
      from programme_responses r left join teams t on t.id = r.team_id
      where r.programme_id = p.id and r.org_id in (select org_id from seen)
    ), '[]'::jsonb),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', c.org_id, 'stage', c.stage, 'title', c.task, 'minutesPerWeek', c.minutes, 'hoursSavedPerWeek', c.saved, 'isFocus', c.focus, 'interviews', c.interviews))
      from (
        select b.org_id, b.stage, f.task, sum(f.minutes_per_week)::int as minutes, sum(coalesce(f.hours_saved_per_week, 0)) as saved, bool_or(f.is_focus) as focus, count(distinct i.id)::int as interviews
        from mapping_rounds b join interviews i on i.round_id = b.id join interview_findings f on f.interview_id = i.id
        where b.programme_id = p.id and b.org_id in (select org_id from seen)
        group by b.org_id, b.stage, f.task
        -- In employees mode a card only leaves the database when enough people named it.
        having p.respondent_mode = 'ambassador' or count(distinct i.id) >= (select n from floor)
      ) c
    ), '[]'::jsonb)
  )
  from p;
$$;
grant execute on function programme_share(text) to anon, authenticated;
