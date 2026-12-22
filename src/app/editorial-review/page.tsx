import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { title: "Private editorial review", robots: { index: false, follow: false } };

type Candidate = Database["public"]["Tables"]["discovery_candidates"]["Row"];
type Fields = Record<string, Json | undefined>;
const types = ["entity", "claim", "source", "name", "lineage"] as const;
const states = ["pending", "accepted", "rejected", "duplicate"] as const;
const size = 25;
const cap = 2000;
const input = "min-h-11 w-full rounded border border-[#a99d81] bg-[#faf5e9] px-3 py-2 text-sm";
const btn = "inline-flex min-h-11 items-center justify-center rounded border border-[#345542] px-4 py-2 text-sm font-semibold hover:underline";
const obj = (x: Json | undefined): Fields => x && typeof x === "object" && !Array.isArray(x) ? x : {};
const val = (x: Json | undefined): string => typeof x === "string" ? x : typeof x === "number" || typeof x === "boolean" ? String(x) : "";
const read = (c: Candidate, ...keys: string[]) => {
  const outer = obj(c.candidate_data), inner = obj(outer.record);
  for (const key of keys) { const v = val(inner[key]) || val(outer[key]); if (v) return v; }
  return "";
};
const nameOf = (c: Candidate) => read(c, "canonical_name", "name", "subject", "title", "alias", "child", "predicate", "topic", "statement", "finding") || c.candidate_type + " candidate";
const labelOf = (c: Candidate) => read(c, "claim_status", "evidence_class", "authenticity_state", "assessment", "status") || "Unclassified";
const readinessOf = (c: Candidate) => read(c, "publication_readiness", "review_state") || "Unspecified";
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const conflictHint = (c: Candidate) => /disput|conflict|contradict|unresolved|collision/i.test([labelOf(c),read(c,"assessment","identity_assessment","identity_resolution","limitation","limitations","qualification"),readinessOf(c)].join(" ")) || Boolean(obj(c.candidate_data).accounts || obj(c.candidate_data).unresolved);
function sourceUrl(value: string) { try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; } catch { return null; } }
function allowed(user: { app_metadata: Record<string, unknown> } | null) { return user?.app_metadata.cannagraph_editor === true; }

async function signIn(form: FormData) {
  "use server";
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password || email.length > 254 || password.length > 1024) redirect("/editorial-review?error=login");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !allowed(data.user)) {
    if (data.session) await supabase.auth.signOut({ scope: "local" });
    redirect("/editorial-review?error=login");
  }
  redirect("/editorial-review");
}
async function signOut() {
  "use server";
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/editorial-review");
}

function Login({ error, unavailable }: { error: boolean; unavailable: boolean }) {
  return <main className="mx-auto max-w-xl px-5 py-20"><p className="text-xs uppercase tracking-widest text-[#345542]">Cannagraph / restricted access</p><h1 className="mt-4 font-serif text-5xl">Editorial review</h1><p className="mt-5 leading-7">Authorized editors only. Research candidates are not public records. No self-registration or publication controls are available.</p>
    {unavailable ? <p role="alert" className="mt-6 border p-4">Authentication is not configured or is unavailable. No research data has been requested.</p> : <form action={signIn} className="mt-8 space-y-4"><label className="block text-sm font-semibold">Email<input name="email" type="email" autoComplete="username" required className={input+" mt-1"} /></label><label className="block text-sm font-semibold">Password<input name="password" type="password" autoComplete="current-password" required className={input+" mt-1"} /></label>{error && <p role="alert" className="text-sm">Unable to sign in with an authorized editorial account.</p>}<button className={btn}>Sign in</button></form>}
    <Link href="/editorial" className="mt-8 inline-block text-sm underline">Return to public encyclopedia</Link></main>;
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const param = (k: string) => typeof params[k] === "string" ? params[k] : "";
  const supabase = await createSupabaseServerClient().catch(() => null);
  if (!supabase) return <Login error={false} unavailable />;
  const auth = await supabase.auth.getUser().catch(() => null);
  if (!auth || auth.error || !auth.data.user || !allowed(auth.data.user)) return <Login error={param("error")==="login"} unavailable={false}/>;

  // Only the authenticated user's RLS-scoped client is used. No privileged credentials.
  const all: Candidate[] = [];
  let failed = false;
  for (let offset = 0; offset < cap; offset += 250) {
    const { data, error } = await supabase.from("discovery_candidates").select("*").order("created_at",{ascending:false}).order("id").range(offset, offset + 249);
    if (error) { failed = true; break; }
    all.push(...(data ?? []));
    if (!data || data.length < 250) break;
  }
  const [countResult, identityResult, jobsResult] = await Promise.all([
    supabase.from("discovery_candidates").select("id",{count:"exact",head:true}),
    supabase.from("identity_candidates").select("id,left_entity_id,right_entity_id,status,score,reasons").order("created_at",{ascending:false}).limit(50),
    supabase.from("research_jobs").select("id,job_type,status,updated_at,attempts").neq("status","completed").order("updated_at",{ascending:false}).limit(50),
  ]);
  if (failed || countResult.error || identityResult.error || jobsResult.error) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-serif text-4xl">Editorial access not enabled</h1><p className="mt-4">Your account is recognized, but the read-only database policy is not available. No candidate results are displayed. Contact the archive administrator.</p><form action={signOut} className="mt-6"><button className={btn}>Sign out</button></form></main>;

  const q = param("q").slice(0,120);
  const type = types.find(t=>t===param("type")) ?? "";
  const status = states.find(t=>t===param("status")) ?? "";
  const conflict = param("conflict")==="1";
  const selectedId = param("id");
  const match = all.filter(c=>(!type||c.candidate_type===type)&&(!status||c.status===status)&&(!conflict||conflictHint(c))&&(!q||normalize([nameOf(c),labelOf(c),readinessOf(c),read(c,"origin_packet","packet","packet_id"),read(c,"literal_value","statement","assertion"),c.id,c.research_job_id].join(" ")).includes(normalize(q))));
  const pageCount=Math.max(1,Math.ceil(match.length/size));
  const rawPage=Number(param("page")||"1");
  const page=Math.min(pageCount,Math.max(1,Number.isFinite(rawPage)?Math.trunc(rawPage):1));
  const selected=all.find(c=>c.id===selectedId);
  const link=(p:number,id?:string)=>"/editorial-review?"+new URLSearchParams({q,type,status,conflict:conflict?"1":"0",page:String(p),...(id?{id}:{})}).toString();
  const counts=types.map(t=>[t,all.filter(c=>c.candidate_type===t&&c.status==="pending").length] as const);
  const subjectId=selected&&read(selected,"subject_entity_id","entity_id");
  const sourceId=selected&&read(selected,"source_id");
  const related=selected?all.filter(c=>c.id!==selected.id && ((subjectId && read(c,"subject_entity_id","entity_id")===subjectId)||(sourceId && read(c,"source_id")===sourceId)||(selected.candidate_type==="entity" && c.candidate_type==="entity" && normalize(nameOf(c))===normalize(nameOf(selected))))).slice(0,30):[];
  const source=selected&&sourceUrl(read(selected,"original_url","source_url","evidence_url","url","archive_url"));
  return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]">
    <header className="bg-[#101512] px-5 py-9 text-[#f1e9d7] sm:px-10"><div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-[#c9ac70]">Cannagraph / private editorial office</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Research review</h1><p className="mt-3 text-sm">Read-only mode · Publication locked</p></div><form action={signOut}><button className="min-h-11 border border-[#c9ac70] px-4 text-sm">Sign out</button></form></div></header>
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-10">
      <section aria-label="Inventory" className="grid grid-cols-2 gap-3 lg:grid-cols-6"><div className="border p-4"><p className="text-xs uppercase">Loaded / total</p><p className="mt-2 text-2xl font-semibold">{all.length} / {countResult.count??"?"}</p></div>{counts.map(([t,n])=><div className="border p-4" key={t}><p className="text-xs uppercase">Pending {t}</p><p className="mt-2 text-2xl font-semibold">{n}</p></div>)}</section>
      {(countResult.count??0)>all.length && <p role="status" className="border p-4 text-sm">Bounded inventory: only the first {cap} records are inspected. Counts and filters refer to loaded rows.</p>}
      <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">Candidate inbox</h2><form method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm">Search records<input name="q" defaultValue={q} className={input} placeholder="Name, packet, claim, ID"/></label><label className="text-sm">Candidate type<select name="type" defaultValue={type} className={input}><option value="">All types</option>{types.map(t=><option key={t}>{t}</option>)}</select></label><label className="text-sm">Review status<select name="status" defaultValue={status} className={input}><option value="">All states</option>{states.map(t=><option key={t}>{t}</option>)}</select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="conflict" value="1" defaultChecked={conflict}/> Possible conflict flags</label><button className={btn}>Apply filters</button><Link className={btn} href="/editorial-review">Clear filters</Link></form>
      <p className="mt-5 text-sm">{match.length} matching records · Page {page} of {pageCount}</p>
      <div className="mt-4 divide-y divide-[#d8cdb6] border-y border-[#d8cdb6]">{match.slice((page-1)*size,page*size).map(c=><Link href={link(page,c.id)+"#inspect"} key={c.id} className="block py-4 hover:underline"><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs uppercase"><span>{c.candidate_type}</span><span>{c.status}</span>{conflictHint(c)&&<span>Possible conflict</span>}</div><p className="mt-1 break-words font-serif text-lg">{nameOf(c)}</p><p className="mt-1 break-words text-xs">{labelOf(c)} · {readinessOf(c)}</p></Link>)}</div>{!match.length&&<p className="py-5 text-sm">No matching candidates.</p>}
      <nav aria-label="Pagination" className="mt-5 flex flex-wrap gap-3">{page>1&&<Link className={btn} href={link(page-1)}>Previous</Link>}{page<pageCount&&<Link className={btn} href={link(page+1)}>Next</Link>}</nav></section>
      <section id="inspect" className="scroll-mt-5 border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-3xl">Evidence inspector</h2>{selected?<><h3 className="mt-4 break-words font-serif text-2xl">{nameOf(selected)}</h3><dl className="mt-4 grid gap-4 break-words text-sm sm:grid-cols-2">{[["Candidate ID",selected.id],["Job ID",selected.research_job_id],["Review state",selected.status],["Original label",labelOf(selected)],["Publication readiness",readinessOf(selected)],["Original confidence",read(selected,"confidence","evidence_confidence")||"Not recorded"],["Identity type",read(selected,"entity_type")||"Not recorded"],["Evidence locator",read(selected,"evidence_locator","locator","page")||"Not recorded"],["Packet",read(selected,"origin_packet","packet","packet_id")||"Not recorded"],["Conflict screening",conflictHint(selected)?"Flagged for human inspection":"No simple flag detected; not cleared"]].map(([k,v])=><div key={k}><dt className="font-semibold">{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="mt-5 whitespace-pre-wrap break-words leading-7">{read(selected,"literal_value","statement","assertion","finding","summary")||"No normalized assertion; inspect original payload."}</p>{source&&<a className="mt-3 block break-all underline" href={source} target="_blank" rel="noreferrer noopener">Open recorded source ↗</a>}
      <details className="mt-6 border p-4"><summary className="cursor-pointer font-semibold">Original research payload (unverified)</summary><pre className="mt-4 max-h-[32rem] overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(selected.candidate_data,null,2)}</pre></details>
      <h3 className="mt-8 font-serif text-2xl">Identity & source cross-references</h3><p className="mt-2 text-sm">Exact staged identifiers or normalized name matches; these are review leads, not automatic merges or proof of independent corroboration.</p>{related.length?<ul className="mt-3 space-y-3">{related.map(c=><li key={c.id}><Link href={link(page,c.id)+"#inspect"} className="break-words underline">{c.candidate_type}: {nameOf(c)}</Link></li>)}</ul>:<p className="mt-3 text-sm">No matching references in the loaded inventory.</p>}</>:<p className="mt-4 text-sm">Select a candidate to inspect its original evidence and cross-references.</p>}</section>
      <section className="border p-5"><h2 className="font-serif text-2xl">Identity resolution queue</h2><p className="mt-2 text-sm">Existing canonical identity comparisons only (first 50). No merge action is enabled.</p>{identityResult.data?.length?<ul className="mt-4 space-y-3">{identityResult.data.map(r=><li key={r.id} className="break-all border p-3 text-sm">{r.left_entity_id} ↔ {r.right_entity_id} · {r.status} · score {r.score??"unknown"}<details><summary>Reasons</summary><pre className="whitespace-pre-wrap">{JSON.stringify(r.reasons,null,2)}</pre></details></li>)}</ul>:<p className="mt-4 text-sm">No identity queue rows returned.</p>}</section>
      <section className="border p-5"><h2 className="font-serif text-2xl">Unfinished research jobs</h2><p className="mt-2 text-sm">Latest 50 non-completed jobs. A running flag alone is not evidence of a live worker.</p><ul className="mt-4 space-y-3">{jobsResult.data?.map(j=><li key={j.id} className="break-words border-b pb-3 text-sm">{j.job_type} · {j.status} · {j.attempts} attempts <span className="block text-xs">{j.updated_at} · {j.id}</span></li>)}</ul></section>
      <section className="border border-[#9a8050] bg-[#20372b] p-6 text-[#f1e9d7]"><h2 className="font-serif text-3xl">Publication gate — locked</h2><p className="mt-3 leading-7">V1 cannot approve, reject, merge, edit, or publish records. Future publication requires identity review, source/rights verification, explicit conflict disposition, a fixed candidate manifest and founder approval.</p><p className="mt-4 text-sm font-semibold">No database write action or approval endpoint exists in this version.</p></section>
    </div></main>;
}
