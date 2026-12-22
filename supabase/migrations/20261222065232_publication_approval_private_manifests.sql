create table public.publication_manifests (
 id uuid primary key default gen_random_uuid(),
 proposal_id uuid not null references public.heritage_proposals(id) on delete restrict,
 version integer not null check(version>0),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 snapshot_hash text not null check(snapshot_hash = encode(sha256(convert_to(snapshot::text,'UTF8')),'hex')),
 created_at timestamptz not null default now(),
 unique(proposal_id,version)
);
create table public.publication_manifest_items (
 manifest_id uuid not null references public.publication_manifests(id) on delete restrict,
 evidence_id uuid not null references public.heritage_provenance_evidence(id) on delete restrict,
 evidence_role text not null check(evidence_role in ('attributed_support','qualification','disputed_account','extraction_required')),
 primary key(manifest_id,evidence_id)
);
create table public.publication_claim_decisions (
 id uuid primary key default gen_random_uuid(),
 manifest_id uuid not null,
 evidence_id uuid not null,
 reviewer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 request_id uuid not null,
 decision text not null check(decision in ('hold','exclude','include_attributed','include_supported')),
 source_check text not null check(source_check in ('not_checked','inspected','failed')),
 source_note text not null check(char_length(btrim(source_note)) between 10 and 2000),
 conflict_disclosure text not null default '' check(char_length(conflict_disclosure)<=2000),
 created_at timestamptz not null default now(),
 foreign key(manifest_id,evidence_id) references public.publication_manifest_items(manifest_id,evidence_id) on delete restrict,
 unique(reviewer_id,request_id),
 check(decision not in ('include_attributed','include_supported') or source_check='inspected')
);
create index publication_decisions_item_idx on public.publication_claim_decisions(manifest_id,evidence_id,created_at desc,id desc);
alter table public.publication_manifests enable row level security;
alter table public.publication_manifest_items enable row level security;
alter table public.publication_claim_decisions enable row level security;
revoke all on public.publication_manifests,public.publication_manifest_items,public.publication_claim_decisions from public,anon,authenticated;
grant select on public.publication_manifests,public.publication_manifest_items,public.publication_claim_decisions to authenticated;
grant insert(manifest_id,evidence_id,request_id,decision,source_check,source_note,conflict_disclosure) on public.publication_claim_decisions to authenticated;
create policy publication_manifests_editor_read on public.publication_manifests for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy publication_items_editor_read on public.publication_manifest_items for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy publication_decisions_editor_read on public.publication_claim_decisions for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy publication_decisions_editor_append on public.publication_claim_decisions for insert to authenticated with check (
 (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb and reviewer_id=(select auth.uid())
 and exists(select 1 from public.publication_manifest_items i where i.manifest_id=publication_claim_decisions.manifest_id and i.evidence_id=publication_claim_decisions.evidence_id
 and (i.evidence_role<>'disputed_account' or (decision in ('hold','include_attributed') and (decision='hold' or char_length(btrim(conflict_disclosure))>=10)))
 and (i.evidence_role<>'qualification' or decision in ('hold','include_attributed'))
 and (i.evidence_role<>'extraction_required' or decision='hold'))
);
comment on table public.publication_manifests is 'Immutable to clients. Frozen private proposal, object and evidence snapshot. Not a publication authorization.';
comment on table public.publication_claim_decisions is 'Append-only editor judgments. Inspected is a human attestation, not automatic source authentication. No release operation.';
