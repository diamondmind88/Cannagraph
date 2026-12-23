import { createHash } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = {"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'"};
const fail = (status:number) => new Response(null,{status,headers});
const maxBytes=8*1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!uuid.test(id))return fail(404);
 try{
 const db=await createSupabaseServerClient();
 const auth=await db.auth.getUser();
 if(auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)return fail(403);
 const target=await db.from("media_verifications").select("*").eq("id",id).maybeSingle();
 if(target.error||!target.data)return fail(404);
 const v=target.data;
 const latest=await db.from("media_verifications").select("id").eq("reference_id",v.reference_id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
 if(latest.error||latest.data?.id!==id||v.verdict!=="verified"||!v.authentic_photo||!v.exact_identity||!v.single_cultivar||!v.source_inspected||!["public_domain","commercial_license","written_permission"].includes(v.rights_basis)||!v.photographer.trim()||!v.identity_evidence.trim()||!v.rights_evidence.trim()||!/^[a-f0-9]{64}$/.test(v.asset_sha256))return fail(404);
 const ref=await db.from("media_references").select("subject_id").eq("id",v.reference_id).maybeSingle();
 if(ref.error||!ref.data)return fail(404);
 const entry=await db.from("volume_reader_entries").select("id").eq("edition","legacy-v1").eq("subject_id",ref.data.subject_id).maybeSingle();
 if(entry.error||!entry.data)return fail(404);
 const u=new URL(v.asset_url);
 if(u.protocol!=="https:"||u.hostname!=="upload.wikimedia.org"||u.port||u.username||u.password||!u.pathname.startsWith("/wikipedia/commons/")||u.search||u.hash)return fail(404);
 const response=await fetch(u,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000),headers:{"User-Agent":"Cannagraph editorial reader/1.0 (private source integrity check)"}});
 const type=response.headers.get("content-type")?.split(";")[0]??"";
 const size=Number(response.headers.get("content-length")??0);
 if(!response.ok||!["image/jpeg","image/png","image/webp"].includes(type)||size>maxBytes||!response.body)return fail(404);
 const reader=response.body.getReader();
 const chunks:Uint8Array[]=[];let total=0;
 while(true){const item=await reader.read();if(item.done)break;total+=item.value.length;if(total>maxBytes){await reader.cancel();return fail(413);}chunks.push(item.value);}
 const bytes=Buffer.concat(chunks);
 if(createHash("sha256").update(bytes).digest("hex")!==v.asset_sha256)return fail(409);
 const magic=type==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==="image/png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WEBP";
 if(!magic)return fail(404);
 return new Response(new Uint8Array(bytes),{headers:{...headers,"Content-Type":type,"Content-Length":String(bytes.length)}});
 }catch{return fail(404);}
}
