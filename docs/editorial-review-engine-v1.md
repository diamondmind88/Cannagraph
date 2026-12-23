# Editorial Review Engine V1 — acceptance gate

## Scope
Additive route /editorial-review on feature/editorial-review-engine-v1, based on the existing editorial preview branch. No canonical writes or publication actions. No real candidate data in source control. Supabase Auth uses the existing publishable key and cookie-aware server client. User credentials are submitted to a server action; there is no registration or role assignment endpoint. getUser checks the Auth server, and only an administrator-assigned boolean app_metadata.cannagraph_editor === true authorizes research reads. RLS remains the second boundary; no service key. Routes are dynamic, not indexed. Never place private data on public routes.

## Current verified blockers
Production Supabase has zero Auth users, zero organizations/admin memberships, and no identity comparison records. Existing client-deny policies and lack of grants intentionally block private research. Do not change production permissions or create an account without founder approval. Staged SQL below is a proposed least-privilege policy, not an applied migration. Prefer an existing isolated test database if available; do not create paid infrastructure. No production deployment. A future SQL migration must be generated using the repository's existing migration discipline.

## Controlled activation
1. Confirm the intended Supabase project and provision a confirmed editor account using Auth administration (password set privately, never in chat/source). Assign boolean true in trusted app_metadata, not editable user_metadata. No public signup/role escalation endpoint.
2. Review SQL below; validate policies and existing grants in a nonproduction environment or controlled rollback-only test before approved activation. No grant to anon, no write grants, no privileged function. Ensure preview env has public URL and publishable key scoped to this branch.
3. Verify unauthorized and ordinary authenticated users cannot see candidates via route or direct Data API. Verify editor SELECT only; test writes fail. Test false/string/missing metadata, logout, and expiry. A revoked editor's existing JWT may retain direct Data API read access until token expiry; revoke sessions and use a short configured token lifetime if approved. For strict immediate revocation, add a DB-backed membership gate in a later separately approved migration.
4. Verify counts against DB (previous audit: 945 candidates, 941 pending, 414 jobs); filter type/state/search and conflict flag; inspect source links, JSON, original labels and matching references; test 390/768/1280px. Inspect 2,000 row cap notice with fixtures. All heuristic flags are leads only, never publication decisions.
5. Confirm no route/action writes candidate state, claims, identities, or publication status. Explicit approval manifest (candidate IDs, source versions, reviewed assertions, conflict resolution, reviewer, date) must be agreed before implementing writes.

## Candidate review semantics
- Original evidence labels and confidence are not normalized to canonical facts.
- Matching source IDs or names are leads, not proof of common identity or independent corroboration.
- Conflicts are heuristic signals, not definitive review dispositions; original JSON is preserved.
- Dashboard lists at most 2,000 candidate rows and paginates 25 at a time; related matches capped at 30; non-completed jobs and identity queue capped at 50. No background workers started.
- V1 approval gate is informational and locked, not an approval workflow. Actual persistent reviewer decisions and atomic publication belong to later gated work.

## Staged read-only SQL
```sql
-- STAGED ONLY. Do not execute against production without owner approval.
-- This grants no INSERT, UPDATE, DELETE, TRUNCATE, or publication privileges.
-- Requires existing RLS on all three tables. The existing client_deny policies
-- are permissive (false); additional SELECT policies are OR-combined.
begin;
alter table public.discovery_candidates enable row level security;
alter table public.identity_candidates enable row level security;
alter table public.research_jobs enable row level security;

grant select on public.discovery_candidates, public.identity_candidates to authenticated;
grant select (id, job_type, status, updated_at, attempts) on public.research_jobs to authenticated;

create policy editorial_candidates_read on public.discovery_candidates
for select to authenticated using (
  (select auth.uid()) is not null
  and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb
);
create policy editorial_identity_read on public.identity_candidates
for select to authenticated using (
  (select auth.uid()) is not null
  and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb
);
create policy editorial_jobs_read on public.research_jobs
for select to authenticated using (
  (select auth.uid()) is not null
  and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb
);
commit;

-- Rollback, if approved after activation:
-- begin;
-- drop policy editorial_candidates_read on public.discovery_candidates;
-- drop policy editorial_identity_read on public.identity_candidates;
-- drop policy editorial_jobs_read on public.research_jobs;
-- revoke select on public.discovery_candidates, public.identity_candidates from authenticated;
-- revoke select (id, job_type, status, updated_at, attempts) on public.research_jobs from authenticated;
-- commit;

```
