"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import styles from "./experience.module.css";

const destinations=[
 {href:"/editorial-review/experience",label:"Entrance"},
 {href:"/editorial-review/volume",label:"Encyclopedia"},
 {href:"/editorial-review/heritage",label:"Heritage"},
 {href:"/editorial-review/atlas",label:"Genetic Atlas"},
 {href:"/editorial-review/media",label:"Media"},
 {href:"/editorial-review",label:"Editorial office"},
];
type Sound={context:AudioContext;master:GainNode;pad:GainNode;oscillators:OscillatorNode[]};
function createSound():Sound{
 const context=new AudioContext(),master=context.createGain(),pad=context.createGain();
 master.gain.value=0;pad.gain.value=.20;pad.connect(master);master.connect(context.destination);
 const oscillators=[110,164.81,220,261.63].map((frequency,i)=>{
  const osc=context.createOscillator(),voice=context.createGain();
  osc.type=i===1?"triangle":"sine";osc.frequency.value=frequency;voice.gain.value=[.23,.09,.13,.07][i]??.05;
  osc.connect(voice);voice.connect(pad);osc.start();return osc;
 });
 const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=.09;depth.gain.value=.04;lfo.connect(depth);depth.connect(pad.gain);lfo.start();oscillators.push(lfo);
 return {context,master,pad,oscillators};
}
function chime(sound:Sound){
 const {context,master}=sound;if(context.state!=="running")return;
 [440,659.25,880].forEach((frequency,i)=>{
  const now=context.currentTime+i*.12,osc=context.createOscillator(),gain=context.createGain();
  osc.type="sine";osc.frequency.value=frequency;gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(.035/(i+1),now+.08);gain.gain.exponentialRampToValueAtTime(.0001,now+1.15);
  osc.connect(gain);gain.connect(master);osc.start(now);osc.stop(now+1.2);osc.onended=()=>{osc.disconnect();gain.disconnect();};
 });
}
export function MuseumGeometry(){
 return <svg viewBox="0 0 400 400" fill="none" aria-hidden="true" className={styles.geometry}>
 <g stroke="currentColor" strokeWidth=".7"><circle cx="200" cy="200" r="185"/><circle cx="200" cy="200" r="174" strokeDasharray="1 7"/>
 <circle cx="200" cy="200" r="95"/>
 {Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return <circle key={i} cx={200+95*Math.cos(a)} cy={200+95*Math.sin(a)} r="95"/>})}
 {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <circle key={i} cx={200+147*Math.cos(a)} cy={200+147*Math.sin(a)} r="2" fill="currentColor"/>})}
 <path d="M200 15 360 292 40 292Z M200 385 40 108 360 108Z" opacity=".55"/></g></svg>;
}
export default function ExperienceShell({children}:{children:ReactNode}){
 const path=usePathname(),[enabled,setEnabled]=useState(false),[volume,setVolume]=useState(24),[motion,setMotion]=useState(true),[message,setMessage]=useState("");
 const audio=useRef<Sound|null>(null),previous=useRef(path),starting=useRef(false),mounted=useRef(true),level=useRef(24);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const s=audio.current;audio.current=null;if(s&&s.context.state!=="closed")void s.context.close().catch(()=>{});};},[]);
 useEffect(()=>{if(path!==previous.current){previous.current=path;if(enabled&&audio.current)chime(audio.current);}},[path,enabled]);
 useEffect(()=>{
  function visibility(){const s=audio.current;if(!s||!enabled)return;if(document.hidden)void s.context.suspend().catch(()=>{});else void s.context.resume().catch(()=>{});}
  document.addEventListener("visibilitychange",visibility);
  return()=>document.removeEventListener("visibilitychange",visibility);
 },[enabled]);
 async function toggle(){
  if(starting.current)return;
  if(enabled){const s=audio.current;if(s){s.master.gain.setTargetAtTime(0,s.context.currentTime,.035);void s.context.suspend().catch(()=>{});}setEnabled(false);return;}
  starting.current=true;
  try{
   const s=audio.current??createSound();audio.current=s;await s.context.resume();
   if(!mounted.current||audio.current!==s)return;
   s.master.gain.setTargetAtTime(level.current/100*.28,s.context.currentTime,.35);setEnabled(true);setMessage("");chime(s);
  }catch{setMessage("Sound is unavailable in this browser. The experience remains usable without it.");}
  finally{starting.current=false;}
 }
 function changeVolume(value:number){level.current=value;setVolume(value);const s=audio.current;if(s&&enabled)s.master.gain.setTargetAtTime(value/100*.28,s.context.currentTime,.08);}
 return <div className={styles.shell} data-cannagraph-motion={motion?"on":"off"}>
 <header className={styles.bar}>
 <div className={styles.barInner}><Link className={styles.wordmark} href="/editorial-review/experience">CANNAGRAPH<span>Living cannabis encyclopedia</span></Link>
 <div className={styles.controls}>
 <button type="button" aria-pressed={enabled} onClick={()=>void toggle()}>{enabled?"Sound on":"Sound off"}</button>
 <label className={styles.volume}>Volume <input type="range" min="0" max="100" value={volume} onChange={e=>changeVolume(Number(e.target.value))} aria-label="Ambient sound volume"/></label>
 <button type="button" aria-pressed={!motion} onClick={()=>setMotion(v=>!v)}>{motion?"Motion on":"Motion off"}</button>
 </div></div>
 <nav aria-label="Cannagraph sections" className={styles.nav}>{destinations.map(d=><Link key={d.href} href={d.href} aria-current={path===d.href?"page":undefined}>{d.label}</Link>)}</nav>
 {message&&<p className={styles.notice} role="status">{message}</p>}
 </header>
 <div key={path} className={styles.routeGlow} aria-hidden="true"><MuseumGeometry/></div>
 {children}
 </div>;
}
export function CinematicEntrance({filmUrl}:{filmUrl:string|null}){
 const [play,setPlay]=useState(false),[failed,setFailed]=useState(false);
 return <section className={styles.film} aria-label="Cannagraph cinematic introduction">
 <div className={styles.filmGeometry}><MuseumGeometry/></div>
 {play&&filmUrl&&!failed?<video className={styles.video} src={filmUrl} controls autoPlay muted playsInline preload="none" onError={()=>setFailed(true)} aria-label="Genetic Resonance V2, silent artistic animation"/>:<div className={styles.filmCopy}><p>THE GENETIC RESONANCE</p><h2>Nature, memory &amp; connection.</h2><span>{failed?"The hosted film could not load.":filmUrl?"A six-second visual overture to the Cannagraph experience.":"The cinematic asset is not configured in this environment."}</span>
 {filmUrl&&<button type="button" onClick={()=>{setFailed(false);setPlay(true);}}>{failed?"Retry film":"Play cinematic"}</button>}
 {filmUrl&&<small>Playback loads generated artistic footage from Lovart. No authentic cultivar photograph is represented.</small>}</div>}
 {play&&!failed&&<button className={styles.closeFilm} type="button" onClick={()=>setPlay(false)}>Close film</button>}
 </section>;
}
