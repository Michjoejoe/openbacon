-- Language: each person chooses the admin app's language; the organisation's language
-- (organizations.locale) stays what employees read.

-- null = follow the organisation's language.
alter table members add column ui_locale text check (ui_locale in ('da', 'en'));

-- The organisation's language was only checked in app code.
alter table organizations add constraint organizations_locale_check check (locale in ('da', 'sv', 'no', 'fi', 'en'));

-- A person sets their own language, and nothing else about their membership.
create function set_my_language(p_org uuid, p_locale text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_locale is not null and p_locale not in ('da', 'en') then raise exception 'invalid language'; end if;
  update members set ui_locale = p_locale where org_id = p_org and user_id = auth.uid();
end;
$$;
revoke execute on function set_my_language(uuid, text) from public, anon;
grant execute on function set_my_language(uuid, text) to authenticated;

-- New organisations start in Danish when the founder signs up with a Danish work address;
-- the AI lead can change it in Settings. Same function as before, plus the language.
create or replace function create_organization(org_name text, claim_domain boolean default true) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
  domain text := case when claim_domain then caller_work_domain() end;
  meta jsonb;
  lang text := case when split_part(auth.email(), '@', 2) like '%.dk' then 'da' else 'en' end;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(trim(org_name)) < 2 then raise exception 'name too short'; end if;
  if domain is not null and exists (select 1 from organizations where email_domain = domain) then domain := null; end if;

  select raw_user_meta_data into meta from auth.users where id = auth.uid();
  insert into organizations (name, email_domain, locale) values (trim(org_name), domain, lang) returning id into new_id;
  insert into members (org_id, user_id, display_name, role)
  values (new_id, auth.uid(), coalesce(meta->>'full_name', meta->>'name', split_part(auth.email(), '@', 1)), 'admin');
  return new_id;
end;
$$;
