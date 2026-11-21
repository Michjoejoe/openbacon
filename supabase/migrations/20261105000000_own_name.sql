-- Anyone can change their own display name. Only admins can change other members or roles.
create function set_my_name(p_org uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(trim(p_name)) not between 1 and 80 then raise exception 'invalid name'; end if;
  update members set display_name = trim(p_name) where org_id = p_org and user_id = auth.uid();
end;
$$;

revoke execute on function set_my_name(uuid, text) from public, anon;
grant execute on function set_my_name(uuid, text) to authenticated;
