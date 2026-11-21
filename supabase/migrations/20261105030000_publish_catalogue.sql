-- The AI lead shares the result with everyone who has the link. Publishing also closes the
-- round, so what people see can't change under them. Same rule as the app: nothing written
-- shows before min_group_size answers, and a department's name only from that many itself.

alter table mapping_rounds add column published_at timestamptz;

create or replace function mapping_public(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'orgName', o.name,
    'question', r.question,
    'deadline', r.deadline,
    'industry', r.industry,
    'language', o.locale,
    'open', r.status = 'open' and r.deadline >= current_date,
    'published', r.published_at is not null,
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from teams t where t.org_id = o.id), '[]'::jsonb)
  )
  from mapping_rounds r join organizations o on o.id = r.org_id
  where r.token = p_token;
$$;

create function mapping_catalogue(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r mapping_rounds%rowtype;
  v_min int;
  v_total int;
begin
  select * into r from mapping_rounds where token = p_token and published_at is not null;
  if not found then return null; end if;
  select min_group_size into v_min from organizations where id = r.org_id;
  select count(*) into v_total from interviews where round_id = r.id;

  return jsonb_build_object(
    'responses', v_total,
    'ideas', case when v_total < v_min then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('title', u.title, 'description', u.description, 'mentions', u.mentions, 'team', u.team) order by u.mentions desc, u.title)
      from (
        select c.title, c.description, c.mentions,
          case when (select count(*) from interviews i where i.round_id = r.id and i.team_id = c.team_id) >= v_min
            then (select t.name from teams t where t.id = c.team_id) end as team
        from use_cases c
        where c.org_id = r.org_id and c.status not in ('stopped', 'rejected') and c.mentions > 0
      ) u
    ), '[]'::jsonb) end
  );
end;
$$;

revoke execute on function mapping_catalogue(text) from public;
grant execute on function mapping_catalogue(text) to anon, authenticated;
