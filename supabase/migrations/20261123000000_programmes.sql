-- Programmes (forløb): a baseline, short recurring check-ins, an end measurement and
-- follow-ups, for one company or a cluster of companies. Profiles: web/src/lib/interview/profiles.ts.
--
-- One organisation owns a programme. In a single-company programme the owner is also the only
-- participant. In a cluster every company is its own organisation that owns its data and gives
-- the owner consent to see it; the consent can be withdrawn.
--
-- respondent_mode:
--   employees  – everyone answers anonymously by department; MIN_GROUP_SIZE applies as always.
--   ambassador – one AI ambassador answers on behalf of the company. Results are shown per
--                company. This is the one deliberate exception to the team-level rule (CLAUDE.md).

create table programmes (
  id uuid primary key default gen_random_uuid(),
  owner_org_id uuid not null references organizations on delete cascade,
  name text not null check (length(name) between 1 and 120),
  scope text not null default 'single' check (scope in ('single', 'cluster')),
  respondent_mode text not null default 'employees' check (respondent_mode in ('employees', 'ambassador')),
  locale text not null default 'da',
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  -- Profile (id + version, locked at start), context, check-in fields, cadence, follow-ups.
  -- Validated in web/src/lib/programmes/config.ts. Never holds names of people.
  config jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'running', 'ended')),
  created_at timestamptz not null default now()
);

create table programme_orgs (
  programme_id uuid not null references programmes on delete cascade,
  org_id uuid not null references organizations on delete cascade,
  -- The company's name as the owner sees it; the owner can't read other organisations.
  name text not null check (length(name) between 1 and 120),
  consent_at timestamptz,
  revoked_at timestamptz,
  cohort text check (length(cohort) <= 60),
  track text check (length(track) <= 40),
  -- Who to contact at the company. Only the owner sees it, and it is never on an answer.
  contact_name text check (length(contact_name) <= 120),
  contact_email text check (length(contact_email) <= 200),
  -- The admin invite the owner sends to the company's contact. Single use, 30 days.
  invite_token text,
  created_at timestamptz not null default now(),
  primary key (programme_id, org_id)
);

-- A standing link without login: one per company, or one per department in employees mode.
-- Only the hash is stored, like interviews.edit_key_hash.
create table programme_links (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references programmes on delete cascade,
  org_id uuid not null references organizations on delete cascade,
  team_id uuid references teams on delete cascade,
  key_hash text not null unique,
  kind text not null check (kind in ('org', 'team', 'ambassador')),
  created_at timestamptz not null default now()
);

-- A check-in or a stage answer. No person id. In employees mode only department and period.
create table programme_responses (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references programmes on delete cascade,
  org_id uuid not null references organizations on delete cascade,
  team_id uuid references teams on delete set null,
  stage text not null check (stage in ('baseline', 'checkin', 'end', 'followup')),
  period date not null,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  created_at timestamptz not null default now()
);
create index programme_responses_by_org on programme_responses (programme_id, org_id, period);

-- Baseline, end and follow-up are mapping rounds that belong to a programme, so the baseline
-- report, use cases and the register work unchanged.
alter table mapping_rounds
  add column programme_id uuid references programmes on delete cascade,
  add column stage text check (stage in ('baseline', 'end', 'followup'));

-- The rule of one open round per organisation now only covers ordinary rounds.
drop index mapping_rounds_one_open;
create unique index mapping_rounds_one_open on mapping_rounds (org_id) where status = 'open' and programme_id is null;
create unique index mapping_rounds_one_open_per_programme on mapping_rounds (org_id, programme_id) where status = 'open' and programme_id is not null;

-- Minut-Tælleren: the expected saving the interviewer suggested, and which card is the
-- programme's focus (the AI routine the company chose).
alter table interview_findings
  add column hours_saved_per_week numeric(4, 1) check (hours_saved_per_week between 0 and 60),
  add column is_focus boolean not null default false;

-- Who may see what --------------------------------------------------------------------------

-- An admin of the programme's owner, for a participant that has consented and not withdrawn.
create function can_see_in_programme(p_programme uuid, p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from programmes p
    join programme_orgs po on po.programme_id = p.id
    where p.id = p_programme
      and po.org_id = p_org
      and is_admin(p.owner_org_id)
      and (p.owner_org_id = p_org or (po.consent_at is not null and po.revoked_at is null))
  );
$$;

-- Helpers for the policies below. security definer, so programmes and programme_orgs can
-- refer to each other without recursive row-level security.
create function is_programme_owner(p_programme uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from programmes p where p.id = p_programme and is_admin(p.owner_org_id));
$$;

create function is_programme_participant(p_programme uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from programme_orgs po where po.programme_id = p_programme and is_member(po.org_id));
$$;

alter table programmes enable row level security;
create policy "owner manages" on programmes for all using (is_admin(owner_org_id)) with check (is_admin(owner_org_id));
create policy "participants read" on programmes for select using (is_programme_participant(id));

alter table programme_orgs enable row level security;
create policy "owner manages" on programme_orgs for all using (is_programme_owner(programme_id)) with check (is_programme_owner(programme_id));
create policy "participant reads own" on programme_orgs for select using (is_member(org_id));
-- The participant gives and withdraws consent through programme_consent(), not by writing rows.

alter table programme_links enable row level security;
create policy "owner and company admins read" on programme_links for select
  using (is_admin(org_id) or can_see_in_programme(programme_id, org_id));
create policy "owner writes" on programme_links for all using (is_programme_owner(programme_id)) with check (is_programme_owner(programme_id));

alter table programme_responses enable row level security;
create policy "company admins read" on programme_responses for select using (is_admin(org_id));
create policy "owner reads with consent" on programme_responses for select using (can_see_in_programme(programme_id, org_id));
-- Responses are only written through programme_checkin(), which takes the link key.

-- A company's admin gives or withdraws consent for the owner to see its programme data.
create function programme_consent(p_programme uuid, p_give boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update programme_orgs
  set consent_at = case when p_give then now() else consent_at end,
      revoked_at = case when p_give then null else now() end
  where programme_id = p_programme and is_admin(org_id);
  if not found then raise exception 'not allowed'; end if;
end;
$$;

-- What the respondent's page needs. Only a link key gives an answer.
create function programme_public(p_key text) returns jsonb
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
    'config', p.config - 'internal'
  )
  from programme_links l
  join programmes p on p.id = l.programme_id
  join organizations o on o.id = l.org_id
  left join teams t on t.id = l.team_id
  where l.key_hash = encode(digest(p_key, 'sha256'), 'hex');
$$;

-- Saves one check-in. The key is the only credential; nothing about the person is stored.
-- Answers are checked for shape in the app and capped here.
create function programme_checkin(p_key text, p_period date, p_answers jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  l programme_links%rowtype;
  p programmes%rowtype;
begin
  select * into l from programme_links where key_hash = encode(digest(p_key, 'sha256'), 'hex');
  if not found then raise exception 'unknown link'; end if;
  select * into p from programmes where id = l.programme_id;
  if p.status <> 'running' or p_period not between p.starts_on - 7 and p.ends_on + 7 then raise exception 'closed'; end if;
  if jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 4000 then raise exception 'invalid answers'; end if;
  insert into programme_responses (programme_id, org_id, team_id, stage, period, answers)
  values (l.programme_id, l.org_id, l.team_id, 'checkin', p_period, p_answers);
end;
$$;
grant execute on function programme_public(text) to anon, authenticated;
grant execute on function programme_checkin(text, date, jsonb) to anon, authenticated;
revoke execute on function programme_consent(uuid, boolean) from public, anon;
grant execute on function programme_consent(uuid, boolean) to authenticated;

-- Same as in 20261122000000_round_purpose.sql, plus the expected saving and the focus card.
create or replace function mapping_add_findings(p_interview uuid, p_org uuid, p_cards jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  card jsonb;
  v_lib text;
  v_use_case uuid;
  v_kind text;
  v_fix text;
  v_teams text[];
  v_saved numeric;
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
    v_kind := case when card->>'kind' in ('task', 'process', 'coordination') then card->>'kind' else 'task' end;
    v_fix := case when card->>'fix' in ('ai', 'automation', 'process') then card->>'fix' end;
    select coalesce(array_agg(distinct t.name), '{}') into v_teams
    from (select name from teams where org_id = p_org) t
    where jsonb_typeof(card->'otherTeams') = 'array'
      and t.name in (select jsonb_array_elements_text(card->'otherTeams') limit 5);
    v_saved := case when jsonb_typeof(card->'hoursSavedPerWeek') = 'number'
      then greatest(0, least(round((card->>'hoursSavedPerWeek')::numeric * 2) / 2, 60)) end;
    insert into interview_findings (interview_id, task, minutes_per_week, suggestion, source, library_id, use_case_id, kind, other_teams, fix, hours_saved_per_week, is_focus)
    values (
      p_interview,
      left(coalesce(card->>'title', ''), 80),
      greatest(0, least(coalesce(round((card->>'minutesPerWeek')::numeric)::int, 0), 3600)),
      nullif(left(coalesce(card->>'idea', ''), 160), ''),
      case when v_lib is null then 'typed' else 'library' end, v_lib, v_use_case,
      v_kind, v_teams, v_fix, v_saved, coalesce(card->'isFocus' = 'true'::jsonb, false)
    );
  end loop;
end;
$$;
revoke execute on function mapping_add_findings(uuid, uuid, jsonb) from public, anon, authenticated;
