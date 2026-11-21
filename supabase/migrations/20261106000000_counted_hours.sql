-- Hours a finding added to a use case. Deleting or editing an answer takes exactly that off again,
-- also on use cases from Bacon's library, where the hours can't be recalculated from findings.
alter table interview_findings add column counted_hours numeric;

create or replace function mapping_remove_findings(p_interview uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_use_cases uuid[];
  v_removed jsonb;
begin
  select array_agg(distinct use_case_id),
         coalesce(jsonb_object_agg(s.use_case_id, s.hours) filter (where s.use_case_id is not null), '{}'::jsonb)
  into v_use_cases, v_removed
  from (
    select use_case_id, sum(coalesce(counted_hours, 0)) as hours
    from interview_findings where interview_id = p_interview and use_case_id is not null
    group by use_case_id
  ) s;

  delete from interview_findings where interview_id = p_interview;

  update use_cases u
  set mentions = (select count(*) from interview_findings f where f.use_case_id = u.id),
      est_hours_per_year = case
        when u.edited_at is not null then u.est_hours_per_year
        when u.origin = 'typed' then
          (select coalesce(round(sum(f.minutes_per_week) / 60.0 * 46 * 0.5), 0) from interview_findings f where f.use_case_id = u.id)
        else greatest(0, round(u.est_hours_per_year - coalesce((v_removed->>u.id::text)::numeric, 0)))
      end
  where u.id = any(coalesce(v_use_cases, '{}'));

  delete from use_cases u
  where u.id = any(coalesce(v_use_cases, '{}')) and u.origin = 'typed' and u.edited_at is null and u.mentions = 0;
end;
$$;

revoke execute on function mapping_remove_findings(uuid) from public, anon, authenticated;
