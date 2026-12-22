import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database";

export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Private Publication Review",robots:{index:false,follow:false}};
type Fields=Record<string,Json|undefined>;
const obj=(v:Json|undefined):Fields=>v && typeof v==="object" && !Array.isArray(v)?v:{};
const str=(v:Json|undefined)=>typeof v==="string"?v:"";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const field="mt-1 block w-full rounded border border-[#a99d81] bg-[#faf5e9] p-3 text-sm";
const inspect=(id:string)=>"/editorial-review?id="+encodeURIComponent(id)+"#inspect";
const labels:Record<string,string>={hold:"Hold",exclude:"Exclude from proposed article",include_attributed:"Include as attributed account",include_supported:"Include as supported after review"};
function options(role:string){return role==="extraction_required"?["hold"]:role==="disputed_account"||role==="qualification"?["hold","include_attributed"]:["hold","exclude","include_attributed","include_supported"];}
async function recordDecision(form:FormData){
 "use server";
 const db=await createSupabaseServerClient();
 const auth=await db.auth.getUser();
 if(auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const manifest_id=String(form.get("manifest")??""), evidence_id=String(form.get("evidence")??""),request_id=String(form.get("request")??"");
 const decision=String(form.get("decision")??""),source_check=String(form.get("source_check")??""),source_note=String(form.get("source_note")??"").trim(),conflict_disclosure=String(form.get("conflict_disclosure")??"").trim();
 const url="/editorial-review/publication?manifest="+encodeURIComponent(manifest_id);
 const fail=()=>redirect(url+"&error=1");
 if(![manifest_id,evidence_id,request_id].every(v=>uuid.test(v))||!Object.hasOwn(labels,decision)||!["not_checked","inspected","failed"].includes(source_check)||source_note.length<10||source_note.length>2000||conflict_disclosure.length>2000||form.get("confirm")!=="yes")fail();
 const item=await db.from("publication_manifest_items").select("evidence_role").eq("manifest_id",manifest_id).eq("evidence_id",evidence_id).maybeSingle();
 if(item.error||!item.data||!options(item.data.evidence_role).includes(decision))fail();
 if(decision.startsWith("include_")&&source_check!=="inspected")fail();
 if(item.data?.evidence_role==="disputed_account"&&decision==="include_attributed"&&conflict_disclosure.length<10)fail();
 const row={manifest_id,evidence_id,request_id,decision,source_check,source_note,conflict_disclosure};
 const result=await db.from("publication_claim_decisions").insert(row);
 if(result.error){
  const previous=await db.from("publication_claim_decisions").select("manifest_id,evidence_id,decision,source_check,source_note,conflict_disclosure").eq("request_id",request_id).eq("reviewer_id",auth.data.user.id).maybeSingle();
  if(previous.error||!previous.data||previous.data.manifest_id!==manifest_id||previous.data.evidence_id!==evidence_id||previous.data.decision!==decision||previous.data.source_check!==source_check||previous.data.source_note!==source_note||previous.data.conflict_disclosure!==conflict_disclosure)fail();
 }
 redirect(url+"&saved=1#"+evidence_id);
}
export default async function PublicationReview({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const manifests=await db.from("publication_manifests").select("*").order("created_at",{ascending:false}).limit(100);
 if(manifests.error)return <main className="p-8"><h1>Publication workspace unavailable</h1><Link href="/editorial-review">Return to editorial office</Link></main>;
 const all=manifests.data??[];
 const current=all.find(m=>m.id===params.manifest)??all[0];
 const snapshot=obj(current?.snapshot);
 const proposal=obj(snapshot.proposal), archive=obj(snapshot.object);
 const entries=Array.isArray(snapshot.evidence)?snapshot.evidence:[];
 const subjectCandidate=str(proposal.subject_candidate_id);
 const archiveOnly=["institutional_accession","herbarium_specimen","historical_catalog","catalog_listing","provenance_record"].includes(str(archive.object_type));
 const mediaGate=subjectCandidate&&uuid.test(subjectCandidate)?await db.from("media_publication_gate").select("*").eq("candidate_id",subjectCandidate).maybeSingle():null;
 const mediaPassed=mediaGate?.data?.media_gate_passed===true&&!mediaGate.error;

 const decisions=current?await db.from("publication_claim_decisions").select("*").eq("manifest_id",current.id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1000):null;
 const latest=new Map<string,Database["public"]["Tables"]["publication_claim_decisions"]["Row"]>();
 for(const row of decisions?.data??[])if(!latest.has(row.evidence_id))latest.set(row.evidence_id,row);
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]">
 <header className="bg-[#101512] px-5 py-10 text-[#f1e9d7] sm:px-10"><div className="mx-auto max-w-6xl"><Link className="underline text-sm" href="/editorial-review/heritage">Return to Heritage Archive</Link><p className="mt-6 text-xs uppercase tracking-widest text-[#c9ac70]">Cannagraph / private publication office</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Publication review</h1><p className="mt-3">Frozen manifests · Claim-level decisions · Publication locked</p></div></header>
 <div className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:px-10">
 <nav className="grid gap-2 sm:grid-cols-2">{all.map(m=><Link key={m.id} href={"/editorial-review/publication?manifest="+m.id} className="border p-3 underline">{str(obj(obj(m.snapshot).proposal).title)} · V{m.version}</Link>)}</nav>
 {current&&<>
 <article className="border border-[#a99d81] bg-[#faf5e9] p-6"><p className="text-xs uppercase tracking-widest">Private article preview · Not approved</p><h2 className="mt-3 font-serif text-4xl">{str(proposal.title)}</h2><p className="mt-3 text-sm">{str(proposal.collection)} · Manifest V{current.version}</p>{str(archive.identity_boundary)&&<p className="mt-4 text-sm italic">{str(archive.identity_boundary)}</p>}<p className="mt-6 leading-8 whitespace-pre-wrap">{str(proposal.draft_text)}</p><h3 className="mt-6 font-semibold">Outstanding review requirements</h3><p className="mt-2">{str(proposal.review_blockers)}</p><p className="mt-4 break-all text-xs">Frozen snapshot SHA-256: {current.snapshot_hash}</p><p className="mt-3 text-sm">This is the frozen draft, not a live article regenerated from decisions. A revised manifest must be reviewed before release.</p></article>
 {params.saved==="1"&&<p role="status" className="border p-3">Decision saved. No publication occurred.</p>}
 {params.error==="1"&&<p role="alert" className="border p-3">Decision not saved. Verify source inspection, disclosure, selection and confirmation.</p>}
 <section className="border border-[#9a8050] p-5"><h2 className="font-serif text-2xl">Mandatory media prerequisite</h2><p className="mt-3">{archiveOnly?"Archival object only: not eligible as a cultivar profile. Keep separate from the cultivar collection.":mediaPassed?"Media prerequisite met by recorded editor attestations; final release remains locked.":"Blocked: no verified finished flower or bud photograph for this exact cultivar. Resin and grow photographs are optional."}</p><Link href="/editorial-review/media" className="mt-3 inline-block underline">Open private Media Library</Link></section>
 <section className="border p-5"><h2 className="font-serif text-3xl">Claim and source review</h2><p className="mt-2 text-sm">Inspect the original source yourself before marking it inspected; this is an editorial attestation, not independent authentication. Disputed accounts must be attributed and disclosed. Extraction-required evidence stays on hold. Decisions are append-only and tied to this manifest.</p><p className="mt-3 text-sm">Recorded decisions in loaded history: {latest.size} of {entries.length} evidence links. {decisions?.error?"Decision history unavailable; editing disabled.":""}</p></section>
 {entries.map(v=>{const e=obj(v),link=obj(e.link),claim=obj(e.claim),source=obj(e.source),cr=obj(claim.record),sr=obj(source.record);const id=str(link.id),role=str(link.evidence_role),prior=latest.get(id);return <section id={id} key={id} className="border bg-[#faf5e9] p-5 scroll-mt-4"><p className="text-xs uppercase">{role.replaceAll("_"," ")} · {str(link.original_label)}</p><h3 className="mt-2 font-serif text-xl">{str(link.scope_note)}</h3><p className="mt-3 whitespace-pre-wrap break-words">{str(cr.literal_value)||str(claim.literal_value)||str(claim.statement)||"Structured assertion: inspect frozen payload."}</p><p className="mt-2 text-sm">Source: {str(sr.title)||str(source.title)||"See source record"}</p><p className="mt-2 text-sm">Locator: {str(cr.evidence_locator)||str(claim.evidence_locator)||"Inspect record"}</p><div className="mt-3 flex gap-4 flex-wrap text-sm"><Link href={inspect(str(link.claim_candidate_id))} className="underline">Inspect original claim</Link><Link href={inspect(str(link.source_candidate_id))} className="underline">Inspect original source</Link></div><details className="mt-3"><summary>Frozen evidence payload</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(e,null,2)}</pre></details>
 {prior&&<div className="mt-4 border p-3 text-sm"><p className="font-semibold">Latest decision: {labels[prior.decision]??prior.decision}</p><p>{prior.source_check} · {prior.created_at}</p><p className="whitespace-pre-wrap">{prior.source_note}</p>{prior.conflict_disclosure&&<p className="whitespace-pre-wrap">Disclosure: {prior.conflict_disclosure}</p>}</div>}
 {!decisions?.error&&<form action={recordDecision} className="mt-5 space-y-4 border-t pt-4"><input type="hidden" name="manifest" value={current.id}/><input type="hidden" name="evidence" value={id}/><input type="hidden" name="request" value={randomUUID()}/><label className="block text-sm font-semibold">Decision<select name="decision" className={field}>{options(role).map(v=><option key={v} value={v}>{labels[v]}</option>)}</select></label><label className="block text-sm font-semibold">Source check<select name="source_check" className={field}><option value="not_checked">Not checked</option><option value="inspected">I inspected the original source</option><option value="failed">Source check failed</option></select></label><label className="block text-sm font-semibold">Source verification note / exact locator<textarea name="source_note" className={field} minLength={10} maxLength={2000} required rows={3}/></label><label className="block text-sm font-semibold">Conflict disclosure (required for attributed disputed claims)<textarea name="conflict_disclosure" className={field} maxLength={2000} rows={3}/></label><label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" value="yes" required/>I confirm this records a review decision only, not permission to publish.</label><button className="min-h-11 border px-4 py-2 font-semibold">Save claim decision</button></form>}</section>})}
 </>}
 <section className="bg-[#20372b] p-6 text-[#f1e9d7]"><h2 className="font-serif text-2xl">Release remains locked</h2><p className="mt-3">No publish action exists. Final founder approval, rights and identity checks, a revised frozen article where needed, and transactional release validation are separate gates.</p></section></div></main>;
}
