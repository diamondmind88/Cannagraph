import Link from "next/link";
import {redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import LivingAtlas,{type Account,type Entry,type Term} from "./living-atlas";
import {z} from "zod";
export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Private Living Genetic Atlas",robots:{index:false,follow:false}};
const termsSchema=z.array(z.object({label:z.string().min(1),role:z.string().min(1),entry:z.number().int().min(1).max(20).optional()})).min(1).max(4);
const stateSchema=z.enum(["attributed","disputed","research_lead"]);
export default async function Page(){
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const [manuscripts,accounts]=await Promise.all([db.from("volume_reader_entries").select("id,entry_no,title,chapter,manuscript").eq("edition","legacy-v1").order("entry_no").limit(20),db.from("volume_atlas_accounts").select("*").order("account_key").limit(100)]);
 if(manuscripts.error||accounts.error)return <main className="p-6"><h1>Private atlas unavailable</h1><Link href="/editorial-review/volume">Return to Volume I</Link></main>;
 const entries:Entry[]=(manuscripts.data??[]).map(e=>{
 const valid:Account[]=(accounts.data??[]).filter(a=>a.entry_id===e.id).flatMap(a=>{
 const terms=termsSchema.safeParse(a.terms),state=stateSchema.safeParse(a.evidence_state);
 if(!terms.success||!state.success)return [];
 const clean:Term[]=terms.data.map(t=>t.entry===undefined?{label:t.label,role:t.role}:{label:t.label,role:t.role,entry:t.entry});
 return [{id:a.id,label:a.label,state:state.data,terms:clean,note:a.evidence_note}];
 });
 const narrative=e.manuscript.split(/\n\n+/).find(s=>!s.startsWith("**")&&s.trim().length>0)??"See the full manuscript for historical context.";
 return {n:e.entry_no,title:e.title,chapter:e.chapter,summary:narrative,accounts:valid};
 });
 return <main className="min-h-screen bg-[#101512] text-[#f1e9d7]"><header className="mx-auto max-w-6xl border-b border-[#675e46] px-4 py-6 sm:px-8"><nav className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/editorial-review">Editorial office</Link><Link className="underline" href="/editorial-review/volume">Volume I</Link></nav><p className="mt-7 text-xs uppercase tracking-[.3em] text-[#c9ac70]">Cannagraph · Private prototype</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Living Genetic Atlas</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#d2cebd]">Explore cannabis history as a growing botanical sculpture. Select a cultivar or a numbered flower site to inspect the account behind its branch. Attribution is not proof of a pedigree.</p><p className="mt-4 text-xs text-[#c9ac70]">{entries.length} cultivars · {entries.reduce((n,e)=>n+e.accounts.length,0)} private relationship accounts · No publication</p></header><LivingAtlas entries={entries}/></main>;
}
