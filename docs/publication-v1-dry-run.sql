-- Run through administrative connection. Read-only repeatable snapshot; no release writes.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
with current_snap as (
 select p.id,p.proposal_key,p.review_state,
 jsonb_build_object('proposal',to_jsonb(p),'object',to_jsonb(o),'subject',c.candidate_data,'evidence',coalesce((select jsonb_agg(jsonb_build_object('link',to_jsonb(e),'claim',cl.candidate_data,'source',s.candidate_data) order by e.id) from public.heritage_provenance_evidence e join public.discovery_candidates cl on cl.id=e.claim_candidate_id join public.discovery_candidates s on s.id=e.source_candidate_id where e.proposal_id=p.id),'[]'::jsonb)) snapshot
 from public.heritage_proposals p left join public.heritage_objects o on o.id=p.archive_object_id join public.discovery_candidates c on c.id=p.subject_candidate_id where p.proposal_key in ('P01','P02','P03','P04','P05','P06')
), latest as (
 select distinct on (manifest_id,evidence_id) * from public.publication_claim_decisions order by manifest_id,evidence_id,created_at desc,id desc
), check_rows as (
 select s.proposal_key,s.review_state,m.version,
 m.snapshot=s.snapshot and m.snapshot_hash=encode(sha256(convert_to(m.snapshot::text,'UTF8')),'hex') as snapshot_current,
 count(i.evidence_id) as evidence_count,
 count(d.id) as decided,
 count(i.evidence_id) filter(where d.id is null or d.source_check<>'inspected') as source_checks_outstanding,
 count(i.evidence_id) filter(where d.id is null or d.decision='hold') as undecided_or_hold,
 count(i.evidence_id) filter(where i.evidence_role='disputed_account' and (d.id is null or d.decision<>'include_attributed' or length(btrim(d.conflict_disclosure))<10)) as conflict_disclosures_outstanding,
 count(i.evidence_id) filter(where i.evidence_role='extraction_required') as extraction_required,
 count(i.evidence_id) filter(where d.decision='exclude') as exclusions_require_draft_revision,
 (count(i.evidence_id)=jsonb_array_length(m.snapshot->'evidence') and count(i.evidence_id) filter(where e.proposal_id=m.proposal_id and e.evidence_role=i.evidence_role)=count(i.evidence_id)) as item_set_matches
 from current_snap s join public.publication_manifests m on m.proposal_id=s.id and m.version=1 left join public.publication_manifest_items i on i.manifest_id=m.id left join public.heritage_provenance_evidence e on e.id=i.evidence_id left join latest d on d.manifest_id=i.manifest_id and d.evidence_id=i.evidence_id
 group by s.proposal_key,s.review_state,m.id,s.snapshot
)
select *,false as founder_release_approved,false as public_renderer_enabled,'BLOCKED_NO_RELEASE_PATH' as release_result from check_rows order by proposal_key;
ROLLBACK;
