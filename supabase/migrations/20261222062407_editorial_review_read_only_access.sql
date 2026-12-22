-- Matches applied Supabase migration 20261222062407.
-- Read-only access for administrators' explicitly authorized editorial accounts.
-- No publication or mutation privileges are granted.
grant select on public.discovery_candidates, public.identity_candidates to authenticated;
grant select (id, job_type, status, updated_at, attempts) on public.research_jobs to authenticated;
create policy editorial_candidates_read on public.discovery_candidates for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
create policy editorial_identity_read on public.identity_candidates for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
create policy editorial_jobs_read on public.research_jobs for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
