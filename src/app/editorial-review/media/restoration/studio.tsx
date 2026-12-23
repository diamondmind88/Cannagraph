"use client";

import {useEffect,useRef,useState} from "react";

type Asset={id:string;title:string;photographer:string;rightsBasis:string;rightsEvidence:string;sourceUrl:string;assetUrl:string;sha256:string};
const digest=async (bytes:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");
const save=(blob:Blob,name:string)=>{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
export default function RestorationStudio({assets}:{assets:Asset[]}){
 const [selected,setSelected]=useState("");
 const [brightness,setBrightness]=useState(100);
 const [contrast,setContrast]=useState(100);
 const [limit,setLimit]=useState(1800);
 const [allowed,setAllowed]=useState(false);
 const [status,setStatus]=useState("");
 const [busy,setBusy]=useState(false);
 const [original,setOriginal]=useState<Blob|null>(null);
 const [originalUrl,setOriginalUrl]=useState("");
 const [output,setOutput]=useState<{blob:Blob;receipt:string;url:string}|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null);
 const asset=assets.find(a=>a.id===selected);
 useEffect(()=>()=>{if(originalUrl)URL.revokeObjectURL(originalUrl);},[originalUrl]);
 useEffect(()=>()=>{if(output)URL.revokeObjectURL(output.url);},[output]);
 function reset(){setOriginal(null);setOriginalUrl("");setOutput(null);setAllowed(false);setStatus("");}
 async function load(){
  if(!asset||!allowed||busy)return;
  setBusy(true);setStatus("Checking original file…");setOriginal(null);setOriginalUrl("");setOutput(null);
  try{
   const res=await fetch("/editorial-review/volume/image/"+asset.id,{cache:"no-store",credentials:"same-origin"});
   if(!res.ok)throw Error("Original not available or current verification failed.");
   const bytes=await res.arrayBuffer();
   if(await digest(bytes)!==asset.sha256)throw Error("Original fingerprint mismatch.");
   const type=res.headers.get("content-type")??"";
   if(!["image/jpeg","image/png","image/webp"].includes(type))throw Error("Unexpected image type.");
   const blob=new Blob([bytes],{type});setOriginal(blob);setOriginalUrl(URL.createObjectURL(blob));setStatus("Original SHA-256 matched. Adjust settings and create a private restoration proof.");
  }catch(e){setStatus(e instanceof Error?e.message:"Original could not be checked.");}finally{setBusy(false);}
 }
 async function restore(){
  if(!asset||!original||!allowed||busy)return;
  setBusy(true);setOutput(null);setStatus("Rendering non-generative restoration…");
  let bitmap:ImageBitmap|undefined;
  try{
   if(await digest(await original.arrayBuffer())!==asset.sha256)throw Error("Original fingerprint mismatch.");
   bitmap=await createImageBitmap(original);
   const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
   const w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
   const c=canvas.current;if(!c)throw Error("Canvas unavailable.");
   c.width=w;c.height=h;const ctx=c.getContext("2d");if(!ctx)throw Error("Canvas unavailable.");
   if(!("filter" in ctx))throw Error("This browser cannot apply the selected non-generative filters.");
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
   ctx.filter="brightness("+brightness+"%) contrast("+contrast+"%)";
   ctx.drawImage(bitmap,0,0,w,h);ctx.filter="none";
   const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("Image encoding failed.")),"image/png"));
   const outHash=await digest(await blob.arrayBuffer());
   const receipt=JSON.stringify({schema:"cannagraph-restoration-proof-v1",status:"private_draft_not_publication_authorized",original:{review_id:asset.id,source_url:asset.sourceUrl,asset_url:asset.assetUrl,sha256:asset.sha256,photographer:asset.photographer,rights_basis:asset.rightsBasis,rights_evidence:asset.rightsEvidence,width:bitmap.width,height:bitmap.height},editorial:{credit:"Digital restoration and editorial presentation: Cannagraph",adaptation_rights_attested_by_current_editor:true,license:"Original license and adaptation conditions retained; no ownership transfer.",adjustments:{brightness_percent:brightness,contrast_percent:contrast,maximum_long_edge:limit,resampling:"browser high-quality downsample only",crop:"none",generative:false},created_at:new Date().toISOString()},derivative:{mime:"image/png",sha256:outHash,width:w,height:h,bytes:blob.size}},null,2);
   setOutput({blob,receipt,url:URL.createObjectURL(blob)});setStatus("Restoration proof created. Original remains unchanged. Download the image and its provenance receipt together.");
  }catch(e){setStatus(e instanceof Error?e.message:"Restoration failed.");}finally{bitmap?.close();setBusy(false);}
 }
 const invalidate=()=>{setOutput(null);setStatus("");};
 return <div className="space-y-5">
 <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">Choose a cleared source</h2>
 {assets.length===0?<p className="mt-3 text-sm leading-6">No current media verification is eligible for this studio. Finish source, identity, and adaptation-rights review first. No unverified photograph is substituted.</p>:<label className="mt-3 block text-sm">Verified original<select disabled={busy} value={selected} onChange={e=>{setSelected(e.target.value);reset();}} className="mt-2 block w-full border bg-[#f1e9d7] p-3"><option value="">Choose a photo</option>{assets.map(a=><option value={a.id} key={a.id}>{a.title} — {a.photographer}</option>)}</select></label>}
 {asset&&<><p className="mt-3 text-sm">{asset.photographer} · {asset.rightsBasis.replaceAll("_"," ")}</p><p className="mt-2 break-words text-sm">{asset.rightsEvidence}</p><p className="mt-2 break-all font-mono text-xs">{asset.sha256}</p><label className="mt-4 flex gap-3 text-sm leading-6"><input disabled={busy} type="checkbox" checked={allowed} onChange={e=>{setAllowed(e.target.checked);setOriginal(null);setOriginalUrl("");setOutput(null);setStatus("");}}/>I checked that this specific asset permits commercial adaptations, and will retain attribution, license, modification notice, and any share-alike obligations. No NoDerivatives or NonCommercial-only material is permitted.</label><button disabled={!allowed||busy} onClick={load} className="mt-4 border bg-[#20372b] px-4 py-3 text-[#f1e9d7] disabled:opacity-50">Load fingerprint-checked original</button></>}
 </section>
 <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">Conservative restoration</h2><p className="mt-2 text-sm">No generated pixels, invented trichomes, object removal, recoloring, AI sharpening or upscaling. The draft preserves the whole frame.</p>
 <label className="mt-4 block text-sm">Brightness: {brightness}%<input disabled={busy} className="mt-2 block w-full accent-[#20372b]" type="range" min="90" max="110" step="1" value={brightness} onChange={e=>{setBrightness(Number(e.target.value));invalidate();}}/></label>
 <label className="mt-4 block text-sm">Contrast: {contrast}%<input disabled={busy} className="mt-2 block w-full accent-[#20372b]" type="range" min="90" max="110" step="1" value={contrast} onChange={e=>{setContrast(Number(e.target.value));invalidate();}}/></label>
 <label className="mt-4 block text-sm">Maximum long edge<select disabled={busy} className="mt-2 block w-full border p-2" value={limit} onChange={e=>{setLimit(Number(e.target.value));invalidate();}}>{[1200,1800,2400].map(n=><option key={n} value={n}>{n} px (no upscale)</option>)}</select></label>
 <button disabled={!original||!allowed||busy} onClick={restore} className="mt-5 border bg-[#20372b] px-4 py-3 text-[#f1e9d7] disabled:opacity-50">Create restoration proof</button>
 <canvas ref={canvas} className="hidden" aria-hidden="true"/>
 </section>
 {status&&<p role="status" className="border p-4 text-sm">{status}</p>}
 {originalUrl&&<div className="grid gap-4 sm:grid-cols-2"><figure className="border bg-[#101512] text-[#f1e9d7]">
 {/* eslint-disable-next-line @next/next/no-img-element -- ephemeral verified local object URL */}
 <img src={originalUrl} alt="Original verified photograph" className="w-full object-contain"/>
 <figcaption className="p-3 text-sm">Original · {asset?.photographer}</figcaption></figure>{output&&<figure className="border bg-[#101512] text-[#f1e9d7]">
 {/* eslint-disable-next-line @next/next/no-img-element -- ephemeral restoration proof */}
 <img src={output.url} alt="Conservatively restored photograph" className="w-full object-contain"/>
 <figcaption className="p-3 text-sm">Restoration draft · brightness {brightness}% · contrast {contrast}%</figcaption></figure>}</div>}
 {output&&asset&&<section className="border p-5"><h2 className="font-serif text-2xl">Private proof and provenance</h2><p className="mt-2 text-sm">Use the image and receipt together. Nothing is uploaded or saved to the database; this local proof does not qualify as a public release.</p><div className="mt-4 flex flex-wrap gap-3"><button className="border px-4 py-3" onClick={()=>save(output.blob,"cannagraph-"+asset.id+"-draft.png")}>Save restoration PNG</button><button className="border px-4 py-3" onClick={()=>save(new Blob([output.receipt],{type:"application/json"}),"cannagraph-"+asset.id+"-provenance.json")}>Save provenance receipt</button></div><details className="mt-4"><summary>Inspect receipt</summary><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{output.receipt}</pre></details></section>}
 </div>;
}
