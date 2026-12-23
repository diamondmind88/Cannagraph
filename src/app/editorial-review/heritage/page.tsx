import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { title: "Private Heritage Archive", robots: { index: false, follow: false } };

const inspect = (id:string) => "/editorial-review?id="+encodeURIComponent(id)+"#inspect";

export default async function HeritageReviewPage() {
  const db=await createSupabaseServerClient().catch(()=>null);
  if(!db) redirect("/editorial-review");
  const auth=await db.auth.getUser().catch(()=>null);
  if(!auth || auth.error || auth.data.user?.app_metadata.cannagraph_editor!==true) redirect("/editorial-review");
  const [objects,proposals,evidence]=await Promise.all([
    db.from("heritage_objects").select("*").order("object_key").limit(100),
    db.from("heritage_proposals").select("*").order("proposal_key").limit(100),
    db.from("heritage_provenance_evidence").select("*").order("created_at").order("id").limit(1000),
  ]);
  if(objects.error||proposals.error||evidence.error) return <main className="mx-auto max-w-3xl p-8"><h1 className="font-serif text-4xl">Heritage archive unavailable</h1><p className="mt-3">No draft data displayed. Check editorial permissions and the archive migration.</p><Link href="/editorial-review" className="mt-5 inline-block underline">Return to review office</Link></main>;
  const objectMap=new Map((objects.data??[]).map(o=>[o.id,o]));
  return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]">
    <header className="bg-[#101512] px-5 py-10 text-[#f1e9d7] sm:px-10"><div className="mx-auto max-w-6xl"><Link href="/editorial-review" className="text-sm underline">Return to editorial office</Link><p className="mt-6 text-xs uppercase tracking-widest text-[#c9ac70]">Cannagraph / private research archive</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">The Heritage Archive</h1><p className="mt-4 max-w-3xl leading-7">Institutional accessions, preserved specimens, historical documents and attributed legacy accounts. Drafts only; all publication is locked.</p></div></header>
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:px-10">
      <Link href="/editorial-review/publication" className="inline-block border border-[#a99d81] p-3 font-semibold underline">Open private publication approval workspace</Link>
      <section className="grid grid-cols-3 gap-3" aria-label="Loaded inventory">{[["Archival objects",objects.data?.length??0],["Proposals",proposals.data?.length??0],["Evidence links",evidence.data?.length??0]].map(([label,count])=><div key={label} className="border border-[#a99d81] p-3 sm:p-5"><p className="text-xs uppercase">{label}</p><p className="mt-2 text-2xl font-semibold">{count}</p></div>)}</section>
      <p className="text-sm">Read-only bounded inventory. Evidence labels reflect earlier research, not new source verification. Matching fingerprints document the intake snapshot; revalidation is required before any approval.</p>
      {(proposals.data??[]).map(p=>{
        const o=p.archive_object_id?objectMap.get(p.archive_object_id):undefined;
        const links=(evidence.data??[]).filter(e=>e.proposal_id===p.id);
        return <article key={p.id} id={p.proposal_key} className="border border-[#a99d81] bg-[#faf5e9] p-5 sm:p-7">
          <div className="flex flex-wrap gap-2 text-xs uppercase tracking-wider"><span>{p.proposal_key}</span><span>{p.collection}</span><span className="border border-[#a99d81] px-2 py-1">{p.review_state==="hold"?"Hold — unresolved evidence":"Proposed — review required"}</span></div>
          <h2 className="mt-3 font-serif text-3xl break-words">{p.title}</h2>
          {o&&<dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{[["Object type",o.object_type.replaceAll("_"," ")],["Institution / publisher",o.institution??"Not recorded"],["Identifier",o.institutional_identifier??"Not recorded"],["Recorded date",o.object_date_text??"Unknown"],["Identity boundary",o.identity_boundary]].map(([k,v])=><div key={k}><dt className="font-semibold">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>}
          {!o&&<p className="mt-3 text-sm">Legacy candidate account, not a newly asserted archival object or canonical cultivar.</p>}
          <p className="mt-5 leading-7">{p.draft_text}</p>
          <div className="mt-5 border-l-4 border-[#9a8050] pl-4"><h3 className="font-semibold">Review blockers</h3><p className="mt-1 text-sm leading-6">{p.review_blockers}</p></div>
          <p className="mt-4 text-sm"><Link href={inspect(p.subject_candidate_id)} className="underline">Inspect subject candidate and record editorial note</Link></p>
          <details className="mt-4 border p-3"><summary className="cursor-pointer font-semibold">Evidence manifest ({links.length} links)</summary>
            <ul className="mt-3 space-y-3">{links.map(e=><li key={e.id} className="border-b border-[#d8cdb6] pb-3 text-sm"><p className="font-semibold">{e.scope_note}</p><p className="mt-1">{e.evidence_role.replaceAll("_"," ")} · Original label: {e.original_label}</p><div className="mt-2 flex flex-wrap gap-3"><Link href={inspect(e.claim_candidate_id)} className="underline">Inspect claim</Link><Link href={inspect(e.source_candidate_id)} className="underline">Inspect source</Link></div><details className="mt-2"><summary className="cursor-pointer text-xs">Snapshot hashes</summary><p className="mt-1 break-all text-xs">Claim: {e.claim_fingerprint}<br/>Source: {e.source_fingerprint}</p></details></li>)}</ul>
            <p className="mt-3 break-all text-xs">Subject snapshot: {p.subject_fingerprint}</p></details>
        </article>;
      })}
      <section className="border border-[#9a8050] bg-[#20372b] p-6 text-[#f1e9d7]"><h2 className="font-serif text-3xl">Publication gate — locked</h2><p className="mt-3 leading-7">Review original sources, resolve or attribute conflicts, check media rights and freeze an approved manifest before publication. A candidate note is not a proposal approval. This route cannot publish or mutate records.</p></section>
    </div></main>;
}
