create table public.editorial_review_decisions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.discovery_candidates(id) on delete restrict,
  reviewer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  batch_id uuid not null,
  decision text not null check (decision in ('needs_evidence','hold','recommend_review')),
  note text not null check (char_length(btrim(note)) between 10 and 2000),
  candidate_fingerprint text not null,
  created_at timestamptz not null default now(),
  unique(batch_id,candidate_id)
);
create index editorial_review_decisions_candidate_idx on public.editorial_review_decisions(candidate_id,created_at desc);
alter table public.editorial_review_decisions enable row level security;
revoke all on public.editorial_review_decisions from public,anon,authenticated;
grant select on public.editorial_review_decisions to authenticated;
grant insert(candidate_id,batch_id,decision,note) on public.editorial_review_decisions to authenticated;
create policy editorial_decisions_read on public.editorial_review_decisions for select to authenticated
using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb and reviewer_id=(select auth.uid()));
create policy editorial_decisions_append on public.editorial_review_decisions for insert to authenticated
with check ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb and reviewer_id=(select auth.uid()));
create function app_private.capture_editorial_candidate_fingerprint() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(c.candidate_data::text,'UTF8')),'hex')
 into new.candidate_fingerprint
 from public.discovery_candidates c where c.id=new.candidate_id;
 if new.candidate_fingerprint is null then raise exception 'Candidate unavailable'; end if;
 return new;
end; $$;
revoke all on function app_private.capture_editorial_candidate_fingerprint() from public,anon,authenticated;
create trigger editorial_decisions_capture before insert on public.editorial_review_decisions
for each row execute function app_private.capture_editorial_candidate_fingerprint();
comment on table public.editorial_review_decisions is 'Append-only editorial recommendations; never canonical publication or approval. Fingerprint is captured from source data at insertion.';