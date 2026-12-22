"use client";
import {useState} from "react";
import {z} from "zod";
import {createSupabaseBrowserClient} from "@/lib/supabase/client";
import type {Json} from "@/types/database";

const bucket="cannagraph-restorations-v1";
const max=6291456;
const hashPattern=/^[a-f0-9]{64}$/;
const manifestSchema=z.object({
 schema:z.literal("cannagraph-restoration-v1"),
 cultivar:z.string().trim().min(1).max(200),
 creator:z.string().trim().min(1).max(200),
 source:z.string().trim().min(1).max(1000),
 rights:z.object({category:z.enum(["own","public-domain","cc0","cc-by","cc-by-sa","permission"]),evidence:z.string().trim().min(10).max(2000),editor_attestation:z.literal(true),share_alike:z.boolean()}),
 original:z.object({filename:z.string().min(1),sha256:z.string().regex(hashPattern),width:z.number().int().positive(),height:z.number().int().positive()}),
 derivative:z.object({filename:z.literal("cannagraph-restored.png"),sha256:z.string().regex(hashPattern),width:z.number().int().positive(),height:z.number().int().positive(),format:z.literal("PNG")}),
 settings:z.object({exposure:z.number().min(-0.25).max(0.25),contrast:z.number().min(0.9).max(1.1),red:z.number().min(0.95).max(1.05),blue:z.number().min(0.95).max(1.05)})
});
async function digest(blob:Blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");}
const input="mt-1 block w-full rounded border border-[#a99d81] bg-[#faf5e9] p-3 text-sm";
type Reference={id:string;title:string;url:string;hint:string};
export default function ArchiveImport({references}:{references:Reference[]}){
 const [reference,setReference]=useState("");
 const [original,setOriginal]=useState<File|null>(null),[derivative,setDerivative]=useState<File|null>(null),[manifest,setManifest]=useState<File|null>(null);
 const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const change=()=>setConfirmed(false);
 async function archive(){
  if(!reference||!original||!derivative||!manifest||!confirmed||busy)return;
  setBusy(true);setStatus("");
  try{
   if(original.size<1||original.size>max||derivative.size<1||derivative.size>max||manifest.size>12000)throw new Error("Pilot limit: 6 MiB per image, 12 KB manifest. Keep larger files locally.");
   if(!["image/jpeg","image/png","image/webp"].includes(original.type)||derivative.type!=="image/png")throw new Error("Original must be JPEG, PNG or WebP; derivative must be the studio PNG.");
   const raw:unknown=JSON.parse(await manifest.text());
   const m=manifestSchema.parse(raw);
   if(m.original.width!==m.derivative.width||m.original.height!==m.derivative.height||m.original.width*m.original.height>12_000_000||m.rights.share_alike!==(m.rights.category==="cc-by-sa"))throw new Error("Manifest dimensions or share-alike declaration are inconsistent.");
   const [oh,dh]=await Promise.all([digest(original),digest(derivative)]);
   if(oh!==m.original.sha256||dh!==m.derivative.sha256)throw new Error("Files do not match the original and derivative fingerprints in the manifest.");
   const db=createSupabaseBrowserClient();
   const auth=await db.auth.getUser();
   if(auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)throw new Error("Editor login required.");
   const records=await db.from("restoration_archive").select("id,slot,reference_id,editor_id,original_sha256,derivative_sha256,original_mime,original_bytes,derivative_bytes").order("slot");
   if(records.error)throw new Error("Archive unavailable. No upload attempted.");
   const rows=records.data??[];
   const existing=rows.find(r=>r.reference_id===reference&&r.original_sha256===oh&&r.derivative_sha256===dh);
   let id=existing?.id;
   if(existing&&(existing.editor_id!==auth.data.user.id||existing.original_mime!==original.type||existing.original_bytes!==original.size||existing.derivative_bytes!==derivative.size))throw new Error("Existing reservation differs or belongs to another editor. Ask the archive administrator.");
   if(!id){
    const slot=Array.from({length:10},(_,i)=>i+1).find(n=>!rows.some(r=>r.slot===n));
    if(!slot)throw new Error("All ten pilot slots are reserved. No more uploads permitted.");
    const reserved=await db.from("restoration_archive").insert({slot,reference_id:reference,original_sha256:oh,derivative_sha256:dh,original_mime:original.type,original_bytes:original.size,derivative_bytes:derivative.size,manifest:raw as Json}).select("id").single();
    if(reserved.error||!reserved.data)throw new Error("Reservation failed. Refresh and retry; no object uploaded.");
    id=reserved.data.id;
   }
   const storage=db.storage.from(bucket);
   for(const item of [{name:"original",file:original,sha:oh},{name:"restored",file:derivative,sha:dh}]){
    const path=id+"/"+item.name;
    const previous=await storage.download(path);
    if(previous.data){if(await digest(previous.data)!==item.sha)throw new Error("Existing object fingerprint mismatch. It cannot be overwritten; contact archive administrator.");continue;}
    const uploaded=await storage.upload(path,item.file,{contentType:item.file.type,upsert:false,cacheControl:"0"});
    if(uploaded.error)throw new Error("Upload interrupted or rejected. Re-import the same files to resume the reserved pair.");
    const reread=await storage.download(path);
    if(reread.error||!reread.data||await digest(reread.data)!==item.sha)throw new Error("Upload receipt not verified. Re-import the same files to retry.");
   }
   setStatus("Both files stored and re-read with matching fingerprints. Refresh history to see the immutable reservation. This is not publication approval.");
   setConfirmed(false);
  }catch(e){setStatus(e instanceof Error?e.message:"Archive import failed.");}finally{setBusy(false);}
 }
 return <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-3xl">Archive a restored pair</h2><p className="mt-3 text-sm leading-6">Select an existing media reference and the original, restored PNG, and JSON manifest exported by the studio. Explicitly confirm the rights and identity boundary before uploading. Each file is limited to 6 MiB. Reservations are immutable and count toward ten pilot slots, including incomplete pairs.</p>
 <fieldset disabled={busy} className="mt-4 space-y-4">
 <label className="block text-sm">Media reference<select value={reference} onChange={e=>{setReference(e.target.value);change();}} className={input}><option value="">Choose cultivar and source</option>{references.map(r=><option key={r.id} value={r.id}>{r.title} · {r.hint} · {r.url}</option>)}</select></label>
 <label className="block text-sm">Original file<input type="file" className={input} accept="image/jpeg,image/png,image/webp" onChange={e=>{setOriginal(e.target.files?.[0]??null);change();}}/></label>
 <label className="block text-sm">Restored PNG<input type="file" className={input} accept="image/png" onChange={e=>{setDerivative(e.target.files?.[0]??null);change();}}/></label>
 <label className="block text-sm">Restoration manifest<input type="file" className={input} accept=".json,application/json" onChange={e=>{setManifest(e.target.files?.[0]??null);change();}}/></label>
 <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm that this pair belongs to the selected source record, the documented license permits the intended adaptation and reuse, and I approve private storage only. I understand this does not authenticate the cultivar or authorize publication.</label>
 <button type="button" className="rounded bg-[#20372b] px-4 py-3 text-sm text-white disabled:opacity-40" disabled={!reference||!original||!derivative||!manifest||!confirmed||busy} onClick={()=>void archive()}>{busy?"Saving and checking…":"Save private archive pair"}</button>
 </fieldset>{status&&<p role="status" className="mt-4 break-words border-t pt-3 text-sm">{status}</p>}</section>;
}
