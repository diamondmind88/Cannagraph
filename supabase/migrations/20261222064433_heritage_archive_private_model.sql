-- Additive private archive. No canonical or public publication writes.
create table public.heritage_objects (
 id uuid primary key default gen_random_uuid(),
 object_key text not null unique check (length(btrim(object_key))>0),
 object_type text not null check (object_type in ('institutional_accession','herbarium_specimen','historical_catalog','catalog_listing','provenance_record')),
 title text not null check (length(btrim(title))>0),
 institution text,
 institutional_identifier text,
 object_date_text text,
 identity_boundary text not null check (length(btrim(identity_boundary))>0),
 origin_candidate_id uuid not null references public.discovery_candidates(id) on delete restrict,
 created_at timestamptz not null default now(),
 unique(origin_candidate_id,object_type)
);
create table public.heritage_proposals (
 id uuid primary key default gen_random_uuid(),
 proposal_key text not null unique,
 title text not null,
 collection text not null,
 subject_candidate_id uuid not null references public.discovery_candidates(id) on delete restrict,
 subject_fingerprint text not null check (subject_fingerprint ~ '^[0-9a-f]{64}$'),
 archive_object_id uuid references public.heritage_objects(id) on delete restrict,
 draft_text text not null,
 review_blockers text not null,
 review_state text not null default 'proposed' check(review_state in ('proposed','hold')),
 created_at timestamptz not null default now()
);
create index heritage_proposals_subject_idx on public.heritage_proposals(subject_candidate_id);
create table public.heritage_provenance_evidence (
 id uuid primary key default gen_random_uuid(),
 proposal_id uuid not null references public.heritage_proposals(id) on delete restrict,
 claim_candidate_id uuid not null references public.discovery_candidates(id) on delete restrict,
 source_candidate_id uuid not null references public.discovery_candidates(id) on delete restrict,
 claim_fingerprint text not null check (claim_fingerprint ~ '^[0-9a-f]{64}$'),
 source_fingerprint text not null check (source_fingerprint ~ '^[0-9a-f]{64}$'),
 original_label text not null,
 evidence_role text not null check (evidence_role in ('attributed_support','qualification','disputed_account','extraction_required')),
 scope_note text not null,
 created_at timestamptz not null default now(),
 unique(proposal_id,claim_candidate_id,source_candidate_id)
);
create index heritage_evidence_proposal_idx on public.heritage_provenance_evidence(proposal_id);
alter table public.heritage_objects enable row level security;
alter table public.heritage_proposals enable row level security;
alter table public.heritage_provenance_evidence enable row level security;
revoke all on public.heritage_objects,public.heritage_proposals,public.heritage_provenance_evidence from public,anon,authenticated;
grant select on public.heritage_objects,public.heritage_proposals,public.heritage_provenance_evidence to authenticated;
create policy heritage_objects_editor_read on public.heritage_objects for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
create policy heritage_proposals_editor_read on public.heritage_proposals for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
create policy heritage_evidence_editor_read on public.heritage_provenance_evidence for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor') = 'true'::jsonb);
comment on table public.heritage_objects is 'Private archival identity; distinct from canonical cultivar entities. No public read policy.';
comment on table public.heritage_proposals is 'Private editorial draft manifest; proposed or hold only; no approval or publication operation.';
comment on table public.heritage_provenance_evidence is 'Snapshot fingerprints and attributed research links; original labels are not editorial verification.';