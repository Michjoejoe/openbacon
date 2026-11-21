-- An admin invites a colleague with a link. It works once and for seven days, so a forwarded
-- link can't quietly let others in. No mail setup is needed: the admin shares the link.

create table invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  role member_role not null default 'viewer',
  created_by uuid references auth.users on delete set null default auth.uid(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table invites enable row level security;
create policy "admins read" on invites for select using (is_admin(org_id));
create policy "admins write" on invites for all using (is_admin(org_id)) with check (is_admin(org_id));

-- What the invite page shows. Only for someone signed in who holds the link.
create function invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('orgName', o.name, 'role', i.role)
  from invites i join organizations o on o.id = i.org_id
  where i.token = p_token and i.used_at is null and i.expires_at > now();
$$;

-- Joins the organisation with the role the admin chose. Returns false for a dead link.
create function accept_invite(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v invites%rowtype;
  meta jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v from invites where token = p_token and used_at is null and expires_at > now() for update;
  if not found then return false; end if;

  select raw_user_meta_data into meta from auth.users where id = auth.uid();
  insert into members (org_id, user_id, display_name, role)
  values (v.org_id, auth.uid(), coalesce(meta->>'full_name', meta->>'name', split_part(auth.email(), '@', 1)), v.role)
  on conflict (org_id, user_id) do nothing;

  update invites set used_at = now() where id = v.id;
  delete from join_requests where org_id = v.org_id and user_id = auth.uid();
  return true;
end;
$$;

revoke execute on function invite_info(text) from public, anon;
revoke execute on function accept_invite(text) from public, anon;
grant execute on function invite_info(text) to authenticated;
grant execute on function accept_invite(text) to authenticated;
