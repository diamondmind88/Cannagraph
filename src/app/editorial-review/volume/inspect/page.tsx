import Link from "next/link";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const revalidate=0;
export const metadata={title:"Original photograph inspection",robots:{index:false,follow:false}};
const leads=[
 {file:"Purple_Kush.jpg",path:"1/1c/Purple_Kush.jpg",label:"Purple Kush",creator:"Coaster420",license:"Public domain",note:"2008, source-reported clone; specific clone unconfirmed."},
 {file:"Bubba_Kush.jpg",path:"3/36/Bubba_Kush.jpg",label:"Bubba Kush",creator:"Coaster420",license:"Public domain",note:"2008, named bud; specific cut unconfirmed."},
 {file:"Orange_Crush1.jpg",path:"0/0f/Orange_Crush1.jpg",label:"Orange Crush",creator:"Murken",license:"Public domain",note:"2008, named bud; breeder and specific line unconfirmed."},
 {file:"Macro_cannabis_bud.jpg",path:"1/1d/Macro_cannabis_bud.jpg",label:"Mountain Jam",creator:"yogi Bushby",license:"CC BY 2.5",note:"2006 source, 2015 lighting revision; focus-stacked original archive image."},
 {file:"420Natural_GG-4_Bud_on_desk.jpg",path:"9/90/420Natural_GG-4_Bud_on_desk.jpg",label:"Gorilla Glue #4",creator:"HerrBlaze",license:"CC BY-SA 4.0",note:"2021 medical flower named 420 Natural Gorilla Glue; original clone custody unconfirmed."},
 {file:"White_Widow.jpg",path:"3/33/White_Widow.jpg",label:"White Widow (finished bud candidate)",creator:"Coaster420 (previous source record)",license:"Public-domain declaration; reconfirm source page",note:"Original directly inspected 2026-12-22. Finished bud visible; current description page unavailable, attribution and identity remain on hold."},
 {file:"White_widow.jpg",path:"5/5a/White_widow.jpg",label:"White Widow",creator:"Lenny Montana",license:"CC BY 2.0",note:"2006 living flower; optional detail only, not a finished bud plate."}
];
async function fingerprint(path:string){
 try{
 const res=await fetch("https://upload.wikimedia.org/wikipedia/commons/"+path,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(9000),headers:{"User-Agent":"Cannagraph editorial reader/1.0 (source integrity check)"}});
 if(!res.ok||!res.body||res.headers.get("content-type")?.split(";")[0]!=="image/jpeg")return null;
 const max=8*1024*1024;
 if(Number(res.headers.get("content-length")??0)>max)return null;
 const reader=res.body.getReader(),hash=createHash("sha256");let total=0;let prefix=Buffer.alloc(0);
 while(true){const c=await reader.read();if(c.done)break;total+=c.value.length;if(total>max){await reader.cancel();return null;}if(prefix.length<3)prefix=Buffer.concat([prefix,c.value.subarray(0,3-prefix.length)]);hash.update(c.value);}
 if(prefix[0]!==255||prefix[1]!==216||prefix[2]!==255)return null;
 return {digest:hash.digest("hex"),bytes:total};
 }catch{return null;}
}
export default async function Inspect({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const params=await searchParams;
 const selected=leads.find(x=>x.file===params.file);
 const result=selected?await fingerprint(selected.path):null;
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]"><header className="bg-[#101512] p-6 text-[#f1e9d7]"><Link href="/editorial-review/volume" className="underline">Volume I</Link><p className="mt-8 text-xs uppercase tracking-widest text-[#c9ac70]">Private source inspection</p><h1 className="mt-3 font-serif text-4xl">Original photograph fingerprints</h1><p className="mt-3 text-sm">Read-only technical check. No editorial approval or publication is created.</p></header><div className="mx-auto max-w-3xl space-y-4 p-5">
 <p>Choose a known Wikimedia original to retrieve its bytes and compute SHA-256 inside the authenticated server preview. A matching fingerprint identifies a file, not the genetics of its subject. Source rights, image condition, and exact identity still require review.</p>
 {leads.map(x=><section key={x.file} className="border border-[#a99d81] bg-[#faf5e9] p-4"><h2 className="font-serif text-2xl">{x.label}</h2><p className="mt-2 text-sm">{x.creator} · {x.license}</p><p className="mt-2 text-sm">{x.note}</p><div className="mt-3 flex flex-wrap gap-4 text-sm"><a href={"https://commons.wikimedia.org/wiki/File:"+x.file} target="_blank" rel="noopener noreferrer" className="underline">Source and license</a><a href={"https://upload.wikimedia.org/wikipedia/commons/"+x.path} target="_blank" rel="noopener noreferrer" className="underline">Open original file</a><Link prefetch={false} href={"/editorial-review/volume/inspect?file="+encodeURIComponent(x.file)} className="underline">Check original bytes</Link></div>
 {selected?.file===x.file&&<div className="mt-4 border-t pt-3" role="status">{result?<><p className="font-semibold">JPEG received · {result.bytes.toLocaleString()} bytes</p><p className="mt-2 break-all font-mono text-xs">{result.digest}</p><p className="mt-2 text-sm">Copy fingerprint to the private media review only after completing identity and rights checks.</p></>:<p>Original could not be verified from this server. The photograph remains withheld.</p>}</div>}</section>)}
 <Link href="/editorial-review/media" className="inline-block underline">Open Media Library</Link>
 </div></main>;
}
