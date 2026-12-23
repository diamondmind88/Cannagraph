import {createHash} from "node:crypto";
import {createSupabaseServerClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'"};
const fail=(status:number)=>new Response("Private archive file unavailable or integrity check failed.",{status,headers:{...headers,"Content-Type":"text/plain"}});
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const kind=new URL(req.url).searchParams.get("kind");
 if(!uuid.test(id)||(kind!=="original"&&kind!=="restored"))return fail(404);
 try{
 const db=await createSupabaseServerClient();const auth=await db.auth.getUser();
 if(auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)return fail(403);
 const row=await db.from("restoration_archive").select("*").eq("id",id).maybeSingle();
 if(row.error||!row.data)return fail(404);
 const r=row.data,original=kind==="original",expectedSize=original?r.original_bytes:r.derivative_bytes,expectedHash=original?r.original_sha256:r.derivative_sha256,mime=original?r.original_mime:"image/png";
 const object=await db.storage.from("cannagraph-restorations-v1").download(id+"/"+kind);
 if(object.error||!object.data)return fail(404);
 if(object.data.size!==expectedSize||object.data.size>6291456)return fail(409);
 const b=Buffer.from(await object.data.arrayBuffer());if(createHash("sha256").update(b).digest("hex")!==expectedHash)return fail(409);
 const valid=mime==="image/jpeg"?b[0]===255&&b[1]===216&&b[2]===255:mime==="image/png"?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==="image/webp"&&b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP";
 if(!valid)return fail(409);
 const ext=mime==="image/jpeg"?"jpg":mime==="image/png"?"png":"webp";
 return new Response(new Uint8Array(b),{headers:{...headers,"Content-Type":mime,"Content-Length":String(b.length),"Content-Disposition":"attachment; filename=cannagraph-"+id+"-"+kind+"."+ext}});
 }catch{return fail(404);}
}
