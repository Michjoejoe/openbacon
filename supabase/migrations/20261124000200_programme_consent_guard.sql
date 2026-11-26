-- A programme owner must not be able to give consent on another company's behalf, add a
-- company it doesn't control, or mint a link into a company that isn't in the programme.
--
-- Before: "owner manages" allowed the owner every write on programme_orgs, including
-- consent_at / revoked_at and rows for any org id; "owner writes" on programme_links did not
-- check org_id or team_id.
--
-- After:
--   * The owner reads, updates and deletes its programme's rows as before.
--   * Direct inserts only for an org the caller is admin of (a single-company programme).
--     Other companies come in through programme_add_company (SECURITY DEFINER).
--   * consent_at, revoked_at and org_id change only through SECURITY DEFINER functions
--     (programme_consent) or by an admin of that org. A trigger enforces it for every path.
--   * A link's org must be in the programme, and its team must belong to that org.

drop policy if exists "owner manages" on public.programme_orgs;

create policy "owner reads" on public.programme_orgs
  for select using (is_programme_owner(programme_id));

create policy "owner adds own org" on public.programme_orgs
  for insert with check (is_programme_owner(programme_id) and is_admin(org_id));

create policy "owner updates" on public.programme_orgs
  for update using (is_programme_owner(programme_id)) with check (is_programme_owner(programme_id));

create policy "owner removes" on public.programme_orgs
  for delete using (is_programme_owner(programme_id));

create or replace function public.guard_programme_consent()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- SECURITY DEFINER functions run as their owner and have done their own checks.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if (new.consent_at is not null or new.revoked_at is not null) and not is_admin(new.org_id) then
      raise exception 'Only the company itself can give consent' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id or new.programme_id is distinct from old.programme_id then
      raise exception 'A company row cannot be moved' using errcode = '42501';
    end if;
    if (new.consent_at is distinct from old.consent_at or new.revoked_at is distinct from old.revoked_at)
       and not is_admin(new.org_id) then
      raise exception 'Only the company itself can change its consent' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists programme_orgs_consent_guard on public.programme_orgs;
create trigger programme_orgs_consent_guard
  before insert or update on public.programme_orgs
  for each row execute function public.guard_programme_consent();

drop policy if exists "owner writes" on public.programme_links;

create policy "owner reads links" on public.programme_links
  for select using (is_programme_owner(programme_id));

create policy "owner adds links" on public.programme_links
  for insert with check (
    is_programme_owner(programme_id)
    and exists (select 1 from public.programme_orgs po where po.programme_id = programme_links.programme_id and po.org_id = programme_links.org_id)
    and (team_id is null or exists (select 1 from public.teams t where t.id = programme_links.team_id and t.org_id = programme_links.org_id))
  );

create policy "owner removes links" on public.programme_links
  for delete using (is_programme_owner(programme_id));
