-- People can change or delete their own answer while a round is open. Employees have no
-- account, so an answer gets a random key that only their browser holds. The database keeps a
-- hash of it: the key points to an answer, never to a person.

alter table interviews add column edit_key_hash text;

alter table use_cases add column edited_at timestamptz;

-- A finding an admin set aside when deleting a use case. Kept, but never grouped again.
alter table interview_findings add column dismissed_at timestamptz;

-- Writes one answer's cards. Internal: only called by the functions below.
create function mapping_add_findings(p_interview uuid, p_org uuid, p_cards jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  card jsonb;
  v_lib text;
  v_use_case uuid;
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
    insert into interview_findings (interview_id, task, minutes_per_week, suggestion, source, library_id, use_case_id)
    values (
      p_interview,
      left(coalesce(card->>'title', ''), 80),
      greatest(0, least(coalesce(round((card->>'minutesPerWeek')::numeric)::int, 0), 3600)),
      nullif(left(coalesce(card->>'idea', ''), 160), ''),
      case when v_lib is null then 'typed' else 'library' end, v_lib, v_use_case
    );
  end loop;
end;
$$;

-- Takes an answer's cards out of the catalogue. A written idea with nothing left behind it goes
-- too, unless an admin has edited it. Suggestions from Bacon's library always stay.
create function mapping_remove_findings(p_interview uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_use_cases uuid[];
begin
  select array_agg(distinct use_case_id) into v_use_cases
  from interview_findings where interview_id = p_interview and use_case_id is not null;

  delete from interview_findings where interview_id = p_interview;

  update use_cases u
  set mentions = (select count(*) from interview_findings f where f.use_case_id = u.id),
      est_hours_per_year = case when u.origin = 'typed' and u.edited_at is null
        then (select coalesce(round(sum(f.minutes_per_week) / 60.0 * 46 * 0.5), 0) from interview_findings f where f.use_case_id = u.id)
        else u.est_hours_per_year end
  where u.id = any(coalesce(v_use_cases, '{}'));

  delete from use_cases u
  where u.id = any(coalesce(v_use_cases, '{}')) and u.origin = 'typed' and u.edited_at is null and u.mentions = 0;
end;
$$;

-- The answer a key belongs to, in a round that is still open.
create function mapping_answer(p_token text, p_key text) returns interviews
language sql stable security definer set search_path = public, extensions as $$
  select i.* from interviews i
  join mapping_rounds r on r.id = i.round_id
  where r.token = p_token and r.status = 'open' and r.deadline >= current_date
    and p_key is not null and i.edit_key_hash = encode(digest(p_key, 'sha256'), 'hex');
$$;

drop function mapping_submit(text, text, jsonb);

create function mapping_submit(p_token text, p_team text, p_cards jsonb, p_mode text default 'quick') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  r mapping_rounds%rowtype;
  v_team uuid;
  v_interview uuid;
  v_min int;
  v_responses int;
  v_same jsonb;
  v_key text := encode(gen_random_bytes(24), 'hex');
begin
  select * into r from mapping_rounds where token = p_token and status = 'open' and deadline >= current_date;
  if not found then raise exception 'closed'; end if;

  select id into v_team from teams where org_id = r.org_id and name = p_team;
  if v_team is null then raise exception 'unknown team'; end if;

  insert into interviews (org_id, team_id, status, language, completed_at, round_id, mode, edit_key_hash)
  select r.org_id, v_team, 'completed', o.locale, now(), r.id, case when p_mode = 'interview' then 'interview' else 'quick' end, encode(digest(v_key, 'sha256'), 'hex')
  from organizations o where o.id = r.org_id
  returning id into v_interview;

  perform mapping_add_findings(v_interview, r.org_id, p_cards);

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

  return jsonb_build_object('teamResponses', v_responses, 'minGroupSize', v_min, 'same', coalesce(v_same, '{}'::jsonb), 'editKey', v_key);
end;
$$;

-- What someone sent, so they can change it. Null for a wrong key or a closed round.
create function mapping_mine(p_token text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return null; end if;
  return jsonb_build_object(
    'team', (select name from teams where id = a.team_id),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'title', f.task, 'minutesPerWeek', f.minutes_per_week, 'idea', f.suggestion, 'libraryId', f.library_id))
      from interview_findings f where f.interview_id = a.id
    ), '[]'::jsonb)
  );
end;
$$;

create function mapping_update(p_token text, p_key text, p_cards jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return false; end if;
  perform mapping_remove_findings(a.id);
  perform mapping_add_findings(a.id, a.org_id, p_cards);
  return true;
end;
$$;

create function mapping_delete(p_token text, p_key text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
begin
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return false; end if;
  perform mapping_remove_findings(a.id);
  delete from interviews where id = a.id;
  return true;
end;
$$;

-- The public API is the token functions. The helpers can only run from inside them.
revoke execute on function mapping_add_findings(uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function mapping_remove_findings(uuid) from public, anon, authenticated;
revoke execute on function mapping_answer(text, text) from public, anon, authenticated;
revoke execute on function mapping_submit(text, text, jsonb, text) from public;
revoke execute on function mapping_mine(text, text) from public;
revoke execute on function mapping_update(text, text, jsonb) from public;
revoke execute on function mapping_delete(text, text) from public;
grant execute on function mapping_submit(text, text, jsonb, text) to anon, authenticated;
grant execute on function mapping_mine(text, text) to anon, authenticated;
grant execute on function mapping_update(text, text, jsonb) to anon, authenticated;
grant execute on function mapping_delete(text, text) to anon, authenticated;
