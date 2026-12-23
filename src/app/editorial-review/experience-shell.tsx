"use client";
import {createContext,useContext,useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import { createSound } from "./experience-audio";
import { watchFilm, type Film, type FilmMode } from "./film-playback";
import styles from "./experience.module.css";

const destinations=[
 {href:"/editorial-review/experience",label:"Entrance"},
 {href:"/editorial-review/volume",label:"Encyclopedia"},
 {href:"/editorial-review/heritage",label:"Heritage"},
 {href:"/editorial-review/atlas",label:"Genetic Atlas"},
 {href:"/editorial-review/media",label:"Media"},
 {href:"/editorial-review",label:"Editorial office"},
];
type Sound = ReturnType<typeof createSound>;
const FilmSound = createContext<{ cue: (film: Film | null) => void; enable: () => void }>({
  cue: () => {}, enable: () => {},
});

export function MuseumGeometry(){
 return <svg viewBox="0 0 400 400" fill="none" aria-hidden="true" className={styles.geometry}>
 <g stroke="currentColor" strokeWidth=".7"><circle cx="200" cy="200" r="185"/><circle cx="200" cy="200" r="174" strokeDasharray="1 7"/>
 <circle cx="200" cy="200" r="95"/>
 {Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return <circle key={i} cx={200+95*Math.cos(a)} cy={200+95*Math.sin(a)} r="95"/>})}
 {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <circle key={i} cx={200+147*Math.cos(a)} cy={200+147*Math.sin(a)} r="2" fill="currentColor"/>})}
 <path d="M200 15 360 292 40 292Z M200 385 40 108 360 108Z" opacity=".55"/></g></svg>;
}
export default function ExperienceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [volume, setVolume] = useState(60);
  const [motion, setMotion] = useState(true);
  const [message, setMessage] = useState("");
  const audio = useRef<Sound | null>(null);
  const previous = useRef(path);
  const starting = useRef(false);
  const level = useRef(60);
  const film = useRef<Film | null>(null);

  useEffect(() => () => {
    const sound = audio.current;
    audio.current = null;
    if (sound && sound.context.state !== "closed") void sound.context.close().catch(() => {});
  }, []);

  useEffect(() => {
    if (path === previous.current) return;
    previous.current = path;
    if (enabled && audio.current) {
      audio.current.scene(path);
      if (!document.hidden) audio.current.chime();
    }
  }, [path, enabled]);

  const cue = useCallback((current: Film | null) => {
    film.current = current;
    if (!starting.current && !document.hidden) audio.current?.syncFilm(current);
  }, []);

  useEffect(() => {
    const sound = audio.current;
    if (!enabled || !sound) return;
    let disposed = false;
    const visibility = () => {
      if (document.hidden) {
        void sound.suspend().catch(() => {});
      } else {
        void sound.context.resume().then(() => {
          if (disposed || document.hidden) return;
          sound.syncFilm(film.current);
          sound.volume(level.current);
        }).catch(() => {
          if (disposed) return;
          setEnabled(false);
          setMessage("Playback was interrupted. Tap Enable sound to resume.");
        });
      }
    };
    document.addEventListener("visibilitychange", visibility);
    if (document.hidden) visibility();
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [enabled]);

  async function enableSound(origin: "button" | "film" | "test") {
    if (starting.current || (origin === "film" && enabled)) return;
    starting.current = true;
    try {
      const sound = audio.current ?? createSound();
      audio.current = sound;
      await sound.context.resume();
      if (audio.current !== sound) return;
      if (sound.context.state !== "running") throw new Error("Playback is blocked");
      if (origin === "test" && level.current === 0) {
        level.current = 60;
        setVolume(60);
      }
      sound.scene(previous.current);
      setEnabled(true);
      if (document.hidden) {
        void sound.suspend().catch(() => {});
        setMessage("Sound enabled. Playback pauses while this tab is hidden.");
        return;
      }
      sound.syncFilm(film.current);
      sound.volume(level.current);
      if (origin === "test") {
        sound.chime(true);
        setMessage("Test chime playing. If you cannot hear it, check the device media volume, Bluetooth output and whether this browser tab is muted.");
      } else {
        if (origin === "button" && !film.current) sound.chime();
        setMessage("Sound enabled. Adjust the volume or use Test sound to confirm playback.");
      }
    } catch {
      setEnabled(false);
      setMessage("Audio could not start. Tap Enable sound again or open Cannagraph in your device browser.");
    } finally {
      starting.current = false;
    }
  }

  function toggle() {
    if (starting.current) return;
    if (enabled) {
      void audio.current?.suspend().catch(() => {});
      setEnabled(false);
      setMessage("Sound muted.");
    } else {
      void enableSound("button");
    }
  }

  function changeVolume(value: number) {
    level.current = value;
    setVolume(value);
    if (enabled && !document.hidden) audio.current?.volume(value);
  }

  return <FilmSound.Provider value={{ cue, enable: () => void enableSound("film") }}>
    <div className={styles.shell} data-cannagraph-motion={motion ? "on" : "off"}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link className={styles.wordmark} href="/editorial-review/experience">CANNAGRAPH<span>Living cannabis encyclopedia</span></Link>
          <div className={styles.controls}>
            <button type="button" aria-pressed={enabled} onClick={toggle}>{enabled ? "Mute sound" : "Enable sound"}</button>
            <button type="button" onClick={() => void enableSound("test")}>Test sound</button>
            <label className={styles.volume}>Volume {volume}% <input type="range" min="0" max="100" value={volume} onChange={e => changeVolume(Number(e.target.value))} aria-label="Ambient sound volume"/></label>
            <button type="button" aria-pressed={!motion} onClick={() => setMotion(v => !v)}>{motion ? "Motion on" : "Motion off"}</button>
          </div>
        </div>
        <nav aria-label="Cannagraph sections" className={styles.nav}>
          {destinations.map(d => <Link key={d.href} href={d.href} aria-current={path === d.href ? "page" : undefined}>{d.label}</Link>)}
        </nav>
        {message && <p className={styles.notice} role="status">{message}</p>}
      </header>
      <div key={path} className={styles.routeGlow} aria-hidden="true"><MuseumGeometry/></div>
      {children}
    </div>
  </FilmSound.Provider>;
}

export function CinematicEntrance({ filmUrl }: { filmUrl: string | null }) {
  const [mode, setMode] = useState<FilmMode | null>(null);
  const [failed, setFailed] = useState(false);
  const { cue, enable } = useContext(FilmSound);
  const connect = useCallback((video: HTMLVideoElement | null) => {
    if (video && mode) return watchFilm(video, mode, cue);
  }, [cue, mode]);

  function start(choice: FilmMode) {
    if (choice === "scored") enable();
    setFailed(false);
    setMode(choice);
  }

  return <section className={styles.film} aria-label="Cannagraph cinematic introduction">
    <div className={styles.filmGeometry}><MuseumGeometry/></div>
    {mode && filmUrl ? <>
      <video ref={connect} className={styles.video} src={filmUrl} controls autoPlay muted playsInline preload="none"
        onError={() => { setMode(null); setFailed(true); }} aria-label="Genetic Resonance V2 artistic animation"/>
      <button className={styles.closeFilm} type="button" onClick={() => setMode(null)}>Close film</button>
    </> : <div className={styles.filmCopy}>
      <p>THE GENETIC RESONANCE</p><h2>Nature, memory &amp; connection.</h2>
      <span>{failed ? "The hosted film could not load." : filmUrl ? "A six-second visual overture to the Cannagraph experience." : "The cinematic asset is not configured in this environment."}</span>
      {filmUrl && <>
        <button type="button" onClick={() => start("scored")}>{failed ? "Retry with sound" : "Play cinematic with sound"}</button>
        <button type="button" onClick={() => start("silent")}>Play film only</button>
        <small>“Play film only” silences the ambience until the film ends or closes. Lovart generated this artistic interpretation. It does not show authentic cultivar photography.</small>
      </>}
    </div>}
  </section>;
}
