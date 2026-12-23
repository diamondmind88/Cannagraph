-- Private reference inventory; no public read or publication privileges.
create table public.media_subjects (
 id uuid primary key default gen_random_uuid(),
 candidate_id uuid unique references public.discovery_candidates(id) on delete restrict,
 entity_id uuid unique references public.entities(id) on delete restrict,
 title text not null check(length(btrim(title))>0),
 priority integer not null unique check(priority>0),
 research_note text not null,
 created_at timestamptz not null default now(),
 check(num_nonnulls(candidate_id,entity_id)=1)
);
create table public.media_references (
 id uuid primary key default gen_random_uuid(),
 subject_id uuid not null references public.media_subjects(id) on delete restrict,
 source_url text not null check(source_url ~ '^https://'),
 media_hint text not null check(media_hint in ('flower','temple_hash','hash_rosin','microscopy','historical','other')),
 creator_hint text,
 rights_hint text,
 provenance_note text not null,
 created_at timestamptz not null default now(),
 unique(subject_id,source_url,media_hint)
);
create table public.media_verifications (
 id uuid primary key default gen_random_uuid(),
 reference_id uuid not null references public.media_references(id) on delete restrict,
 reviewer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 request_id uuid not null,
 verdict text not null check(verdict in ('hold','reject','verified')),
 media_kind text not null check(media_kind in ('flower','temple_hash','hash_rosin','microscopy','historical','other')),
 asset_url text not null default '',
 asset_sha256 text not null default '',
 photographer text not null default '',
 identity_evidence text not null default '',
 rights_basis text not null check(rights_basis in ('unknown','public_domain','commercial_license','written_permission','restricted')),
 rights_evidence text not null default '',
 source_inspected boolean not null default false,
 authentic_photo boolean not null default false,
 exact_identity boolean not null default false,
 single_cultivar boolean not null default false,
 note text not null check(char_length(btrim(note)) between 10 and 2000),
 created_at timestamptz not null default now(),
 unique(reviewer_id,request_id),
 check(verdict<>'verified' or (source_inspected and authentic_photo and exact_identity and single_cultivar and asset_url ~ '^https://' and asset_sha256 ~ '^[0-9a-f]{64}$' and length(btrim(photographer))>=2 and length(btrim(identity_evidence))>=20 and rights_basis in ('public_domain','commercial_license','written_permission') and length(btrim(rights_evidence))>=20))
);
create index media_refs_subject_idx on public.media_references(subject_id);
create index media_reviews_reference_idx on public.media_verifications(reference_id,created_at desc,id desc);
alter table public.media_subjects enable row level security;
alter table public.media_references enable row level security;
alter table public.media_verifications enable row level security;
revoke all on public.media_subjects,public.media_references,public.media_verifications from public,anon,authenticated;
grant select on public.media_subjects,public.media_references,public.media_verifications to authenticated;
grant insert(reference_id,request_id,verdict,media_kind,asset_url,asset_sha256,photographer,identity_evidence,rights_basis,rights_evidence,source_inspected,authentic_photo,exact_identity,single_cultivar,note) on public.media_verifications to authenticated;
create policy media_subjects_editor_read on public.media_subjects for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy media_refs_editor_read on public.media_references for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy media_verifications_editor_read on public.media_verifications for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy media_verifications_editor_append on public.media_verifications for insert to authenticated with check ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb and reviewer_id=(select auth.uid()));
create view public.media_publication_gate with (security_invoker=true) as
with latest as (
 select distinct on(reference_id) * from public.media_verifications order by reference_id,created_at desc,id desc
), eligible as (
 select r.subject_id,v.media_kind,v.asset_sha256,v.asset_url from public.media_references r join latest v on v.reference_id=r.id where v.verdict='verified'
)
select s.id subject_id,s.candidate_id,s.entity_id,s.title,s.priority,
 (select count(*) from public.media_references r where r.subject_id=s.id) reference_count,
 exists(select 1 from eligible f where f.subject_id=s.id and f.media_kind='flower') flower_verified,
 exists(select 1 from eligible h where h.subject_id=s.id and h.media_kind in ('temple_hash','hash_rosin')) resin_verified,
 exists(select 1 from eligible f join eligible h on h.subject_id=f.subject_id and h.asset_sha256<>f.asset_sha256 and h.asset_url<>f.asset_url where f.subject_id=s.id and f.media_kind='flower' and h.media_kind in ('temple_hash','hash_rosin')) media_gate_passed
from public.media_subjects s;
revoke all on public.media_publication_gate from public,anon,authenticated;
grant select on public.media_publication_gate to authenticated;
comment on view public.media_publication_gate is 'Required media prerequisite only; no release authorization. Latest human attestations, distinct image hashes and URLs, exact subject match. No public access.';
