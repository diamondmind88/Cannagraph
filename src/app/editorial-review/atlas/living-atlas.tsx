"use client";
import {useState} from "react";
import Link from "next/link";
import styles from "./plant.module.css";

export type Term={label:string;role:string;entry?:number};
export type Account={id:string;label:string;state:"attributed"|"disputed"|"research_lead";terms:Term[];note:string};
export type Entry={n:number;title:string;chapter:string;summary:string;accounts:Account[]};
const stateLabel={attributed:"Attributed account",disputed:"Disputed account",research_lead:"Research lead"};
const palette={attributed:"#bfa872",disputed:"#b6a0c7",research_lead:"#9cb9a6"};
function Leaf({x,y,angle=0,size=1,delay=0}:{x:number;y:number;angle?:number;size?:number;delay?:number}){
 const leaflet="M0 0 Q-6 -9 -7 -15 L-5 -14 L-8 -23 L-5 -22 L-7 -32 L-4 -30 L-5 -40 L-2 -38 L0 -52 L3 -39 L5 -40 L4 -30 L7 -32 L5 -22 L8 -23 L5 -14 L7 -15 Q6 -7 0 0Z";
 return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}><g className={styles.leaf} style={{animationDelay:delay+"ms"}}>
 {[-68,-43,-20,0,20,43,68].map((a,i)=><g key={a} transform={`rotate(${a}) scale(${i===3?1:i===0||i===6?.63:.88})`}><path d={leaflet} fill={i%2?"#486749":"#38583e"} stroke="#78916a" strokeWidth=".55"/><path d="M0 0 L0 -48" fill="none" stroke="#95a37a" strokeOpacity=".55" strokeWidth=".5"/></g>)}</g></g>;
}
function Bud({x,y,focus=false,delay=0,color="#bfa872"}:{x:number;y:number;focus?:boolean;delay?:number;color?:string}){
 const scales=[[-9,7,9], [9,6,10],[-12,-5,8],[10,-7,8],[0,-14,10],[0,6,12],[0,-2,11]];
 return <g transform={`translate(${x} ${y})`}><g className={styles.bud} style={{animationDelay:delay+"ms"}}><circle r={focus?33:24} fill={color} opacity=".10" className={styles.pulse}/><circle r={focus?29:21} fill="none" stroke={color} strokeOpacity=".56" strokeWidth=".7"/>
 <g transform={focus?"scale(1.15)":undefined}>{scales.map(([cx,cy,r],i)=><circle key={i} cx={cx} cy={cy} r={r} fill={i%2?"#53684b":"#3b5944"} stroke="#8e9e73" strokeWidth=".7"/>)}{[[-5,-15],[6,-8],[-9,0],[7,8],[1,13],[3,-3]].map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="1.5" fill="#d6c293" opacity=".72"/>)}<path d="M-6 9 Q-15 -4 -8 -12 M4 10 Q14 -3 7 -13" fill="none" stroke="#d1a66d" strokeWidth=".8"/></g></g></g>;
}
/** Decorative geometry; its circles do not encode or verify relationships. */
function Resonance({revision}:{revision:number}){
 const petals=Array.from({length:6},(_,i)=>{const a=i*Math.PI/3-Math.PI/2;return {x:180+64*Math.cos(a),y:238+64*Math.sin(a)}});
 return <g className={styles.geometry} aria-hidden="true" fill="none">
 <g className={styles.geometryOrbit}>
  <g className={styles.geometryRest} stroke="#c9ac70" strokeWidth=".65">
   <circle cx="180" cy="238" r="148"/><circle cx="180" cy="238" r="155" strokeDasharray="1 8"/><circle cx="180" cy="238" r="64"/>
   {petals.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="64"/>)}
   {Array.from({length:6},(_,i)=>{const a=i*Math.PI/3-Math.PI/2;return <circle key={i} cx={180+148*Math.cos(a)} cy={238+148*Math.sin(a)} r="2" fill="#c9ac70"/>})}
  </g>
 </g>
 {revision>0&&<g key={revision}>
  <circle cx="180" cy="238" r="166" fill="url(#atlas-halo)" className={styles.resonanceHalo}/>
  <g className={styles.resonance} stroke="#e3c88e" strokeWidth="1">
   <circle cx="180" cy="238" r="148" pathLength="1" className={styles.resonanceLine}/><circle cx="180" cy="238" r="64" pathLength="1" className={styles.resonanceLine}/>
   {petals.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="64" pathLength="1" className={styles.resonanceLine} style={{animationDelay:i*55+"ms"}}/>)}
   {Array.from({length:6},(_,i)=>{const a=i*Math.PI/3-Math.PI/2;return <circle key={i} cx={180+148*Math.cos(a)} cy={238+148*Math.sin(a)} r="3" fill="#e3c88e"/>})}
  </g>
 </g>}
 </g>;
}
export default function LivingAtlas({entries}:{entries:Entry[]}){
 const initial=entries.find(e=>e.n===11)??entries[0];
 const [selected,setSelected]=useState(initial?.n??0),[accountId,setAccountId]=useState(initial?.accounts[0]?.id??""),[motion,setMotion]=useState(true),[detail,setDetail]=useState<number|null>(null),[revision,setRevision]=useState(0);
 const active=entries.find(e=>e.n===selected)??initial;
 if(!active)return <p>No manuscripts available.</p>;
 const account=active.accounts.find(a=>a.id===accountId)??active.accounts[0];
 const terms=account?.terms??[];
 const points=[{x:77,y:166,base:280},{x:283,y:166,base:280},{x:60,y:300,base:380},{x:300,y:300,base:380}];
 const color=account?palette[account.state]:"#bfa872";
 function choose(n:number){const next=entries.find(e=>e.n===n);if(!next||n===selected)return;setSelected(n);setAccountId(next.accounts[0]?.id??"");setDetail(null);setRevision(r=>r+1);}
 function pick(i:number){const term=terms[i];if(!term)return;if(term.entry&&entries.some(e=>e.n===term.entry))choose(term.entry);else setDetail(i);}
 const branchStyle=account?.state==="attributed"?undefined:account?.state==="disputed"?"4 5":"2 6";
 return <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
 <div className="flex flex-wrap items-end gap-3"><label className="min-w-[180px] flex-1 text-xs uppercase tracking-widest text-[#d6c9ac]">Explore a cultivar<select className="mt-2 block w-full rounded border border-[#8f805d] bg-[#192820] p-3 text-base normal-case tracking-normal text-[#f1e9d7]" value={selected} onChange={e=>choose(Number(e.target.value))}>{entries.map(e=><option key={e.n} value={e.n}>{e.title}</option>)}</select></label><button type="button" aria-pressed={!motion} className="rounded border border-[#8f805d] px-4 py-3 text-sm" onClick={()=>setMotion(m=>!m)}>{motion?"Pause motion":"Resume motion"}</button></div>
 <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
 <section className={styles.stage+" "+(!motion?styles.paused:"")} aria-label="Symbolic living cannabis plant and lineage navigation">
 <svg viewBox="0 0 360 510" className="mx-auto block max-h-[68vh] w-full" role="group" aria-label={"Living botanical illustration of "+active.title+"; numbered branches correspond to the relationship controls below"}>
 <defs><radialGradient id="atlas-halo"><stop stopColor="#a28b62" stopOpacity=".26"/><stop offset="1" stopColor="#263b2c" stopOpacity="0"/></radialGradient><linearGradient id="atlas-stem" x1="0" y1="1" x2="0" y2="0"><stop stopColor="#6c7751"/><stop offset="1" stopColor="#b2ba79"/></linearGradient></defs>
 <ellipse cx="180" cy="238" rx="151" ry="230" fill="url(#atlas-halo)" className={styles.ambient}/>
 <g fill="#c0ad79">{Array.from({length:18},(_,i)=><circle key={i} cx={23+(i*79)%314} cy={36+(i*113)%430} r={i%3===0?1.4:.8} className={styles.particle} style={{animationDelay:-(i*.7)+"s"}}/>)}</g>
 <Resonance revision={revision}/>
 <g className={styles.stablePlant}>
 <g stroke="#81906c" strokeOpacity=".65" strokeWidth="1.4" fill="none">{[-54,-32,-16,16,32,54].map((dx,i)=><path key={dx} d={`M180 455 Q${180+dx*.4} 468 ${180+dx} ${480+(i%2)*8}`} pathLength="1" className={styles.grow}/>)}</g>
 <path d="M180 459 C176 413 184 370 180 325 S174 237 181 191 S180 115 180 74" pathLength="1" className={styles.grow} fill="none" stroke="url(#atlas-stem)" strokeWidth="5" strokeLinecap="round"/>
 {[[158,394,-55,.9],[199,394,55,.9],[155,321,-65,.83],[204,321,65,.83],[159,250,-45,.68],[202,250,45,.68],[172,137,-30,.54],[192,137,30,.54]].map(([x,y,a,s],i)=><g key={i}><path d={`M180 ${(y??0)+13} Q180 ${y} ${x} ${y}`} stroke="#748d64" strokeWidth="2" fill="none" pathLength="1" className={styles.grow}/><Leaf x={x??180} y={y??250} angle={a} size={s} delay={450+i*65}/></g>)}
 <Bud x={180} y={78} focus delay={700}/>
 <g key={revision} className={revision>0?styles.relationshipEnter:undefined}>
 {terms.map((term,i)=>{const p=points[i];if(!p)return null;const d=`M180 ${p.base} Q${p.x<180?125:235} ${p.base-10} ${p.x} ${p.y}`;return <g key={term.label+"-"+i} role="button" tabIndex={0} aria-label={term.label+" — "+term.role} onClick={()=>pick(i)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(i);}}} className="cursor-pointer outline-offset-4"><path d={d} pathLength="1" stroke={color} strokeWidth="2.8" strokeLinecap="round" fill="none" opacity=".40" className={styles.grow}/><path d={d} stroke={color} strokeWidth="1.5" strokeDasharray={branchStyle} fill="none" className={styles.enter} style={{animationDelay:"850ms"}}/><Leaf x={p.x} y={p.y+29} angle={p.x<180?-49:49} size={.48} delay={850}/><circle cx={p.x} cy={p.y} r="26" fill="transparent"/><Bud x={p.x} y={p.y} color={color} delay={850+i*130}/><text x={p.x} y={p.y+5} fontSize="12" fontWeight="bold" textAnchor="middle" fill="#fff7dd">{i+1}</text></g>})}
 </g>
 </g>
 <text x="180" y="27" fill="#d5c39c" textAnchor="middle" fontSize="10" letterSpacing="2">LIVING GENETIC ATLAS</text><text x="180" y="502" fill="#8e9d82" textAnchor="middle" fontSize="9">SYMBOLIC BOTANICAL MODEL · NOT SPECIMEN PHOTOGRAPHY</text>
 </svg>
 <div className="px-4 pb-5 text-center"><p className="text-xs uppercase tracking-[.22em] text-[#c9ac70]">Active cultivar</p><h2 className="mt-2 font-serif text-3xl text-[#f1e9d7]" aria-live="polite"><span key={revision} className={revision>0?styles.resonanceCopy:undefined}>{active.title}</span></h2><p className="mt-2 text-xs text-[#c4cbb9]">{account?stateLabel[account.state]:"No lineage account staged"}</p></div>
 </section>
 <section key={revision} className={styles.enter+" "+(!motion?styles.paused:"")+" rounded border border-[#796e54] bg-[#19251e] p-5"}>
 <p className="text-xs uppercase tracking-widest text-[#c9ac70]">{active.chapter}</p><h3 className="mt-2 font-serif text-3xl">Explore the branches</h3>
 {active.accounts.length>1&&<fieldset className="mt-4 space-y-2"><legend className="text-sm">Choose a separate historical account</legend>{active.accounts.map(a=><label key={a.id} className="flex gap-3 rounded border border-[#776c53] p-3 text-sm"><input type="radio" name="account" checked={account?.id===a.id} onChange={()=>{setAccountId(a.id);setDetail(null);setRevision(r=>r+1);}}/>{a.label}</label>)}</fieldset>}
 {account?<><p className="mt-4 text-sm font-semibold" style={{color}}>{account.label} · {stateLabel[account.state]}</p><div className="mt-4 grid gap-2">{terms.map((t,i)=><button type="button" key={i} className="flex items-center gap-3 rounded border border-[#786e56] p-3 text-left hover:bg-[#2a3b30]" onClick={()=>pick(i)}><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border" style={{borderColor:color,color}}>{i+1}</span><span><span className="block font-serif text-lg">{t.label}</span><span className="block text-xs text-[#c0c5b7]">{t.role}{t.entry?" · Explore cultivar":" · Inspect evidence"}</span></span></button>)}</div>{detail!==null&&terms[detail]&&<p className="mt-3 border-l-2 border-[#c9ac70] pl-3 text-sm" role="status">{terms[detail].label}: this is a source-reported term, not a resolved cultivar identity. {account.note}</p>}<p className="mt-4 text-sm leading-6 text-[#d7d3c4]">{account.note}</p></>:<p className="mt-4 rounded border border-dashed border-[#8e8265] p-4 text-sm">The plant is present, but no explicit genetic branches have been extracted from this manuscript. Missing evidence stays missing.</p>}
 <div className="mt-5 border-t border-[#796e54] pt-5"><h3 className="font-serif text-2xl">Historical context</h3><p className="mt-3 text-sm leading-7 text-[#e4dfd1]">{active.summary}</p><Link className="mt-4 inline-block underline underline-offset-4" href={"/editorial-review/volume?entry="+active.n}>Read full manuscript and source citations</Link></div>
 </section></div>
 <p className="mt-4 text-xs leading-5 text-[#c2c7b6]">The illustration is conceptual and the same botanical language is used for every cultivar; it does not simulate verified growth traits. Solid gold indicates an attributed account, dotted violet a disputed account, dotted sage a research lead. No edge is a canonical lineage assertion. The Golden Resonance pattern is decorative navigation motion, not evidence. The core plant remains rooted while incoming relationships fade in. Motion can be paused and system reduced-motion preferences are respected.</p>
 </div>;
}
