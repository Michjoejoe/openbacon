-- Indexes on foreign keys the database advisor found uncovered. Joins (findings to
-- interviews to rounds, programme tables) and deletes that cascade stay fast as data grows.

create index if not exists interview_findings_interview_id_idx on public.interview_findings (interview_id);
create index if not exists interview_findings_use_case_id_idx on public.interview_findings (use_case_id);
create index if not exists interviews_round_id_idx on public.interviews (round_id);
create index if not exists interviews_team_id_idx on public.interviews (team_id);
create index if not exists invites_created_by_idx on public.invites (created_by);
create index if not exists invites_org_id_idx on public.invites (org_id);
create index if not exists join_requests_user_id_idx on public.join_requests (user_id);
create index if not exists mapping_rounds_programme_id_idx on public.mapping_rounds (programme_id);
create index if not exists pilot_volunteers_org_id_idx on public.pilot_volunteers (org_id);
create index if not exists pilots_owner_member_id_idx on public.pilots (owner_member_id);
create index if not exists pilots_use_case_id_idx on public.pilots (use_case_id);
create index if not exists programme_links_org_id_idx on public.programme_links (org_id);
create index if not exists programme_links_programme_id_idx on public.programme_links (programme_id);
create index if not exists programme_links_team_id_idx on public.programme_links (team_id);
create index if not exists programme_orgs_org_id_idx on public.programme_orgs (org_id);
create index if not exists programme_responses_org_id_idx on public.programme_responses (org_id);
create index if not exists programme_responses_team_id_idx on public.programme_responses (team_id);
create index if not exists programmes_owner_org_id_idx on public.programmes (owner_org_id);
create index if not exists tool_sources_tool_id_idx on public.tool_sources (tool_id);
create index if not exists tools_owner_member_id_idx on public.tools (owner_member_id);
create index if not exists tools_team_id_idx on public.tools (team_id);
create index if not exists tools_vendor_id_idx on public.tools (vendor_id);
create index if not exists use_cases_owner_member_id_idx on public.use_cases (owner_member_id);
create index if not exists use_cases_team_id_idx on public.use_cases (team_id);

-- Evaluate auth.uid() once per query, not once per row.
alter policy "own requests" on public.join_requests using (user_id = (select auth.uid()));
