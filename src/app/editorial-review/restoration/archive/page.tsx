import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import ArchiveImport from "./importer";

export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Private Restoration Archive",robots:{index:false,follow:false}};
export default async function Page(){
 const db=await createSupabaseServerClient().catch(()=>null);if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const [subjects,refs,records]=await Promise.all([db.from("media_subjects").select("id,title,priority").order("priority").limit(100),db.from("media_references").select("id,subject_id,source_url,media_hint").limit(500),db.from("restoration_archive").select("*").order("created_at",{ascending:false})]);
 if(subjects.error||refs.error||records.error)return <main className="p-8"><h1>Private archive unavailable</h1><Link href="/editorial-review/restoration">Return to studio</Link></main>;
 const references=(subjects.data??[]).flatMap(s=>(refs.data??[]).filter(r=>r.subject_id===s.id).map(r=>({id:r.id,title:s.title,url:r.source_url,hint:r.media_hint})));
 const rows=records.data??[];
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]"><header className="bg-[#101512] p-6 text-[#f1e9d7]"><nav className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/editorial-review/restoration">Restoration studio</Link><Link className="underline" href="/editorial-review/media">Media Library</Link><Link className="underline" href="/editorial-review/volume">Volume I</Link></nav><p className="mt-8 text-xs uppercase tracking-widest text-[#c9ac70]">Private · Not cleared for publication</p><h1 className="mt-3 font-serif text-4xl">Restoration archive</h1><p className="mt-3 text-sm">{rows.length} of 10 immutable pilot reservations · up to 120 MiB total original and derivative storage</p></header>
 <div className="mx-auto max-w-4xl space-y-6 p-5"><ArchiveImport references={references}/><section><h2 className="font-serif text-3xl">Restoration history</h2><p className="mt-2 text-sm">A reservation is not proof both files were uploaded. Each download independently checks its size, signature and SHA-256; missing or mismatched files fail closed. Re-import identical files to resume a partial pair. No automatic publication.</p>
 {!rows.length&&<p className="mt-4 border border-[#a99d81] p-4 text-sm">No private archive pairs yet.</p>}
 {rows.map(r=>{const ref=references.find(x=>x.id===r.reference_id);return <article key={r.id} className="mt-4 border border-[#a99d81] bg-[#faf5e9] p-5"><p className="text-xs uppercase tracking-widest">Slot {r.slot} · reserved {r.created_at.slice(0,10)}</p><h3 className="mt-2 font-serif text-2xl">{ref?.title??"Linked media reference"}</h3><p className="mt-2 break-all text-xs">{ref?.url}</p><div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><a className="underline" href={"/editorial-review/restoration/archive/file/"+r.id+"?kind=original"}>Verify &amp; retrieve original</a><a className="underline" href={"/editorial-review/restoration/archive/file/"+r.id+"?kind=restored"}>Verify &amp; retrieve restored PNG</a></div><details className="mt-4 text-xs"><summary>Attribution, adjustment history and fingerprints</summary><pre className="mt-3 whitespace-pre-wrap break-all">{JSON.stringify(r.manifest,null,2)}</pre></details></article>})}
 </section><p className="text-xs">This archive is independent of the publication verification ledger. No changes are made to existing photographs or published records.</p></div></main>;
}
