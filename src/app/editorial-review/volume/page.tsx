import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { title: "Volume I — The Legacy Collection", robots: { index: false, follow: false } };

type Review = Database["public"]["Tables"]["media_verifications"]["Row"];
const pad = (n:number) => String(n).padStart(2,"0");
const safeLink = (s:string) => { try { const u=new URL(s); return u.protocol==="https:" ? u.href : null; } catch { return null; } };
const isWikimedia = (s:string) => {try { const u=new URL(s);return u.protocol==="https:"&&u.hostname==="upload.wikimedia.org"&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/wikipedia/commons/");}catch{return false;}};
function Inline({value}:{value:string}) {
 const pattern=/\[([^\]]+)\]\((https:\/\/[^\s)]+(?:\([^)]*\)[^\s)]*)?)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
 const parts=[];let last=0;
 for(const m of value.matchAll(pattern)){
  const index=m.index??0; if(index>last)parts.push(value.slice(last,index));
  if(m[1]){const url=safeLink(m[2]??"");parts.push(url?<a key={index} href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-[#9a8050] underline-offset-4">{m[1]}</a>:m[1]);}
  else if(m[3])parts.push(<strong key={index}>{m[3]}</strong>);
  else if(m[4])parts.push(<code key={index} className="break-all text-xs">{m[4]}</code>);
  last=index+m[0].length;
 }
 if(last<value.length)parts.push(value.slice(last));
 return <>{parts}</>;
}

export default async function VolumeReader({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 const [entries,gates]=await Promise.all([db.from("volume_reader_entries").select("*").eq("edition","legacy-v1").order("entry_no").limit(100),db.from("media_publication_gate").select("*").limit(100)]);
 if(entries.error||gates.error)return <main className="p-8"><h1>Private reading edition unavailable</h1><Link href="/editorial-review">Return to editorial office</Link></main>;
 const all=entries.data??[], gateMap=new Map((gates.data??[]).map(g=>[g.subject_id,g]));
 const requested=typeof params.entry==="string"?Number(params.entry):0;
 const active=all.find(e=>e.entry_no===requested);
 const chapterNames=[...new Set(all.map(e=>e.chapter))];
 const refs=active?await db.from("media_references").select("*").eq("subject_id",active.subject_id).limit(100):null;
 const refList=refs?.data??[];
 const reviews=refList.length?await db.from("media_verifications").select("*").in("reference_id",refList.map(r=>r.id)).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1000):null;
 const latest=new Map<string,Review>();
 for(const row of reviews?.data??[])if(!latest.has(row.reference_id))latest.set(row.reference_id,row);
 const allowed=refs?.error||reviews?.error?[]:refList.flatMap(r=>{const v=latest.get(r.id);return v?.verdict==="verified"&&v.authentic_photo&&v.exact_identity&&v.single_cultivar&&v.source_inspected&&isWikimedia(v.asset_url)&&/^[a-f0-9]{64}$/.test(v.asset_sha256)?[{r,v}]:[];});
 const photos=allowed.filter(({v})=>["flower","bud_macro"].includes(v.media_kind));
 const extra=allowed.filter(({v})=>!["flower","bud_macro"].includes(v.media_kind));
 const gate=active?gateMap.get(active.subject_id):undefined;
 const prev=active?all.find(e=>e.entry_no===active.entry_no-1):undefined;
 const next=active?all.find(e=>e.entry_no===active.entry_no+1):undefined;
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]">
 <header className="border-b border-[#9a8050] bg-[#101512] px-5 py-6 text-[#f1e9d7] sm:px-10"><div className="mx-auto max-w-6xl">
 <div className="flex flex-wrap items-center justify-between gap-3 text-xs"><Link href="/editorial-review" className="underline">Editorial office</Link><Link href="/editorial-review/media" className="underline">Media Library</Link><Link href="/editorial-review/volume/inspect" className="underline">Inspect original photos</Link><Link href="/editorial-review/restoration" className="underline">Restoration studio</Link><Link href="/editorial-review/atlas" className="underline">Living Genetic Atlas</Link><span className="text-[#c9ac70]">PRIVATE · DRAFT EDITION</span></div>
 <div className="py-12 text-center"><p className="text-xs uppercase tracking-[0.35em] text-[#c9ac70]">Cannagraph · Volume I</p><h1 className="mt-4 font-serif text-5xl sm:text-7xl">The Legacy Collection</h1><p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#dfd3bd]">Twenty cultivar histories, four editorial chapters. Authentic photographs, documented provenance and unresolved origins.</p><div className="mt-6 flex justify-center gap-4 text-xs uppercase tracking-wide"><span>{all.length} manuscripts</span><span>•</span><span>Release locked</span></div></div></div></header>
 <div className="mx-auto max-w-6xl px-5 py-8 sm:px-10">
 {!active?<><section className="border-b border-[#a99d81] pb-8"><p className="text-xs uppercase tracking-widest">Photographic review queue</p><h2 className="mt-2 font-serif text-3xl">Six priority studies</h2><p className="mt-2 max-w-2xl text-sm leading-6">Named-cultivar archival photographs have open-license leads, but the exact asset and identity must pass review before any photograph appears. No stand-in photography is used.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{all.filter(e=>e.photo_priority).map(e=><Link key={e.id} href={"/editorial-review/volume?entry="+e.entry_no} className="group rounded-sm border border-[#a99d81] bg-[#faf5e9] p-5 hover:border-[#20372b]"><p className="text-xs uppercase tracking-widest text-[#73664f]">Plate {pad(e.entry_no)}</p><p className="mt-8 font-serif text-2xl group-hover:underline">{e.title}</p><p className="mt-2 text-xs">{gateMap.get(e.subject_id)?.media_gate_passed?"Flower attested · release locked":"Photograph withheld · review required"}</p></Link>)}</div></section>
 {chapterNames.map((chapter,i)=><section key={chapter} className="border-b border-[#a99d81] py-7"><p className="text-xs uppercase tracking-widest">Chapter {pad(i+1)}</p><h2 className="mt-2 font-serif text-3xl">{chapter}</h2><div className="mt-4 space-y-1">{all.filter(e=>e.chapter===chapter).map(e=><Link key={e.id} href={"/editorial-review/volume?entry="+e.entry_no} className="flex min-h-12 items-center justify-between gap-4 border-b border-[#d7cdb9] py-3"><span className="flex items-baseline gap-4"><span className="text-xs text-[#73664f]">{pad(e.entry_no)}</span><span className="font-serif text-xl">{e.title}</span></span><span aria-hidden="true">→</span></Link>)}</div></section>)}</>:<>
 <nav className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a99d81] pb-4 text-sm"><Link className="underline" href="/editorial-review/volume">All chapters</Link><span>{pad(active.entry_no)} / {all.length}</span></nav>
 <article className="mx-auto max-w-3xl py-8">
 <p className="text-xs uppercase tracking-[0.2em]">{active.chapter} · plate {pad(active.entry_no)}</p><h2 className="mt-3 font-serif text-5xl leading-tight sm:text-6xl">{active.title}</h2>
 <p className="mt-4 text-sm">Private manuscript · {gate?.media_gate_passed?"Flower media attested; release locked":"Flower gate blocked; release locked"}</p>
 {photos.length?photos.map(({r,v})=><figure key={v.id} className="mt-8 border border-[#a99d81] bg-[#101512] text-[#f1e9d7]">
 {/* eslint-disable-next-line @next/next/no-img-element -- private digest-checked image endpoint, not public optimization */}
 <img src={"/editorial-review/volume/image/"+v.id} alt={"Documented flower for "+active.title} className="mx-auto max-h-[65vh] w-full object-contain" loading="lazy"/>
 <figcaption className="p-4 text-xs leading-5">{v.photographer} · {v.rights_basis.replaceAll("_"," ")} · {v.rights_evidence}<br/>{v.identity_evidence}<br/>{safeLink(r.source_url)&&<a className="underline" href={r.source_url} rel="noopener noreferrer" target="_blank">Original source</a>}</figcaption></figure>):<section className="mt-8 border border-[#a99d81] bg-[#20372b] p-6 text-[#f1e9d7]"><p className="text-xs uppercase tracking-[0.2em] text-[#c9ac70]">Photographic plate withheld</p><h3 className="mt-3 font-serif text-2xl">Authenticity before illustration</h3><p className="mt-3 text-sm leading-6">No verified original flower asset is currently cleared for this reader. Source references remain below; there are no generated or unrelated stand-ins.</p></section>}
 <div className="mt-8 space-y-5 font-serif text-lg leading-8">{active.manuscript.split(/\n\n+/).map((paragraph,i)=><div key={i} className={paragraph.startsWith("**Scope:**")?"border-l-2 border-[#9a8050] pl-4 font-sans text-sm leading-6":""}>{paragraph.split("\n").map((line,j)=><p key={j} className={j?"mt-4":""}><Inline value={line}/></p>)}</div>)}</div>
 {extra.length>0&&<section className="mt-10"><h3 className="font-serif text-2xl">Additional archive</h3>{extra.map(({r,v})=><figure key={v.id} className="mt-4 border border-[#a99d81]">
 {/* eslint-disable-next-line @next/next/no-img-element -- protected image endpoint */}
 <img src={"/editorial-review/volume/image/"+v.id} alt={v.media_kind.replaceAll("_"," ")+" — "+active.title} className="max-h-[60vh] w-full object-contain" loading="lazy"/><figcaption className="p-3 text-xs">{v.photographer} · {v.rights_evidence} · {v.identity_evidence} {safeLink(r.source_url)&&<a href={r.source_url} className="underline" target="_blank" rel="noopener noreferrer">Source</a>}</figcaption></figure>)}</section>}
 <section className="mt-9 border-t border-[#a99d81] pt-6"><h3 className="font-serif text-2xl">Photographic source register</h3>{refs?.error||reviews?.error?<p>Media status unavailable; fail closed.</p>:refList.map(r=><details className="mt-3 border border-[#a99d81] bg-[#faf5e9] p-4" key={r.id}><summary className="cursor-pointer text-sm font-semibold">{r.media_hint.replaceAll("_"," ")} · {latest.get(r.id)?.verdict??"unverified reference"}</summary><p className="mt-3 text-sm">{r.creator_hint??"Creator unconfirmed"} · {r.rights_hint??"Rights unconfirmed"}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{r.provenance_note}</p>{safeLink(r.source_url)&&<a className="mt-3 inline-block break-all text-sm underline" href={r.source_url} target="_blank" rel="noopener noreferrer">Original source record</a>}</details>)}<Link href={"/editorial-review/media?subject="+active.subject_id} className="mt-4 inline-block underline">Review this cultivar&apos;s media</Link></section>
 <details className="mt-6 text-xs"><summary>Manuscript integrity</summary><p className="mt-2 break-all">SHA-256: {active.manuscript_sha256}</p><p>Frozen draft version: {active.edition}</p></details></article>
 <nav className="flex justify-between gap-4 border-t border-[#a99d81] py-5 text-sm">{prev?<Link className="underline" href={"/editorial-review/volume?entry="+prev.entry_no}>← {prev.title}</Link>:<span/>}{next?<Link className="underline text-right" href={"/editorial-review/volume?entry="+next.entry_no}>{next.title} →</Link>:<Link className="underline" href="/editorial-review/volume">Contents</Link>}</nav></>}
 <footer className="mt-8 border-t border-[#a99d81] py-5 text-xs text-[#73664f]">Private reading edition. Source assertions remain attributed, disputed accounts remain distinct, and no release operation is available.</footer>
 </div></main>;
}
