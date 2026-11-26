-- The flows behind programmes: adding a company to a cluster, opening a stage (baseline, end,
-- follow-up) as a mapping round, and what the public pages learn from a link.

-- Adds a company to a cluster programme. The company gets its own organisation, one department
-- for the whole company, and an admin invite for its contact. The owner sees nothing from it
-- until that admin gives consent (programme_consent). Returns the org and the invite token.
create function programme_add_company(
  p_programme uuid, p_name text, p_team text, p_contact_name text, p_contact_email text, p_cohort text, p_track text
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  p programmes%rowtype;
  v_org uuid;
  v_token text;
begin
  select * into p from programmes where id = p_programme;
  if not found or not is_admin(p.owner_org_id) then raise exception 'not allowed'; end if;
  if p.scope <> 'cluster' then raise exception 'not a cluster'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 120 then raise exception 'invalid name'; end if;

  insert into organizations (name, locale) values (trim(p_name), p.locale) returning id into v_org;
  insert into teams (org_id, name) values (v_org, left(coalesce(nullif(trim(p_team), ''), 'All'), 60));
  insert into invites (org_id, role, expires_at) values (v_org, 'admin', now() + interval '30 days') returning token into v_token;
  insert into programme_orgs (programme_id, org_id, name, invite_token, cohort, track, contact_name, contact_email)
  values (p_programme, v_org, trim(p_name), v_token, nullif(left(trim(coalesce(p_cohort, '')), 60), ''), nullif(left(trim(coalesce(p_track, '')), 40), ''),
          nullif(left(trim(coalesce(p_contact_name, '')), 120), ''), nullif(left(trim(coalesce(p_contact_email, '')), 200), ''));
  return jsonb_build_object('orgId', v_org, 'inviteToken', v_token);
end;
$$;

-- Opens a stage for one participant as a mapping round tied to the programme, and closes the
-- participant's earlier open stage. Only the programme's owner can do it. Returns the token.
create function programme_open_stage(p_programme uuid, p_org uuid, p_stage text, p_purpose text, p_question text, p_deadline date) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  p programmes%rowtype;
  v_token text;
begin
  select * into p from programmes where id = p_programme;
  if not found or not is_admin(p.owner_org_id) then raise exception 'not allowed'; end if;
  if not exists (select 1 from programme_orgs where programme_id = p_programme and org_id = p_org) then raise exception 'not a participant'; end if;
  if p_stage not in ('baseline', 'end', 'followup') or p_purpose not in ('ai_use_cases', 'challenges') then raise exception 'invalid stage'; end if;

  update mapping_rounds set status = 'closed' where org_id = p_org and programme_id = p_programme and status = 'open';
  insert into mapping_rounds (org_id, programme_id, stage, purpose, question, deadline)
  values (p_org, p_programme, p_stage, p_purpose, left(coalesce(nullif(trim(p_question), ''), '-'), 200), greatest(p_deadline, current_date))
  returning token into v_token;
  return v_token;
end;
$$;

-- The employee's page learns about the programme when the round belongs to one: the profile,
-- the stage, the case context, and at the end or a follow-up the cards from the baseline.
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
        select jsonb_agg(jsonb_build_object('title', f.task, 'minutesPerWeek', f.minutes_per_week, 'isFocus', f.is_focus) order by f.is_focus desc, f.minutes_per_week desc)
        from interview_findings f
        join interviews i on i.id = f.interview_id
        join mapping_rounds b on b.id = i.round_id
        where b.programme_id = p.id and b.org_id = r.org_id and b.stage = 'baseline'
      ), '[]'::jsonb) end
    ) end
  )
  from mapping_rounds r
  join organizations o on o.id = r.org_id
  left join programmes p on p.id = r.programme_id
  where r.token = p_token;
$$;

-- The respondent's page: the programme, the check-in fields, the open stage's interview link,
-- and in ambassador mode the company's own numbers.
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
    'focus', (select f.task from interview_findings f join interviews i on i.id = f.interview_id join mapping_rounds b on b.id = i.round_id
              where b.programme_id = p.id and b.org_id = l.org_id and b.stage = 'baseline' and f.is_focus
              order by i.completed_at desc limit 1),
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

revoke execute on function programme_add_company(uuid, text, text, text, text, text, text) from public, anon;
revoke execute on function programme_open_stage(uuid, uuid, text, text, text, date) from public, anon;
grant execute on function programme_add_company(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function programme_open_stage(uuid, uuid, text, text, text, date) to authenticated;

-- The cards behind Minut-Tælleren and before/after, for the participants the caller may see.
-- Interview rows stay admin-only; this returns only titles, minutes and the focus flag, summed
-- per participant, stage and card title, never per interview or per person.
create function programme_cards(p_programme uuid) returns table (org_id uuid, stage text, title text, minutes_per_week int, hours_saved_per_week numeric, is_focus boolean, interviews int)
language sql stable security definer set search_path = public as $$
  select b.org_id, b.stage, f.task, sum(f.minutes_per_week)::int, sum(coalesce(f.hours_saved_per_week, 0)), bool_or(f.is_focus), count(distinct i.id)::int
  from mapping_rounds b
  join interviews i on i.round_id = b.id
  join interview_findings f on f.interview_id = i.id
  where b.programme_id = p_programme
    and (is_admin(b.org_id) or can_see_in_programme(p_programme, b.org_id))
  group by b.org_id, b.stage, f.task;
$$;
revoke execute on function programme_cards(uuid) from public, anon;
grant execute on function programme_cards(uuid) to authenticated;

-- The conversation stages per participant, for the owner to send the links. A token reveals
-- nothing about answers, so the owner may see it before consent.
create function programme_stages(p_programme uuid) returns table (org_id uuid, stage text, token text, open boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.org_id, r.stage, r.token, r.status = 'open' and r.deadline >= current_date, r.created_at
  from mapping_rounds r join programmes p on p.id = r.programme_id
  where r.programme_id = p_programme and is_admin(p.owner_org_id);
$$;
revoke execute on function programme_stages(uuid) from public, anon;
grant execute on function programme_stages(uuid) to authenticated;
