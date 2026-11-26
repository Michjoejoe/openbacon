-- Invitations to the companies in a cluster last 30 days, but recruiting thirty companies takes
-- longer. The programme's owner can see when each one runs out and renew it.
--
-- An invitation makes whoever opens it admin of the company's own organisation. So it can only be
-- renewed while nobody has ever taken that organisation over: no members, no invitation ever used,
-- and no answer about consent. After that the company runs its own organisation and invites its
-- own people; otherwise the owner could let itself in and read answers without consent.

-- How each company's invitation stands. Only for the programme's owner, and never the token.
create function programme_invites(p_programme uuid) returns table (org_id uuid, expires_at timestamptz, used boolean)
language sql stable security definer set search_path = public as $$
  select po.org_id,
    (select max(i.expires_at) from invites i where i.org_id = po.org_id and i.token = po.invite_token),
    exists (select 1 from invites i where i.org_id = po.org_id and i.used_at is not null)
      or exists (select 1 from members m where m.org_id = po.org_id)
  from programme_orgs po
  join programmes p on p.id = po.programme_id
  where po.programme_id = p_programme and p.scope = 'cluster' and po.org_id <> p.owner_org_id
    and is_admin(p.owner_org_id);
$$;
revoke execute on function programme_invites(uuid) from public, anon;
grant execute on function programme_invites(uuid) to authenticated;

-- Gives the named companies another 30 days. The link stays the same, so one already sent works
-- again; with p_replace there is a new link and the old one stops, for when it went to the wrong
-- person. Companies that can't be renewed are skipped. Returns the ones that were.
create function programme_renew_invites(p_programme uuid, p_orgs uuid[], p_replace boolean default false) returns setof uuid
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
      and consent_at is null and revoked_at is null
    order by org_id
    for update
  loop
    -- Someone may be accepting right now: wait for them, then look.
    perform 1 from invites where org_id = o.org_id order by id for update;
    if exists (select 1 from invites where org_id = o.org_id and used_at is not null)
       or exists (select 1 from members where org_id = o.org_id) then
      continue;
    end if;
    -- Only an organisation this programme made has an admin invitation from it.
    select * into v from invites where org_id = o.org_id and token = o.invite_token and role = 'admin';
    if not found then continue; end if;

    if p_replace then
      delete from invites where org_id = o.org_id and used_at is null;
      insert into invites (org_id, role, expires_at) values (o.org_id, 'admin', now() + interval '30 days') returning token into v_token;
      update programme_orgs set invite_token = v_token where programme_id = p_programme and org_id = o.org_id;
    else
      update invites set expires_at = now() + interval '30 days' where id = v.id;
    end if;
    return next o.org_id;
  end loop;
end;
$$;
revoke execute on function programme_renew_invites(uuid, uuid[], boolean) from public, anon;
grant execute on function programme_renew_invites(uuid, uuid[], boolean) to authenticated;
