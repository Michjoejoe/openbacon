-- Limits on how many answers one link can take, so nobody can pad a department past the
-- minimum group size with made-up answers. mapping_submit and programme_checkin take only a
-- token or key, so the limits live here, next to the insert.
--
--   * A department never gets more answers than it has people (teams.headcount, when known),
--     plus a little slack for a headcount that is out of date.
--   * A pace per hour: per department, per round or per link. Generous for a real team
--     answering after a meeting, slow for a script.
--   * An advisory lock per department or link, so parallel calls can't slip past a count.
--
-- Without a headcount the pace is the only bound; the app asks for headcounts in the start plan.
-- A refused answer raises 'too many answers' (errcode P0001), which the app shows as "busy".

-- headcount + 10 %, at least 2 extra. Null when the headcount is unknown.
create function answer_cap(p_headcount int) returns int
language sql immutable as $$
  select case when coalesce(p_headcount, 0) > 0 then p_headcount + greatest(2, ceil(p_headcount * 0.1)::int) end;
$$;
revoke execute on function answer_cap(int) from public, anon, authenticated;

-- Same as in 20261105020000_edit_answers.sql, plus the limits and group_floor().
create or replace function mapping_submit(p_token text, p_team text, p_cards jsonb, p_mode text default 'quick') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  r mapping_rounds%rowtype;
  v_team uuid;
  v_headcount int;
  v_interview uuid;
  v_min int;
  v_responses int;
  v_same jsonb;
  v_key text := encode(gen_random_bytes(24), 'hex');
begin
  select * into r from mapping_rounds where token = p_token and status = 'open' and deadline >= current_date;
  if not found then raise exception 'closed'; end if;

  select id, headcount into v_team, v_headcount from teams where org_id = r.org_id and name = p_team;
  if v_team is null then raise exception 'unknown team'; end if;

  perform pg_advisory_xact_lock(hashtextextended('mapping_submit:' || r.id::text || ':' || v_team::text, 0));
  if (select count(*) from interviews where round_id = r.id and team_id = v_team) >= answer_cap(v_headcount)
     or (select count(*) from interviews where round_id = r.id and team_id = v_team and sent_at > now() - interval '1 hour') >= greatest(10, coalesce(v_headcount, 0))
     or (select count(*) from interviews where round_id = r.id and sent_at > now() - interval '1 hour')
        >= (select greatest(30, coalesce(o.size, 0)) from organizations o where o.id = r.org_id) then
    raise exception 'too many answers';
  end if;

  insert into interviews (org_id, team_id, status, language, completed_at, round_id, mode, edit_key_hash)
  select r.org_id, v_team, 'completed', o.locale, now(), r.id, case when p_mode = 'interview' then 'interview' else 'quick' end, encode(digest(v_key, 'sha256'), 'hex')
  from organizations o where o.id = r.org_id
  returning id into v_interview;

  perform mapping_add_findings(v_interview, r.org_id, p_cards);

  v_min := group_floor(r.org_id);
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

  return jsonb_build_object('teamResponses', v_responses, 'minGroupSize', v_min, 'same', coalesce(v_same, '{}'::jsonb), 'editKey', v_key);
end;
$$;

-- Same as in 20261123000000_programmes.sql, plus the limits. An ambassador may correct an
-- answer a few times in a period (the latest counts); a department link takes at most one
-- answer per person in a period.
create or replace function programme_checkin(p_key text, p_period date, p_answers jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  l programme_links%rowtype;
  p programmes%rowtype;
  v_people int;
  v_period_cap int;
  v_hour_cap int;
begin
  select * into l from programme_links where key_hash = encode(digest(p_key, 'sha256'), 'hex');
  if not found then raise exception 'unknown link'; end if;
  select * into p from programmes where id = l.programme_id;
  if p.status <> 'running' or p_period not between p.starts_on - 7 and p.ends_on + 7 then raise exception 'closed'; end if;
  if jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 4000 then raise exception 'invalid answers'; end if;

  if l.kind = 'ambassador' or p.respondent_mode = 'ambassador' then
    v_period_cap := 5;
    v_hour_cap := 5;
  else
    v_people := case when l.team_id is not null then (select headcount from teams where id = l.team_id)
                     else (select size from organizations where id = l.org_id) end;
    v_period_cap := coalesce(answer_cap(v_people), 60);
    v_hour_cap := greatest(10, coalesce(v_people, 0));
  end if;

  perform pg_advisory_xact_lock(hashtextextended('programme_checkin:' || l.id::text, 0));
  if (select count(*) from programme_responses r
      where r.programme_id = l.programme_id and r.org_id = l.org_id and r.team_id is not distinct from l.team_id
        and r.stage = 'checkin' and r.period = p_period) >= v_period_cap
     or (select count(*) from programme_responses r
      where r.programme_id = l.programme_id and r.org_id = l.org_id and r.team_id is not distinct from l.team_id
        and r.created_at > now() - interval '1 hour') >= v_hour_cap then
    raise exception 'too many answers';
  end if;

  insert into programme_responses (programme_id, org_id, team_id, stage, period, answers)
  values (l.programme_id, l.org_id, l.team_id, 'checkin', p_period, p_answers);
end;
$$;

grant execute on function mapping_submit(text, text, jsonb, text) to anon, authenticated;
grant execute on function programme_checkin(text, date, jsonb) to anon, authenticated;
