"use client";

import { useRef, useState } from "react";
import { neutralRestoration, restorePixels, type RestorationSettings } from "@/lib/photo-restoration";

const licenses = [
 {value:"",label:"Select documented rights"},
 {value:"own",label:"I own the copyright"},
 {value:"public-domain",label:"Public domain (documented)"},
 {value:"cc0",label:"CC0"},
 {value:"cc-by",label:"CC BY (specify version)"},
 {value:"cc-by-sa",label:"CC BY-SA (specify version; same license for adaptation)"},
 {value:"permission",label:"Written permission for editing and intended reuse"}
];
const controls: {key:keyof RestorationSettings;label:string;min:number;max:number;step:number}[]=[
 {key:"exposure",label:"Exposure (EV)",min:-0.25,max:0.25,step:0.01},
 {key:"contrast",label:"Contrast",min:0.9,max:1.1,step:0.01},
 {key:"red",label:"Red balance",min:0.95,max:1.05,step:0.01},
 {key:"blue",label:"Blue balance",min:0.95,max:1.05,step:0.01}
];
const field="mt-1 block w-full rounded border border-[#a99d81] bg-[#faf5e9] p-3 text-sm";
const button="rounded border border-[#20372b] px-4 py-3 text-sm font-semibold disabled:opacity-40";
async function hash(blob:Blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");}
function saveLocal(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function toPng(canvas:HTMLCanvasElement):Promise<Blob>{return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG export failed")),"image/png"));}
function correct(canvas:HTMLCanvasElement,source:HTMLCanvasElement,settings:RestorationSettings){
 canvas.width=source.width;canvas.height=source.height;
 const ctx=canvas.getContext("2d");const from=source.getContext("2d");
 if(!ctx||!from)throw new Error("Canvas unavailable");
 const pixels=from.getImageData(0,0,source.width,source.height);
 pixels.data.set(restorePixels(pixels.data,settings));ctx.putImageData(pixels,0,0);
}
export default function RestorationStudio(){
 const original=useRef<File|null>(null);
 const previewOriginal=useRef<HTMLCanvasElement>(null),previewRestored=useRef<HTMLCanvasElement>(null);
 const [license,setLicense]=useState(""),[creator,setCreator]=useState(""),[source,setSource]=useState(""),[rights,setRights]=useState(""),[cultivar,setCultivar]=useState("");
 const [attested,setAttested]=useState(false),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState<{name:string;w:number;h:number;sha:string}|null>(null);
 const [settings,setSettings]=useState<RestorationSettings>(neutralRestoration);
 const [applied,setApplied]=useState<RestorationSettings>(neutralRestoration);
 const [status,setStatus]=useState("");
 const ready=Boolean(license&&creator.trim()&&cultivar.trim()&&source.trim()&&rights.trim().length>=10&&attested);
 const current=Object.keys(settings).every(k=>settings[k as keyof RestorationSettings]===applied[k as keyof RestorationSettings]);
 const change=()=>{setApproved(false);};
 function revoke(){setAttested(false);setApproved(false);setLoaded(null);original.current=null;setStatus("");}
 async function load(file:File|undefined){
  if(!file||!ready||busy)return;
  setBusy(true);setApproved(false);setLoaded(null);original.current=null;
  try{
   if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw new Error("Use a JPEG, PNG or WebP original, up to 15 MB.");
   const image=await createImageBitmap(file);
   try{
    if(image.width*image.height>12_000_000)throw new Error("Maximum 12 megapixels for V1. Keep the full-resolution original separately.");
    const a=previewOriginal.current,b=previewRestored.current;
    if(!a||!b)throw new Error("Preview unavailable");
    const scale=Math.min(1,1200/Math.max(image.width,image.height));
    a.width=Math.max(1,Math.round(image.width*scale));a.height=Math.max(1,Math.round(image.height*scale));
    const ctx=a.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");
    ctx.drawImage(image,0,0,a.width,a.height);correct(b,a,neutralRestoration);
    const sha=await hash(file);original.current=file;setSettings(neutralRestoration);setApplied(neutralRestoration);
    setLoaded({name:file.name,w:image.width,h:image.height,sha});setStatus("Original fingerprint recorded in this session. No upload or approval recorded.");
   }finally{image.close();}
  }catch(e){setStatus(e instanceof Error?e.message:"Unable to read image");}finally{setBusy(false);}
 }
 function apply(next:RestorationSettings=settings){
  if(!loaded||!ready||busy)return;
  try{if(!previewOriginal.current||!previewRestored.current)throw new Error("Preview unavailable");correct(previewRestored.current,previewOriginal.current,next);setApplied(next);setApproved(false);setStatus("Preview refreshed from original pixels.");}catch(e){setStatus(e instanceof Error?e.message:"Preview failed");}
 }
 async function exportVersion(){
  const file=original.current;if(!file||!loaded||!ready||!approved||!current||busy)return;
  setBusy(true);
  try{
   const bitmap=await createImageBitmap(file);const a=document.createElement("canvas"),b=document.createElement("canvas");
   try{
    a.width=bitmap.width;a.height=bitmap.height;const ctx=a.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");ctx.drawImage(bitmap,0,0);
    correct(b,a,applied);const png=await toPng(b);const derivative=await hash(png);
    const manifest={schema:"cannagraph-restoration-v1",status:"unreviewed local derivative; not publication approval",cultivar:cultivar.trim(),creator:creator.trim(),source:source.trim(),rights:{category:license,evidence:rights.trim(),editor_attestation:true,share_alike:license==="cc-by-sa"},original:{filename:file.name,sha256:loaded.sha,width:loaded.w,height:loaded.h},derivative:{filename:"cannagraph-restored.png",sha256:derivative,width:b.width,height:b.height,format:"PNG"},settings:applied,method:"bounded RGB correction; decoded browser pixels; no generative edits; no cropping; re-encoded PNG may omit source metadata",exported_at:new Date().toISOString()};
    saveLocal(png,manifest.derivative.filename);saveLocal(new Blob([JSON.stringify(manifest,null,2)],{type:"application/json"}),"cannagraph-restoration-manifest.json");setStatus("Export requested: PNG and attribution manifest. Keep them together with the original. Browser may ask to allow multiple downloads.");
   }finally{bitmap.close();a.width=0;a.height=0;b.width=0;b.height=0;}
  }catch(e){setStatus(e instanceof Error?e.message:"Export failed");}finally{setBusy(false);setApproved(false);}
 }
 return <div className="space-y-7">
 <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">1 · Document rights and identity</h2><p className="mt-2 text-sm">Only use your own photograph or one with documented permission for modification and intended reuse. This is a local editing attestation, not an independent rights or cultivar verification.</p>
 <fieldset disabled={busy} className="mt-4 space-y-3">
 <label className="block text-sm">Cultivar or specimen label<input className={field} value={cultivar} onChange={e=>{setCultivar(e.target.value);revoke();}} maxLength={200}/></label>
 <label className="block text-sm">Original photographer<input className={field} value={creator} onChange={e=>{setCreator(e.target.value);revoke();}} maxLength={200}/></label>
 <label className="block text-sm">Original source URL or own-file reference<input className={field} value={source} onChange={e=>{setSource(e.target.value);revoke();}} maxLength={1000}/></label>
 <label className="block text-sm">Rights basis<select className={field} value={license} onChange={e=>{setLicense(e.target.value);revoke();}}>{licenses.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
 <label className="block text-sm">License version, URL or permission evidence<textarea className={field} value={rights} onChange={e=>{setRights(e.target.value);revoke();}} maxLength={2000}/></label>
 <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={attested} onChange={e=>{setAttested(e.target.checked);setApproved(false);if(!e.target.checked){setLoaded(null);original.current=null;}}}/>I have checked the original source and hold permission for the intended adaptation and reuse. I will retain attribution and any share-alike conditions.</label>
 </fieldset></section>
 <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">2 · Load original</h2><p className="mt-2 text-sm">Local file only. No image leaves your browser. JPEG, PNG or WebP, up to 15 MB and 12 megapixels.</p><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Select original photograph" className="mt-4 block w-full text-sm" disabled={!ready||busy} onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/>
 {loaded&&<div className="mt-3 text-xs"><p>{loaded.name} · {loaded.w} × {loaded.h}</p><p className="mt-2 break-all">Original SHA-256: {loaded.sha}</p></div>}</section>
 <section className="border border-[#a99d81] p-5"><h2 className="font-serif text-2xl">3 · Compare and restore</h2><div className={loaded?"mt-4 grid gap-4 sm:grid-cols-2":"hidden"}><figure><canvas ref={previewOriginal} className="h-auto w-full bg-[#101512]"/><figcaption className="mt-2 text-sm">Original preview</figcaption></figure><figure><canvas ref={previewRestored} className="h-auto w-full bg-[#101512]"/><figcaption className="mt-2 text-sm">Restored preview</figcaption></figure></div>
 <fieldset disabled={!loaded||!ready||busy} className="mt-5 space-y-4">{controls.map(c=><label key={c.key} className="block text-sm"><span className="flex justify-between">{c.label}<span className="tabular-nums">{settings[c.key].toFixed(2)}</span></span><input type="range" className="mt-2 w-full accent-[#20372b]" min={c.min} max={c.max} step={c.step} value={settings[c.key]} onChange={e=>{setSettings(s=>({...s,[c.key]:Number(e.target.value)}));change();}}/></label>)}<div className="flex flex-wrap gap-3"><button type="button" className={button+" bg-[#20372b] text-white"} onClick={()=>apply()}>Apply corrections</button><button type="button" className={button} onClick={()=>{setSettings(neutralRestoration);apply(neutralRestoration);}}>Reset to original</button></div></fieldset>
 <p className="mt-3 text-xs">Preview scaled for display. Export uses full original resolution within the limits. Colors and detail must remain faithful; no generative reconstruction, geometry edits, watermark removal or fake resin.</p></section>
 <section className="border border-[#a99d81] bg-[#faf5e9] p-5"><h2 className="font-serif text-2xl">4 · Approve local export</h2><p className="mt-2 text-sm">Exports a separate PNG and JSON attribution/adjustment manifest. It does not save to Cannagraph or change any publication status. Original metadata may not survive PNG re-encoding; retain original file.</p><label className="mt-4 flex gap-3 text-sm"><input type="checkbox" disabled={!loaded||!ready||!current||busy} checked={approved} onChange={e=>setApproved(e.target.checked)}/>I compared the original and restored previews, and approve this local derivative without changing botanical identity.</label><button type="button" disabled={!loaded||!ready||!approved||!current||busy} onClick={()=>void exportVersion()} className={button+" mt-4 bg-[#20372b] text-white"}>{busy?"Processing…":"Export restored PNG + manifest"}</button></section>
 {status&&<p role="status" className="border border-[#a99d81] bg-[#faf5e9] p-4 text-sm">{status}</p>}
 </div>;
}
