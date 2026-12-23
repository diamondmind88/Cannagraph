import Link from "next/link";
import {redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import RestorationStudio from "./studio";
export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Private Photo Restoration Studio",robots:{index:false,follow:false}};
export default async function RestorationPage(){
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const [entries,subjects,refs,reviews]=await Promise.all([db.from("volume_reader_entries").select("subject_id").eq("edition","legacy-v1").limit(100),db.from("media_subjects").select("id,title").limit(100),db.from("media_references").select("id,subject_id,source_url").limit(1000),db.from("media_verifications").select("*").order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1000)]);
 if(entries.error||subjects.error||refs.error||reviews.error)return <main className="p-8"><p>Private restoration inventory unavailable. No images loaded.</p><Link href="/editorial-review/media">Media Library</Link></main>;
 const volume=new Set(entries.data.map(e=>e.subject_id));
 const subjectMap=new Map(subjects.data.map(s=>[s.id,s.title]));
 const refMap=new Map(refs.data.map(r=>[r.id,r]));
 const seen=new Set<string>();
 const assets=reviews.data.flatMap(v=>{
 if(seen.has(v.reference_id))return [];
 seen.add(v.reference_id);
 const ref=refMap.get(v.reference_id);
 if(!ref||!volume.has(ref.subject_id)||v.verdict!=="verified"||!v.source_inspected||!v.authentic_photo||!v.exact_identity||!v.single_cultivar||!["public_domain","commercial_license","written_permission"].includes(v.rights_basis)||!v.rights_evidence.trim()||!v.photographer.trim()||!/^[a-f0-9]{64}$/.test(v.asset_sha256))return [];
 try{const url=new URL(v.asset_url);if(url.protocol!=="https:"||url.hostname!=="upload.wikimedia.org"||!url.pathname.startsWith("/wikipedia/commons/")||url.port||url.username||url.password||url.hash||url.search)return [];}catch{return [];}
 if(/\b(?:CC[ -]BY[ -](?:NC|ND)|noncommercial|no derivatives|nonderivative|all rights reserved)\b/i.test(v.rights_evidence))return [];
 return [{id:v.id,title:subjectMap.get(ref.subject_id)??"Verified photograph",photographer:v.photographer,rightsBasis:v.rights_basis,rightsEvidence:v.rights_evidence,sourceUrl:ref.source_url,assetUrl:v.asset_url,sha256:v.asset_sha256}];
 });
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]"><header className="bg-[#101512] p-6 text-[#f1e9d7]"><div className="mx-auto max-w-4xl"><Link href="/editorial-review/media" className="underline text-sm">Media Library</Link><p className="mt-6 text-xs uppercase tracking-widest text-[#c9ac70]">Cannagraph · private editorial workstation</p><h1 className="mt-3 font-serif text-4xl sm:text-5xl">Photo Restoration Studio</h1><p className="mt-3 text-sm">Original photographs preserved. Traditional digital adjustments only.</p></div></header><div className="mx-auto max-w-4xl space-y-5 p-5"><p className="text-sm">This first version creates a local, reversible proof from a fingerprint-checked original already approved for the Volume I reader. It does not change the original, approve new imagery, transfer copyright, store derivative files, or publish. Rights must permit adaptation; keep the original creator credit and applicable license alongside the proof.</p><RestorationStudio assets={assets}/><Link href="/editorial-review/volume/inspect" className="underline text-sm">Inspect original photograph fingerprints</Link></div></main>;
}
