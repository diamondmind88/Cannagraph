import Link from "next/link";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import type {Database} from "@/types/database";
export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Private Media Library",robots:{index:false,follow:false}};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds=["flower","bud_macro","grow","plant_structure","temple_hash","hash_rosin","microscopy","historical","other"];
const rights=["unknown","public_domain","commercial_license","written_permission","restricted"];
const field="mt-1 block w-full rounded border border-[#a99d81] bg-[#faf5e9] p-3 text-sm";
const human=(v:string)=>v.replaceAll("_"," ");
async function saveReview(form:FormData){
 "use server";
 const db=await createSupabaseServerClient();
 const auth=await db.auth.getUser();
 if(auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const value=(key:string)=>String(form.get(key)??"").trim();
 const checked=(key:string)=>form.get(key)==="yes";
 const subject=value("subject");
 const url="/editorial-review/media?subject="+encodeURIComponent(subject);
 const fail=()=>redirect(url+"&error=1");
 const row={reference_id:value("reference"),request_id:value("request"),verdict:value("verdict"),media_kind:value("media_kind"),asset_url:value("asset_url"),asset_sha256:value("asset_sha256").toLowerCase(),photographer:value("photographer"),identity_evidence:value("identity_evidence"),rights_basis:value("rights_basis"),rights_evidence:value("rights_evidence"),source_inspected:checked("source_inspected"),authentic_photo:checked("authentic_photo"),exact_identity:checked("exact_identity"),single_cultivar:checked("single_cultivar"),note:value("note")};
 if(![subject,row.reference_id,row.request_id].every(v=>uuid.test(v))||!["hold","reject","verified"].includes(row.verdict)||!kinds.includes(row.media_kind)||!rights.includes(row.rights_basis)||row.note.length<10||row.note.length>2000||!checked("confirm"))fail();
 if([row.asset_url,row.photographer,row.identity_evidence,row.rights_evidence].some(v=>v.length>4000))fail();
 const ref=await db.from("media_references").select("id").eq("id",row.reference_id).eq("subject_id",subject).maybeSingle();
 if(ref.error||!ref.data)fail();
 if(row.verdict==="verified"&&(!row.source_inspected||!row.authentic_photo||!row.exact_identity||!row.single_cultivar||!/^https:\/\//.test(row.asset_url)||! /^[a-f0-9]{64}$/.test(row.asset_sha256)||row.photographer.length<2||row.identity_evidence.length<20||!["public_domain","commercial_license","written_permission"].includes(row.rights_basis)||row.rights_evidence.length<20))fail();
 const result=await db.from("media_verifications").insert(row);
 if(result.error)fail();
 redirect(url+"&saved=1#"+row.reference_id);
}
export default async function MediaLibrary({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const [subjects,gates]=await Promise.all([db.from("media_subjects").select("*").order("priority").limit(100),db.from("media_publication_gate").select("*").order("priority").limit(100)]);
 if(subjects.error||gates.error)return <main className="p-8"><h1>Private media library unavailable</h1><Link href="/editorial-review">Return to editorial office</Link></main>;
 const list=subjects.data??[], statuses=new Map((gates.data??[]).map(g=>[g.subject_id,g]));
 const selected=list.find(s=>s.id===params.subject)??list[0];
 const references=selected?await db.from("media_references").select("*").eq("subject_id",selected.id).order("created_at").limit(100):null;
 const refs=references?.data??[];
 const reviews=refs.length?await db.from("media_verifications").select("*").in("reference_id",refs.map(r=>r.id)).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1000):null;
 const latest=new Map<string,Database["public"]["Tables"]["media_verifications"]["Row"]>();
 for(const r of reviews?.data??[])if(!latest.has(r.reference_id))latest.set(r.reference_id,r);
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]">
 <header className="bg-[#101512] px-5 py-10 text-[#f1e9d7] sm:px-10"><div className="mx-auto max-w-6xl"><Link className="underline text-sm" href="/editorial-review">Return to editorial office</Link><p className="mt-6 text-xs uppercase tracking-widest text-[#c9ac70]">Cannagraph / private photographic archive</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Media Library</h1><p className="mt-3">Authentic imagery · Exact cultivar identity · Documented usage rights</p><Link href="/editorial-review/media/restoration" className="mt-4 inline-block underline text-[#c9ac70]">Open Photo Restoration Studio</Link></div></header>
 <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-10">
 <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[["Loaded subjects",list.length],["Media eligible",(gates.data??[]).filter(g=>g.media_gate_passed).length],["Publication", "Locked"]].map(([k,v])=><div key={k} className="border p-4"><p className="text-xs uppercase">{k}</p><p className="mt-2 text-2xl font-semibold">{v}</p></div>)}</section>
 <p className="text-sm">At least one authentic finished flower or bud photograph is mandatory, with exact cultivar identity and documented commercial-use rights. Additional bud angles, grow shots, plant structure, microscopy, temple hash and hash rosin are optional. A reviewer attestation is not automatic proof. No image is copied or displayed from an unverified page.</p>
 <nav className="grid gap-2 sm:grid-cols-2">{list.map(s=>{const g=statuses.get(s.id);return <Link key={s.id} href={"/editorial-review/media?subject="+s.id} className="border p-3"><p className="font-semibold underline">{s.priority}. {s.title}</p><p className="text-xs">{g?.reference_count??0} source leads · {g?.media_gate_passed?"Media prerequisite met":"Media gate blocked"}</p></Link>})}</nav>
 {selected&&<section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-3xl">{selected.title}</h2><p className="mt-3">{selected.research_note}</p><p className="mt-3 text-sm">Flower/bud (required): {statuses.get(selected.id)?.flower_verified?"attested":"missing"} · Resin (optional): {statuses.get(selected.id)?.resin_verified?"attested":"not recorded"}</p>{selected.candidate_id&&<Link href={"/editorial-review?id="+selected.candidate_id+"#inspect"} className="mt-3 inline-block underline">Inspect exact candidate</Link>}</section>}
 {params.saved==="1"&&<p role="status" className="border p-3">Media review recorded. No publication occurred.</p>}
 {params.error==="1"&&<p role="alert" className="border p-3">Review not saved. Check required fields and evidence.</p>}
 {references?.error||reviews?.error?<p role="alert" className="border p-3">Reference or review history unavailable. Verification disabled.</p>:null}
 {selected&&!refs.length&&<p className="border p-4">No source leads yet. Add references through the administrator intake process; no eligibility is implied.</p>}
 {refs.map(r=>{const prior=latest.get(r.id);return <article id={r.id} key={r.id} className="border bg-[#faf5e9] p-5 scroll-mt-4"><p className="text-xs uppercase">{human(r.media_hint)} · {prior?human(prior.verdict):"Unverified lead"}</p><h3 className="mt-2 font-serif text-xl">Source reference</h3><p className="mt-2 break-all text-sm">{r.source_url}</p><p className="mt-3">{r.provenance_note}</p><p className="mt-2 text-sm">Creator lead: {r.creator_hint??"Unknown"} · Rights lead: {r.rights_hint??"Unknown"}</p>{prior&&<div className="mt-3 border p-3 text-sm"><p>Latest review: {human(prior.verdict)} · {prior.created_at}</p><p className="whitespace-pre-wrap">{prior.note}</p><p className="break-all">Asset SHA-256: {prior.asset_sha256||"Not supplied"}</p></div>}
 <details className="mt-4 border p-3"><summary>Review history ({(reviews?.data??[]).filter(x=>x.reference_id===r.id).length})</summary>{(reviews?.data??[]).filter(x=>x.reference_id===r.id).map(x=><div key={x.id} className="mt-3 border-t pt-3 text-sm"><p>{human(x.verdict)} · {x.created_at}</p><p>{x.note}</p><p>Rights: {human(x.rights_basis)} — {x.rights_evidence}</p><p>Identity: {x.identity_evidence}</p></div>)}</details>
 {!references?.error&&!reviews?.error&&<details className="mt-4 border p-3"><summary className="font-semibold">Record media verification</summary><form action={saveReview} className="mt-4 space-y-4"><input type="hidden" name="subject" value={selected?.id}/><input type="hidden" name="reference" value={r.id}/><input type="hidden" name="request" value={randomUUID()}/>
 <label className="block text-sm font-semibold">Disposition<select name="verdict" className={field}><option value="hold">Hold</option><option value="reject">Reject</option><option value="verified">Verify (requires complete evidence)</option></select></label>
 <label className="block text-sm font-semibold">Actual media type<select name="media_kind" defaultValue={r.media_hint} className={field}>{kinds.map(k=><option key={k} value={k}>{k==="flower"?"Finished flower / bud":k==="bud_macro"?"Finished bud close-up":human(k)}</option>)}</select></label>
 <label className="block text-sm">Exact original asset URL<input name="asset_url" className={field} maxLength={4000}/></label><label className="block text-sm">SHA-256 of actual original image bytes (64 hex characters)<input name="asset_sha256" className={field} maxLength={64}/></label><label className="block text-sm">Photographer / creator<input name="photographer" className={field} maxLength={4000}/></label><label className="block text-sm">Exact cultivar identity evidence<textarea name="identity_evidence" className={field} maxLength={4000} rows={3}/></label>
 <label className="block text-sm">Rights basis<select name="rights_basis" className={field}>{rights.map(k=><option key={k} value={k}>{human(k)}</option>)}</select></label><label className="block text-sm">Rights evidence, scope and restrictions<textarea name="rights_evidence" className={field} maxLength={4000} rows={3}/></label>
 {[["source_inspected","I inspected the original source"],["authentic_photo","I confirmed authentic, non-generated photography"],["exact_identity","I checked the exact cut or seed-line identity"],["single_cultivar","I checked that the material is not an unrelated cross or blend"]].map(([k,v])=><label key={k} className="flex gap-2 text-sm"><input type="checkbox" name={k} value="yes"/>{v}</label>)}
 <label className="block text-sm">Review note<textarea name="note" className={field} minLength={10} maxLength={2000} rows={3} required/></label><label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" value="yes" required/>I confirm this is my editorial attestation, not permission to publish.</label><button className="border px-4 py-2 font-semibold">Save private review</button></form></details>}</article>})}
 <section className="bg-[#20372b] p-6 text-[#f1e9d7]"><h2 className="font-serif text-2xl">Release locked</h2><p className="mt-3">Media eligibility is necessary but not sufficient. Source evidence, final manuscript, rights and founder approval must still pass release validation.</p></section>
 </div></main>;
}
