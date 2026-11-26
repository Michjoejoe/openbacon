-- Defence in depth on top of RLS.
--
-- Signed-out visitors (anon) never read or write tables directly: interview, programme and
-- share links go through SECURITY DEFINER functions that check their token. So anon loses
-- every table privilege in public, and no one keeps TRUNCATE, TRIGGER or REFERENCES through
-- the API roles (TRUNCATE is not covered by RLS). Signed-in members keep SELECT, INSERT,
-- UPDATE and DELETE, which RLS still limits to their own organisation.

revoke all on all tables in schema public from anon;
revoke truncate, trigger, references on all tables in schema public from authenticated;

revoke all on all sequences in schema public from anon;

-- The same for tables created later.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke truncate, trigger, references on tables from authenticated;
alter default privileges in schema public revoke all on sequences from anon;

-- Helpers used inside RLS policies and by signed-in pages. anon has no table access left, so
-- it never needs them; they only answer for auth.uid() anyway.
revoke execute on function public.is_admin(uuid) from anon, public;
revoke execute on function public.is_member(uuid) from anon, public;
revoke execute on function public.is_programme_owner(uuid) from anon, public;
revoke execute on function public.is_programme_participant(uuid) from anon, public;
revoke execute on function public.can_see_in_programme(uuid, uuid) from anon, public;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_programme_owner(uuid) to authenticated;
grant execute on function public.is_programme_participant(uuid) to authenticated;
grant execute on function public.can_see_in_programme(uuid, uuid) to authenticated;

-- Token functions stay open to anon on purpose: the token (or key) is the credential.
-- mapping_public, mapping_catalogue, mapping_submit, mapping_mine, mapping_update,
-- mapping_delete, mapping_volunteer, programme_public, programme_share, programme_checkin.
