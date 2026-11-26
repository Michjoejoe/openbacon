-- An invitation to a company in a programme is for one person: the company's contact. Until now
-- anyone holding the link could use it and become admin of the company's organisation, also
-- whoever runs the programme and passes the link on.
--
--   * A programme's invitation carries the contact's email, and only a signed-in account with that
--     confirmed email can use it.
--   * Nobody in the organisation that runs the programme can use it, whatever their email.
--   * The contact can be corrected while nobody has taken the organisation over; the old link stops.
--
-- Invitations an organisation makes to its own members have no email and work as before.

alter table invites add column email text
  check (length(email) <= 200 and email = lower(email) and email ~ '^[^[:space:]@<>,;]+@[^[:space:]@<>,;]+\.[^[:space:]@<>,;]+$');

-- Why the caller can't use an invitation: 'email', 'owner', or null when they can.
create function invite_refusal(v invites) returns text
language sql stable security definer set search_path = public as $$
  select case
    when v.email is null then null
    when not exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = v.email) then 'email'
    when exists (
      select 1 from programme_orgs po
      join programmes p on p.id = po.programme_id
      join members m on m.org_id = p.owner_org_id and m.user_id = auth.uid()
      where po.org_id = v.org_id and p.owner_org_id <> v.org_id
    ) then 'owner'
  end;
$$;
revoke execute on function invite_refusal(invites) from public, anon, authenticated;

-- Same as in 20261105040000_invites.sql, plus whether it is for someone else. The email is only
-- hinted at: enough for the right person to see which account to use.
create or replace function invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('orgName', o.name, 'role', i.role, 'refused', invite_refusal(i),
    'for', case when i.email is not null then left(i.email, 1) || '***@' || split_part(i.email, '@', 2) end)
  from invites i join organizations o on o.id = i.org_id
  where i.token = p_token and i.used_at is null and i.expires_at > now();
$$;

-- Same as in 20261105040000_invites.sql, plus the check on who it is for.
create or replace function accept_invite(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v invites%rowtype;
  meta jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v from invites where token = p_token and used_at is null and expires_at > now() for update;
  if not found then return false; end if;
  if invite_refusal(v) is not null then return false; end if;

  select raw_user_meta_data into meta from auth.users where id = auth.uid();
  insert into members (org_id, user_id, display_name, role)
  values (v.org_id, auth.uid(), coalesce(meta->>'full_name', meta->>'name', split_part(auth.email(), '@', 1)), v.role)
  on conflict (org_id, user_id) do nothing;

  update invites set used_at = now() where id = v.id;
  delete from join_requests where org_id = v.org_id and user_id = auth.uid();
  return true;
end;
$$;

-- A contact's email, ready to store. Refuses anything that isn't an address, and the addresses of
-- the people who run the programme.
create function programme_contact_email(p_owner uuid, p_email text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v text := lower(btrim(coalesce(p_email, '')));
begin
  if length(v) > 200 or v !~ '^[^[:space:]@<>,;]+@[^[:space:]@<>,;]+\.[^[:space:]@<>,;]+$' then raise exception 'invalid email'; end if;
  if exists (select 1 from members m join auth.users u on u.id = m.user_id where m.org_id = p_owner and lower(u.email) = v) then raise exception 'own email'; end if;
  return v;
end;
$$;
revoke execute on function programme_contact_email(uuid, text) from public, anon, authenticated;

-- Same as in 20261123010000_programme_flows.sql, with the contact's email required and on the invitation.
create or replace function programme_add_company(
  p_programme uuid, p_name text, p_team text, p_contact_name text, p_contact_email text, p_cohort text, p_track text
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  p programmes%rowtype;
  v_org uuid;
  v_token text;
  v_email text;
begin
  select * into p from programmes where id = p_programme;
  if not found or not is_admin(p.owner_org_id) then raise exception 'not allowed'; end if;
  if p.scope <> 'cluster' then raise exception 'not a cluster'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 120 then raise exception 'invalid name'; end if;
  v_email := programme_contact_email(p.owner_org_id, p_contact_email);

  insert into organizations (name, locale) values (trim(p_name), p.locale) returning id into v_org;
  insert into teams (org_id, name) values (v_org, left(coalesce(nullif(trim(p_team), ''), 'All'), 60));
  insert into invites (org_id, role, expires_at, email) values (v_org, 'admin', now() + interval '30 days', v_email) returning token into v_token;
  insert into programme_orgs (programme_id, org_id, name, invite_token, cohort, track, contact_name, contact_email)
  values (p_programme, v_org, trim(p_name), v_token, nullif(left(trim(coalesce(p_cohort, '')), 60), ''), nullif(left(trim(coalesce(p_track, '')), 40), ''),
          nullif(left(trim(coalesce(p_contact_name, '')), 120), ''), v_email);
  return jsonb_build_object('orgId', v_org, 'inviteToken', v_token);
end;
$$;

-- The invitation of a company nobody has ever taken over, locked; null for any other company.
create function programme_open_invite(o programme_orgs) returns invites
language plpgsql security definer set search_path = public as $$
declare
  v invites%rowtype;
begin
  if o.consent_at is not null or o.revoked_at is not null then return null; end if;
  -- Someone may be accepting right now: wait for them, then look.
  perform 1 from invites where org_id = o.org_id order by id for update;
  if exists (select 1 from invites where org_id = o.org_id and used_at is not null)
     or exists (select 1 from members where org_id = o.org_id) then
    return null;
  end if;
  -- Only an organisation this programme made has an admin invitation from it.
  select * into v from invites where org_id = o.org_id and token = o.invite_token and role = 'admin' and email is not null;
  if not found then return null; end if;
  return v;
end;
$$;
revoke execute on function programme_open_invite(programme_orgs) from public, anon, authenticated;

-- Same as in 20261129000000_programme_invites.sql. A new link is for the same person.
create or replace function programme_renew_invites(p_programme uuid, p_orgs uuid[], p_replace boolean default false) returns setof uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  p programmes%rowtype;
  o programme_orgs%rowtype;
  v invites%rowtype;
  v_token text;
begin
  select * into p from programmes where id = p_programme;
  if not found or not is_admin(p.owner_org_id) then raise exception 'not allowed'; end if;
  if p.scope <> 'cluster' then raise exception 'not a cluster'; end if;
  if coalesce(cardinality(p_orgs), 0) > 1000 then raise exception 'too many'; end if;

  -- In a fixed order, so two renewals at once wait for each other instead of locking up.
  for o in
    select * from programme_orgs
    where programme_id = p_programme and org_id = any(p_orgs) and org_id <> p.owner_org_id
    order by org_id
    for update
  loop
    v := programme_open_invite(o);
    if v.id is null then continue; end if;
    if p_replace then
      delete from invites where org_id = o.org_id and used_at is null;
      insert into invites (org_id, role, expires_at, email) values (o.org_id, 'admin', now() + interval '30 days', v.email) returning token into v_token;
      update programme_orgs set invite_token = v_token where programme_id = p_programme and org_id = o.org_id;
    else
      update invites set expires_at = now() + interval '30 days' where id = v.id;
    end if;
    return next o.org_id;
  end loop;
end;
$$;

-- Corrects a company's contact and makes a new invitation for them; the old link stops. False when
-- the company has taken its organisation over: then it invites its own people.
create function programme_set_contact(p_programme uuid, p_org uuid, p_name text, p_email text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  p programmes%rowtype;
  o programme_orgs%rowtype;
  v invites%rowtype;
  v_email text;
  v_token text;
begin
  select * into p from programmes where id = p_programme;
  if not found or not is_admin(p.owner_org_id) then raise exception 'not allowed'; end if;
  v_email := programme_contact_email(p.owner_org_id, p_email);
  select * into o from programme_orgs where programme_id = p_programme and org_id = p_org and org_id <> p.owner_org_id for update;
  if not found then return false; end if;
  v := programme_open_invite(o);
  if v.id is null then return false; end if;

  delete from invites where org_id = o.org_id and used_at is null;
  insert into invites (org_id, role, expires_at, email) values (o.org_id, 'admin', now() + interval '30 days', v_email) returning token into v_token;
  update programme_orgs set invite_token = v_token, contact_email = v_email, contact_name = nullif(left(trim(coalesce(p_name, '')), 120), '')
  where programme_id = p_programme and org_id = o.org_id;
  return true;
end;
$$;
revoke execute on function programme_set_contact(uuid, uuid, text, text) from public, anon;
grant execute on function programme_set_contact(uuid, uuid, text, text) to authenticated;

-- Also says who each invitation is for, since that decides who can use it.
drop function programme_invites(uuid);
create function programme_invites(p_programme uuid) returns table (org_id uuid, expires_at timestamptz, used boolean, email text)
language sql stable security definer set search_path = public as $$
  select po.org_id, i.expires_at,
    exists (select 1 from invites u where u.org_id = po.org_id and u.used_at is not null)
      or exists (select 1 from members m where m.org_id = po.org_id),
    i.email
  from programme_orgs po
  join programmes p on p.id = po.programme_id
  left join invites i on i.org_id = po.org_id and i.token = po.invite_token
  where po.programme_id = p_programme and p.scope = 'cluster' and po.org_id <> p.owner_org_id
    and is_admin(p.owner_org_id);
$$;
revoke execute on function programme_invites(uuid) from public, anon;
grant execute on function programme_invites(uuid) to authenticated;
