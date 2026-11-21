-- Bacon phase 1: core schema. Follows the data model in docs/prd.md (section 6).
-- Every table that holds customer data has an org_id and row-level security,
-- so a user can only ever see their own organisation.

create extension if not exists pgcrypto;

-- Types ---------------------------------------------------------------------

create type member_role as enum ('admin', 'viewer');
create type connection_provider as enum ('economic', 'dinero', 'uniconta', 'entra', 'google');
create type connection_status as enum ('not_connected', 'connecting', 'connected', 'error');
create type risk_class as enum ('prohibited', 'high_risk', 'art50', 'minimal');
create type tool_source_kind as enum ('accounting', 'login', 'manual');
create type interview_status as enum ('sent', 'started', 'completed');
create type use_case_status as enum ('new', 'pilot', 'rolled_out', 'stopped', 'rejected');
create type decision_kind as enum ('use_case', 'spend', 'owner', 'compliance');
create type decision_state as enum ('open', 'done', 'dismissed');

-- Organisations and members -------------------------------------------------

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  size int check (size > 0),
  country text not null default 'DK',
  locale text not null default 'en',
  -- Raw audio is deleted after transcription unless the org opts in (days > 0).
  audio_retention_days int not null default 0 check (audio_retention_days >= 0),
  created_at timestamptz not null default now()
);

create table members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null,
  role member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  name text not null,
  unique (org_id, name)
);

-- Helper functions for policies. security definer avoids recursive RLS on members.
create function is_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where org_id = org and user_id = auth.uid());
$$;

create function is_admin(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where org_id = org and user_id = auth.uid() and role = 'admin');
$$;

-- Sources -------------------------------------------------------------------

-- Read-only integrations. The token itself lives in Supabase Vault;
-- this table only holds the id of the secret.
create table connections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  provider connection_provider not null,
  status connection_status not null default 'not_connected',
  scopes text[] not null default '{}',
  token_secret_id uuid,
  last_sync_at timestamptz,
  unique (org_id, provider)
);

-- Global, maintained list of AI vendors used to recognise tools.
create table ai_vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  domains text[] not null default '{}',
  billing_patterns text[] not null default '{}',
  category text,
  default_risk_hint risk_class
);

-- Register ------------------------------------------------------------------

create table tools (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  vendor_id uuid references ai_vendors,
  team_id uuid references teams on delete set null,
  name text not null,
  owner_member_id uuid references members on delete set null,
  monthly_cost numeric(12, 2) not null default 0,
  currency text not null default 'DKK',
  payment_count int not null default 0,
  user_count int not null default 0,
  has_data_access boolean not null default false,
  personal_data_flag boolean not null default false,
  hr_flag boolean not null default false,
  risk_class risk_class,
  risk_reason text,
  risk_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table tool_sources (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references tools on delete cascade,
  source tool_source_kind not null,
  ref text,
  seen_at timestamptz not null default now()
);

-- Listen --------------------------------------------------------------------

-- An interview belongs to a team, never to a named person.
create table interviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  team_id uuid not null references teams on delete cascade,
  status interview_status not null default 'sent',
  language text not null default 'da',
  sent_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Anonymised findings. Deliberately no person id and no voice or emotion data
-- (AI Act art. 5). Only what was said, at team level.
create table interview_findings (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references interviews on delete cascade,
  task text not null,
  minutes_per_week int check (minutes_per_week >= 0),
  why_manual text,
  suggestion text
);

-- Ideas and pilots ----------------------------------------------------------

create table use_cases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  team_id uuid references teams on delete set null,
  title text not null,
  description text,
  est_hours_per_year int not null default 0,
  mentions int not null default 0,
  interviews_in_team int not null default 0,
  status use_case_status not null default 'new',
  owner_member_id uuid references members on delete set null,
  risk_class risk_class,
  created_at timestamptz not null default now()
);

-- Nothing goes live without an owner.
create table pilots (
  id uuid primary key default gen_random_uuid(),
  use_case_id uuid not null references use_cases on delete cascade,
  owner_member_id uuid not null references members,
  builder text,
  brief_md text,
  evaluate_at date,
  outcome text,
  created_at timestamptz not null default now()
);

-- Front page: this week's decisions -----------------------------------------

create table decisions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  week date not null,
  kind decision_kind not null,
  ref_type text,
  ref_id uuid,
  tag text not null,
  title text not null,
  evidence text not null,
  value_label text,
  action text not null,
  state decision_state not null default 'open',
  created_at timestamptz not null default now()
);

create index on members (user_id);
create index on tools (org_id);
create index on use_cases (org_id, status);
create index on decisions (org_id, week);
create index on interviews (org_id, team_id);

-- Row-level security --------------------------------------------------------

alter table organizations enable row level security;
alter table members enable row level security;
alter table teams enable row level security;
alter table connections enable row level security;
alter table ai_vendors enable row level security;
alter table tools enable row level security;
alter table tool_sources enable row level security;
alter table interviews enable row level security;
alter table interview_findings enable row level security;
alter table use_cases enable row level security;
alter table pilots enable row level security;
alter table decisions enable row level security;

-- Members read their org; admins change it.
create policy "members read org" on organizations for select using (is_member(id));
create policy "admins update org" on organizations for update using (is_admin(id));

create policy "members read members" on members for select using (is_member(org_id));
create policy "admins manage members" on members for all using (is_admin(org_id)) with check (is_admin(org_id));

-- Tables with org_id: members read, admins write.
create policy "members read" on teams for select using (is_member(org_id));
create policy "admins write" on teams for all using (is_admin(org_id)) with check (is_admin(org_id));

create policy "admins read" on connections for select using (is_admin(org_id));
create policy "admins write" on connections for all using (is_admin(org_id)) with check (is_admin(org_id));

create policy "members read" on tools for select using (is_member(org_id));
create policy "admins write" on tools for all using (is_admin(org_id)) with check (is_admin(org_id));

create policy "members read" on interviews for select using (is_member(org_id));
create policy "admins write" on interviews for all using (is_admin(org_id)) with check (is_admin(org_id));

create policy "members read" on use_cases for select using (is_member(org_id));
create policy "admins write" on use_cases for all using (is_admin(org_id)) with check (is_admin(org_id));

create policy "members read" on decisions for select using (is_member(org_id));
create policy "admins write" on decisions for all using (is_admin(org_id)) with check (is_admin(org_id));

-- Child tables check access through their parent.
create policy "members read" on tool_sources for select
  using (exists (select 1 from tools t where t.id = tool_id and is_member(t.org_id)));
create policy "admins write" on tool_sources for all
  using (exists (select 1 from tools t where t.id = tool_id and is_admin(t.org_id)))
  with check (exists (select 1 from tools t where t.id = tool_id and is_admin(t.org_id)));

create policy "members read" on interview_findings for select
  using (exists (select 1 from interviews i where i.id = interview_id and is_member(i.org_id)));
-- Findings are written by the analysis job (service role), never by users.

create policy "members read" on pilots for select
  using (exists (select 1 from use_cases u where u.id = use_case_id and is_member(u.org_id)));
create policy "admins write" on pilots for all
  using (exists (select 1 from use_cases u where u.id = use_case_id and is_admin(u.org_id)))
  with check (exists (select 1 from use_cases u where u.id = use_case_id and is_admin(u.org_id)));

-- The vendor list is shared and read-only for signed-in users.
create policy "signed in read" on ai_vendors for select to authenticated using (true);
