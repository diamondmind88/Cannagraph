"use client";
import {createContext,useContext,useCallback,useEffect,useRef,useState,type ReactNode} from "react";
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
type Sound={context:AudioContext;master:GainNode;pad:GainNode;air:GainNode;voices:OscillatorNode[];room:ConvolverNode;film:OscillatorNode[];filmGain:GainNode};
const FilmSound=createContext<(playing:boolean)=>void>(()=>{});
function noise(context:AudioContext,seconds:number,channels=1){
 const frames=Math.ceil(context.sampleRate*seconds),buffer=context.createBuffer(channels,frames,context.sampleRate);
 let state=21723;
 for(let channel=0;channel<channels;channel++){
  const data=buffer.getChannelData(channel);
  for(let i=0;i<frames;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;data[i]=state/4294967296*2-1;}
 }
 return buffer;
}
function createSound():Sound{
 const context=new AudioContext(),master=context.createGain(),pad=context.createGain(),air=context.createGain(),room=context.createConvolver(),wet=context.createGain(),filmGain=context.createGain();
 master.gain.value=0;pad.gain.value=.18;air.gain.value=.025;wet.gain.value=.23;filmGain.gain.value=0;
 const impulse=noise(context,2.8,2);
 for(let channel=0;channel<2;channel++){const data=impulse.getChannelData(channel);for(let i=0;i<data.length;i++)data[i]=(data[i]??0)*Math.pow(1-i/data.length,3.4);}
 room.buffer=impulse;room.connect(wet);wet.connect(master);
 pad.connect(master);pad.connect(room);air.connect(master);air.connect(room);filmGain.connect(master);filmGain.connect(room);master.connect(context.destination);
 const voices=[110,164.81,220,261.63,329.63,440].map((frequency,i)=>{
  const osc=context.createOscillator(),voice=context.createGain(),pan=context.createStereoPanner();
  osc.type=i===1?"triangle":"sine";osc.frequency.value=frequency;osc.detune.value=[-3,2,4,-4,1,-2][i]??0;voice.gain.value=[.17,.09,.10,.08,.035,.018][i]??.02;pan.pan.value=[0,-.45,.45,-.3,.3,0][i]??0;
  osc.connect(voice);voice.connect(pan);pan.connect(pad);osc.start();return osc;
 });
 const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=.075;depth.gain.value=.035;lfo.connect(depth);depth.connect(pad.gain);lfo.start();
 const wind=context.createBufferSource(),filter=context.createBiquadFilter();wind.buffer=noise(context,4);wind.loop=true;filter.type="bandpass";filter.frequency.value=420;filter.Q.value=.65;wind.connect(filter);filter.connect(air);wind.start();
 return {context,master,pad,air,voices,room,film:[],filmGain};
}
function soundScene(sound:Sound,path:string){
 const now=sound.context.currentTime;
 const reading=path.includes("/volume"),atlas=path.includes("/atlas"),heritage=path.includes("/heritage");
 const notes=reading?[110,164.81,220,261.63,329.63,440]:atlas?[130.81,196,261.63,329.63,392,523.25]:heritage?[98,146.83,196,246.94,293.66,392]:[110,164.81,220,277.18,329.63,440];
 sound.voices.forEach((v,i)=>v.frequency.setTargetAtTime(notes[i]??220,now,1.4));
 sound.pad.gain.setTargetAtTime(reading?.10:.18,now,1.2);
 sound.air.gain.setTargetAtTime(reading?.012:.025,now,1.2);
}
function tone(sound:Sound,frequency:number,start:number,length:number,peak:number,destination:AudioNode=sound.master){
 const {context}=sound,osc=context.createOscillator(),gain=context.createGain();
 osc.type="sine";osc.frequency.value=frequency;gain.gain.setValueAtTime(.0001,start);
 gain.gain.exponentialRampToValueAtTime(peak,start+length*.19);gain.gain.exponentialRampToValueAtTime(.0001,start+length);
 osc.connect(gain);gain.connect(destination);osc.start(start);osc.stop(start+length+.02);osc.onended=()=>{osc.disconnect();gain.disconnect();};return osc;
}
function chime(sound:Sound){
 const {context}=sound;if(context.state!=="running")return;
 [329.63,493.88,659.25].forEach((frequency,i)=>{tone(sound,frequency,context.currentTime+i*.13,1.8,.026/(i+1),sound.room);});
}
function filmCue(sound:Sound,playing:boolean){
 const {context,filmGain}=sound,now=context.currentTime;
 sound.film.forEach(osc=>{try{osc.stop(now);}catch{}});sound.film=[];
 filmGain.gain.cancelScheduledValues(now);filmGain.gain.setTargetAtTime(playing?.58:0,now,.15);
 if(!playing||context.state!=="running")return;
 // Original six-second overture: low bloom, luminous harmonics, then release.
 [110,220,329.63].forEach((f,i)=>sound.film.push(tone(sound,f,now+i*.18,5.8-i*.22,.065/(i+1),filmGain)));
 [440,659.25,880,987.77].forEach((f,i)=>sound.film.push(tone(sound,f,now+1.5+i*.44,2.6,.038/(i+1),filmGain)));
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
 const audio=useRef<Sound|null>(null),previous=useRef(path),starting=useRef(false),mounted=useRef(true),level=useRef(24),filmPlaying=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const s=audio.current;audio.current=null;if(s&&s.context.state!=="closed")void s.context.close().catch(()=>{});};},[]);
 useEffect(()=>{if(path!==previous.current){previous.current=path;if(enabled&&audio.current){filmCue(audio.current,false);soundScene(audio.current,path);chime(audio.current);}}},[path,enabled]);
 useEffect(()=>{
  function visibility(){const s=audio.current;if(!s||!enabled)return;if(document.hidden)void s.context.suspend().catch(()=>{});else void s.context.resume().catch(()=>{});}
  document.addEventListener("visibilitychange",visibility);
  return()=>document.removeEventListener("visibilitychange",visibility);
 },[enabled]);
 async function toggle(){
  if(starting.current)return;
  if(enabled){const s=audio.current;if(s){filmCue(s,false);s.master.gain.setTargetAtTime(0,s.context.currentTime,.035);void s.context.suspend().catch(()=>{});}setEnabled(false);return;}
  starting.current=true;
  try{
   const s=audio.current??createSound();audio.current=s;await s.context.resume();
   if(!mounted.current||audio.current!==s)return;
   s.master.gain.setTargetAtTime(level.current/100*.28,s.context.currentTime,.35);soundScene(s,path);setEnabled(true);setMessage("");if(filmPlaying.current)filmCue(s,true);else chime(s);
  }catch{setMessage("Sound is unavailable in this browser. The experience remains usable without it.");}
  finally{starting.current=false;}
 }
 function changeVolume(value:number){level.current=value;setVolume(value);const s=audio.current;if(s&&enabled)s.master.gain.setTargetAtTime(value/100*.28,s.context.currentTime,.08);}
 const handleFilm=useCallback((playing:boolean)=>{filmPlaying.current=playing;const s=audio.current;if(s&&(!playing||s.context.state==="running"))filmCue(s,playing);},[]);
 return <FilmSound.Provider value={handleFilm}><div className={styles.shell} data-cannagraph-motion={motion?"on":"off"}>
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
 </div></FilmSound.Provider>;
}
export function CinematicEntrance({filmUrl}:{filmUrl:string|null}){
 const [play,setPlay]=useState(false),[failed,setFailed]=useState(false);const cue=useContext(FilmSound);
 useEffect(()=>()=>cue(false),[cue]);
 return <section className={styles.film} aria-label="Cannagraph cinematic introduction">
 <div className={styles.filmGeometry}><MuseumGeometry/></div>
 {play&&filmUrl&&!failed?<video className={styles.video} src={filmUrl} controls autoPlay muted playsInline preload="none" onPlaying={()=>cue(true)} onPause={()=>cue(false)} onEnded={()=>cue(false)} onError={()=>{cue(false);setFailed(true);}} aria-label="Genetic Resonance V2 artistic animation"/>:<div className={styles.filmCopy}><p>THE GENETIC RESONANCE</p><h2>Nature, memory &amp; connection.</h2><span>{failed?"The hosted film could not load.":filmUrl?"A six-second visual overture to the Cannagraph experience.":"The cinematic asset is not configured in this environment."}</span>
 {filmUrl&&<button type="button" onClick={()=>{setFailed(false);setPlay(true);}}>{failed?"Retry film":"Play cinematic"}</button>}
 {filmUrl&&<small>Enable sound above to hear the original overture during playback. The generated Lovart film is artistic, not authentic cultivar photography.</small>}</div>}
 {play&&!failed&&<button className={styles.closeFilm} type="button" onClick={()=>{cue(false);setPlay(false);}}>Close film</button>}
 </section>;
}
