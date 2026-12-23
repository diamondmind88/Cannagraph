-- Required media gate for any cultivar-profile release. Missing registry row fails closed.
-- Archive-only drafts are not cultivar profiles. No release writes or authorization.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
select p.proposal_key,p.title,case when o.object_type in ('institutional_accession','herbarium_specimen','historical_catalog','catalog_listing','provenance_record') then 'ARCHIVE_ONLY_NOT_CULTIVAR' when g.media_gate_passed is true then 'MEDIA_PREREQUISITE_MET_RELEASE_LOCKED' else 'BLOCKED_MISSING_VERIFIED_FLOWER' end as media_preflight,false as release_authorized from public.heritage_proposals p left join public.heritage_objects o on o.id=p.archive_object_id left join public.media_publication_gate g on g.candidate_id=p.subject_candidate_id order by p.proposal_key;
ROLLBACK;
