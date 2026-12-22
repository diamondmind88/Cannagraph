-- Flower/bud photography is required. Resin and living-plant imagery are optional.
alter table public.media_references drop constraint media_references_media_hint_check, add constraint media_references_media_hint_check check(media_hint in ('flower','bud_macro','grow','plant_structure','temple_hash','hash_rosin','microscopy','historical','other'));
alter table public.media_verifications drop constraint media_verifications_media_kind_check, add constraint media_verifications_media_kind_check check(media_kind in ('flower','bud_macro','grow','plant_structure','temple_hash','hash_rosin','microscopy','historical','other'));
create or replace view public.media_publication_gate with (security_invoker=true) as
with latest as (
 select distinct on(reference_id) * from public.media_verifications order by reference_id,created_at desc,id desc
), eligible as (
 select r.subject_id,v.media_kind,v.asset_sha256,v.asset_url from public.media_references r join latest v on v.reference_id=r.id where v.verdict='verified'
)
select s.id subject_id,s.candidate_id,s.entity_id,s.title,s.priority,
 (select count(*) from public.media_references r where r.subject_id=s.id) reference_count,
 exists(select 1 from eligible f where f.subject_id=s.id and f.media_kind in ('flower','bud_macro')) flower_verified,
 exists(select 1 from eligible h where h.subject_id=s.id and h.media_kind in ('temple_hash','hash_rosin')) resin_verified,
 exists(select 1 from eligible f where f.subject_id=s.id and f.media_kind in ('flower','bud_macro')) media_gate_passed
from public.media_subjects s;
comment on view public.media_publication_gate is 'Mandatory authentic finished flower/bud photograph with exact cultivar provenance and documented rights. Resin, grow and structure photos optional. Not release authorization.';
