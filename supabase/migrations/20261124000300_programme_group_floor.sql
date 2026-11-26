-- The public programme and mapping functions only send aggregates, and only above the
-- minimum group size of the organisation the data belongs to (CLAUDE.md: "Ingen resultater
-- under minimumsgruppen"). They are SECURITY DEFINER and callable with the anon key, so the
-- floor has to hold here, not in the app.
--
-- Before:
--   * mapping_public sent every baseline card per interview, across all departments.
--   * programme_public sent one interview's focus card.
--   * programme_share sent every raw check-in (free text, department, period) and used the
--     owner's min_group_size for other companies' cards.
--
-- After:
--   * Cards are summed per title. In employees mode a title only leaves the database when at
--     least group_floor(org) interviews named it; the focus only when that many chose it.
--   * programme_share sends tallies per unit and period (answers, used, minutes), never the
--     answers themselves. In employees mode a department's period counts from the floor;
--     smaller departments are pooled per period as 'Across the company' (ACROSS_COMPANY in
--     web/src/lib/mapping/catalogue.ts, shown as "Andre afdelinger") when the pool reaches it.
--   * Ambassador mode is the one exception (one person answers for the company, shown per
--     company), as before. Its free text still never leaves the database.

-- MIN_GROUP_SIZE (web/src/lib/privacy.ts) or the organisation's own, if higher.
create function group_floor(p_org uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(5, coalesce((select min_group_size from organizations where id = p_org), 5));
$$;
revoke execute on function group_floor(uuid) from public, anon, authenticated;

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
      ), '[]'::jsonb) end
    ) end
  )
  from mapping_rounds r
  join organizations o on o.id = r.org_id
  left join programmes p on p.id = r.programme_id
  where r.token = p_token;
$$;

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
    -- The ambassador's own focus, or in employees mode the focus enough people chose.
    'focus', (select min(f.task) from interview_findings f join interviews i on i.id = f.interview_id join mapping_rounds b on b.id = i.round_id
              where b.programme_id = p.id and b.org_id = l.org_id and b.stage = 'baseline' and f.is_focus
              group by lower(trim(f.task))
              having p.respondent_mode = 'ambassador' or count(distinct i.id) >= group_floor(l.org_id)
              order by case when p.respondent_mode = 'employees' then count(distinct i.id) else 0 end desc, max(i.completed_at) desc nulls last
              limit 1),
    'own', case when p.respondent_mode = 'ambassador' then (
      select jsonb_build_object(
        'checkins', count(*),
        'minutes', coalesce(sum(case when jsonb_typeof(r.answers->'minutes') = 'number' then least(greatest((r.answers->>'minutes')::numeric, 0), 3600) else 0 end), 0)::int)
      from programme_responses r where r.programme_id = p.id and r.org_id = l.org_id and r.stage = 'checkin'
    ) end
  )
  from programme_links l
  join programmes p on p.id = l.programme_id
  join organizations o on o.id = l.org_id
  left join teams t on t.id = l.team_id
  where l.key_hash = encode(digest(p_key, 'sha256'), 'hex');
$$;

create or replace function programme_share(p_key text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with p as (
    select * from programmes where share_key_hash = encode(digest(p_key, 'sha256'), 'hex')
  ),
  seen as (
    select po.*, group_floor(po.org_id) as floor from programme_orgs po join p on p.id = po.programme_id
    where po.org_id = p.owner_org_id or (po.consent_at is not null and po.revoked_at is null)
  ),
  -- The check-in fields the numbers come from, as in web/src/lib/programmes/progress.ts.
  fields as (
    select
      coalesce((select f->>'id' from p, jsonb_array_elements(case when jsonb_typeof(p.config->'checkin') = 'array' then p.config->'checkin' else '[]'::jsonb end) f where f->>'type' = 'yes_no' limit 1), 'used') as used,
      coalesce((select f->>'id' from p, jsonb_array_elements(case when jsonb_typeof(p.config->'checkin') = 'array' then p.config->'checkin' else '[]'::jsonb end) f where f->>'type' = 'minutes' limit 1), 'minutes') as minutes
  ),
  checkins as (
    select r.org_id, t.name as team, r.period, s.floor,
      coalesce((r.answers -> (select used from fields)) in ('true'::jsonb, '"yes"'::jsonb), false)::int as used,
      case when jsonb_typeof(r.answers->(select minutes from fields)) = 'number'
        then least(greatest(round((r.answers->>(select minutes from fields))::numeric), 0), 3600)::int else 0 end as minutes,
      row_number() over (partition by r.org_id, r.period order by r.created_at desc) as nth
    from programme_responses r
    join seen s on s.org_id = r.org_id
    left join teams t on t.id = r.team_id and t.org_id = r.org_id
    where r.programme_id = (select id from p) and r.stage = 'checkin'
  ),
  -- Employees mode: per department and period, then the small ones pooled per company and period.
  per_team as (
    select org_id, team, period, floor, count(*)::int as n, sum(used)::int as used, sum(minutes)::int as minutes
    from checkins group by org_id, team, period, floor
  ),
  tallies as (
    -- Ambassador mode: the latest answer in a period counts, as in the app.
    select c.org_id, null::text as team, c.period, 1 as n, c.used, c.minutes
    from checkins c, p where p.respondent_mode = 'ambassador' and c.nth = 1
    union all
    select t.org_id, t.team, t.period, t.n, t.used, t.minutes
    from per_team t, p where p.respondent_mode = 'employees' and t.team is not null and t.n >= t.floor
    union all
    select t.org_id, 'Across the company', t.period, sum(t.n)::int, sum(t.used)::int, sum(t.minutes)::int
    from per_team t, p where p.respondent_mode = 'employees' and (t.team is null or t.n < t.floor)
    group by t.org_id, t.period, t.floor
    having sum(t.n) >= t.floor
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
    -- Every row below already passed its own company's floor; this is the lowest of them.
    'minGroupSize', coalesce((select min(floor) from seen), 5),
    'participants', coalesce((select jsonb_agg(jsonb_build_object('orgId', s.org_id, 'name', s.name, 'cohort', s.cohort, 'track', s.track) order by s.name) from seen s), '[]'::jsonb),
    'teams', case when p.respondent_mode = 'employees'
      then coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = p.owner_org_id), '[]'::jsonb) else '[]'::jsonb end,
    'tallies', coalesce((
      select jsonb_agg(jsonb_build_object('orgId', x.org_id, 'team', x.team, 'period', x.period, 'answers', x.n, 'used', x.used, 'minutes', x.minutes) order by x.period)
      from tallies x
    ), '[]'::jsonb),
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
        -- In employees mode a card only leaves the database when enough people in that company named it.
        having p.respondent_mode = 'ambassador' or count(distinct i.id) >= s.floor
      ) c
    ), '[]'::jsonb)
  )
  from p;
$$;
grant execute on function programme_share(text) to anon, authenticated;
