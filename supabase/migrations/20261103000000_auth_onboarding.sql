-- Sign-in and onboarding. After the first sign-in a person either creates an organisation
-- or asks to join one. The work email's domain suggests which one; an admin always approves,
-- so a matching domain alone never gives access.

alter table organizations
  add column email_domain text unique check (email_domain = lower(email_domain));

create table join_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  email text not null,
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

alter table join_requests enable row level security;

-- The person sees their own request; admins see and handle requests for their org.
create policy "own requests" on join_requests for select using (user_id = auth.uid());
create policy "admins read requests" on join_requests for select using (is_admin(org_id));
create policy "admins delete requests" on join_requests for delete using (is_admin(org_id));

-- The domain of the signed-in person's email, or null for consumer mail.
-- The app keeps the full list (web/src/lib/auth/domain.ts); this is the safety net.
create function caller_work_domain() returns text
language sql stable security definer set search_path = public as $$
  select case
    when d is null or d in ('gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com',
                            'yahoo.com', 'proton.me', 'protonmail.com', 'outlook.dk', 'hotmail.dk', 'live.dk', 'mail.dk')
    then null else d end
  from (
    select lower(split_part(email, '@', 2)) as d
    from auth.users where id = auth.uid() and email_confirmed_at is not null
  ) u;
$$;

-- The organisation that claimed the caller's own domain. Only ever looks up the caller's
-- domain, so it can't be used to list other companies.
create function suggested_organization() returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select o.id, o.name from organizations o where o.email_domain = caller_work_domain();
$$;

-- Creates an organisation with the caller as its first admin. Claims the caller's work
-- domain when asked and nobody has it yet.
create function create_organization(org_name text, claim_domain boolean default true) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
  domain text := case when claim_domain then caller_work_domain() end;
  meta jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(trim(org_name)) < 2 then raise exception 'name too short'; end if;
  if domain is not null and exists (select 1 from organizations where email_domain = domain) then domain := null; end if;

  select raw_user_meta_data into meta from auth.users where id = auth.uid();
  insert into organizations (name, email_domain) values (trim(org_name), domain) returning id into new_id;
  insert into members (org_id, user_id, display_name, role)
  values (new_id, auth.uid(), coalesce(meta->>'full_name', meta->>'name', split_part(auth.email(), '@', 1)), 'admin');
  return new_id;
end;
$$;

-- Asks to join the organisation that owns the caller's domain. An admin approves it.
create function request_to_join(org uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb;
begin
  if not exists (select 1 from organizations where id = org and email_domain = caller_work_domain()) then
    raise exception 'domain does not match';
  end if;
  select raw_user_meta_data into meta from auth.users where id = auth.uid();
  insert into join_requests (org_id, user_id, email, display_name)
  values (org, auth.uid(), auth.email(), coalesce(meta->>'full_name', meta->>'name', split_part(auth.email(), '@', 1)))
  on conflict (org_id, user_id) do nothing;
end;
$$;

revoke execute on function caller_work_domain() from public, anon;
revoke execute on function suggested_organization() from public, anon;
revoke execute on function create_organization(text, boolean) from public, anon;
revoke execute on function request_to_join(uuid) from public, anon;
grant execute on function suggested_organization() to authenticated;
grant execute on function create_organization(text, boolean) to authenticated;
grant execute on function request_to_join(uuid) to authenticated;
