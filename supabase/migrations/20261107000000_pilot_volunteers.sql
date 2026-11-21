-- People who want to help test a solution. Opt-in, and kept apart from the answer: the AI lead
-- sees a name next to the use cases that person picked, never next to what they said or how
-- many hours they spend. Deleting the answer deletes this too.

create table pilot_volunteers (
  interview_id uuid primary key references interviews on delete cascade,
  org_id uuid not null references organizations on delete cascade,
  contact text not null check (char_length(contact) between 1 and 120),
  titles text[] not null check (cardinality(titles) between 1 and 12),
  created_at timestamptz not null default now()
);

-- No policies: nobody reads or writes the table directly, only through the functions below.
alter table pilot_volunteers enable row level security;

-- Sets or clears the volunteer note for the answer this key belongs to. An empty contact clears it.
create function mapping_volunteer(p_token text, p_key text, p_contact text, p_titles text[]) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  a interviews%rowtype;
  v_contact text := left(btrim(coalesce(p_contact, '')), 120);
  v_titles text[];
begin
  select * into a from mapping_answer(p_token, p_key);
  if a.id is null then return false; end if;

  delete from pilot_volunteers where interview_id = a.id;
  if v_contact = '' then return true; end if;

  -- Only titles that are really in this answer.
  select array_agg(distinct f.task) into v_titles
  from interview_findings f
  where f.interview_id = a.id and f.task = any(select left(btrim(t), 80) from unnest(coalesce(p_titles, '{}')) t);
  if coalesce(cardinality(v_titles), 0) = 0 then return true; end if;

  insert into pilot_volunteers (interview_id, org_id, contact, titles) values (a.id, a.org_id, v_contact, v_titles);
  return true;
end;
$$;

-- For admins: who wants to help test which use case, with their department. Nothing else.
create function use_case_volunteers() returns table (use_case_id uuid, contact text, team text)
language sql stable security definer set search_path = public as $$
  select distinct f.use_case_id, v.contact, t.name
  from pilot_volunteers v
  join interviews i on i.id = v.interview_id
  join interview_findings f on f.interview_id = i.id and f.task = any(v.titles) and f.use_case_id is not null
  left join teams t on t.id = i.team_id
  where is_admin(v.org_id);
$$;

revoke execute on function mapping_volunteer(text, text, text, text[]) from public;
revoke execute on function use_case_volunteers() from public, anon;
grant execute on function mapping_volunteer(text, text, text, text[]) to anon, authenticated;
grant execute on function use_case_volunteers() to authenticated;
