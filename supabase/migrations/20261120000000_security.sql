-- Security round: raw interview data for admins only, and multi-step writes in one transaction.

-- 1. Raw interview rows ----------------------------------------------------------
-- Interviews and the cards behind them are raw data: a viewer could otherwise count a small
-- department's answers or read what was typed, around the min_group_size rule. Admins keep
-- reading them; everyone else gets per-department counts through round_progress().

drop policy "members read" on interviews;
create policy "admins read" on interviews for select using (is_admin(org_id));

drop policy "members read" on interview_findings;
create policy "admins read" on interview_findings for select
  using (exists (select 1 from interviews i where i.id = interview_id and is_admin(i.org_id)));

-- How many have answered per department in a round. Counts only, for members of the round's
-- organisation; the app hides departments below min_group_size before showing anything.
create function round_progress(p_round uuid) returns table (team_id uuid, responses int)
language sql stable security definer set search_path = public as $$
  select i.team_id, count(*)::int
  from interviews i
  join mapping_rounds r on r.id = i.round_id
  where i.round_id = p_round and is_member(r.org_id)
  group by i.team_id;
$$;
revoke all on function round_progress(uuid) from public, anon;
grant execute on function round_progress(uuid) to authenticated;

-- 2. Multi-step writes in one transaction -----------------------------------------
-- Security invoker: row-level security still decides, and a failure halfway rolls back.

-- Adds to a use case's counts in the database, so two writers can't overwrite each other.
create function add_to_use_case(p_id uuid, p_mentions int, p_hours numeric, p_add_hours boolean)
returns void language sql security invoker set search_path = public as $$
  update use_cases
  set mentions = mentions + p_mentions,
      est_hours_per_year = est_hours_per_year + case when p_add_hours then p_hours else 0 end
  where id = p_id;
$$;

-- Moves everything behind one use case to another, adds up the counts, removes the first.
create function merge_use_cases(p_from uuid, p_into uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare
  f use_cases;
  t use_cases;
begin
  if p_from = p_into then raise exception 'same use case'; end if;
  select * into f from use_cases where id = p_from for update;
  select * into t from use_cases where id = p_into for update;
  if f.id is null or t.id is null or f.org_id <> t.org_id or not is_admin(f.org_id) then
    raise exception 'not allowed';
  end if;
  update interview_findings set use_case_id = p_into where use_case_id = p_from;
  update use_cases
  set mentions = t.mentions + f.mentions,
      est_hours_per_year = t.est_hours_per_year + f.est_hours_per_year,
      edited_at = now()
  where id = p_into;
  delete from use_cases where id = p_from;
end;
$$;

-- Removes a use case. Its answers stay, set aside, so grouping doesn't bring it back.
create function delete_use_case(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare
  u use_cases;
begin
  select * into u from use_cases where id = p_id for update;
  if u.id is null or not is_admin(u.org_id) then raise exception 'not allowed'; end if;
  update interview_findings set dismissed_at = now() where use_case_id = p_id;
  delete from use_cases where id = p_id;
end;
$$;

-- Starts a pilot: the pilot row, the use case's status and owner, and the brief's dates,
-- all or nothing. Nothing goes live without an owner from the same organisation.
create function start_pilot(
  p_use_case uuid,
  p_owner uuid,
  p_start date,
  p_evaluate date,
  p_success_metric text,
  p_testers text,
  p_builder text,
  p_brief jsonb
) returns void
language plpgsql security invoker set search_path = public as $$
declare
  u use_cases;
begin
  select * into u from use_cases where id = p_use_case for update;
  if u.id is null or not is_admin(u.org_id) then raise exception 'not allowed'; end if;
  if not exists (select 1 from members m where m.id = p_owner and m.org_id = u.org_id) then
    raise exception 'owner must be a member';
  end if;
  if p_evaluate is null or (p_start is not null and p_evaluate <= p_start) then
    raise exception 'evaluate after the start';
  end if;
  insert into pilots (use_case_id, owner_member_id, builder, start_at, evaluate_at, success_metric, testers)
  values (p_use_case, p_owner, p_builder, p_start, p_evaluate, p_success_metric, p_testers);
  update use_cases
  set status = 'pilot', owner_member_id = p_owner, brief = coalesce(p_brief, brief)
  where id = p_use_case;
end;
$$;

revoke all on function add_to_use_case(uuid, int, numeric, boolean) from public, anon;
revoke all on function merge_use_cases(uuid, uuid) from public, anon;
revoke all on function delete_use_case(uuid) from public, anon;
revoke all on function start_pilot(uuid, uuid, date, date, text, text, text, jsonb) from public, anon;
grant execute on function add_to_use_case(uuid, int, numeric, boolean) to authenticated;
grant execute on function merge_use_cases(uuid, uuid) to authenticated;
grant execute on function delete_use_case(uuid) to authenticated;
grant execute on function start_pilot(uuid, uuid, date, date, text, text, text, jsonb) to authenticated;
