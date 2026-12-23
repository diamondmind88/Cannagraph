import Link from "next/link";
import {redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {CinematicEntrance} from "../experience-shell";
import styles from "../experience.module.css";

export const dynamic="force-dynamic";
export const metadata={title:"The Living Cannabis Encyclopedia",robots:{index:false,follow:false}};
const exhibits=[
 {href:"/editorial-review/volume",number:"01",title:"The Encyclopedia",description:"Read the Legacy Collection. Explore cultivar histories, competing accounts and photographic provenance."},
 {href:"/editorial-review/heritage",number:"02",title:"The Heritage Archive",description:"Discover the people, preserved objects and historical records behind cannabis culture."},
 {href:"/editorial-review/atlas",number:"03",title:"Living Genetic Atlas",description:"Follow the documented relationships connecting cultivars and inspect the evidence behind each branch."},
 {href:"/editorial-review/media",number:"04",title:"The Visual Archive",description:"Explore the private photographic source register and media verification work."},
];
function approvedFilm():string|null{
 const value=process.env.CANNAGRAPH_EXPERIENCE_FILM_URL;
 if(!value)return null;
 try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="a.lovart.ai"&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/artifacts\/generator\/[A-Za-z0-9_-]+\.mp4$/.test(u.pathname)?u.href:null;}catch{return null;}
}
export default async function ExperiencePage(){
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 return <main className={styles.entrance}><div className={styles.entranceInner}>
 <header className={styles.hero}><p className={styles.eyebrow}>A living archive · Private experience preview</p><h1>Every flower<br/>has a story.</h1><p>Enter a living encyclopedia of cannabis history, heritage and genetics. Discover its stories at your own pace, with cinematic art and an optional ambient soundscape.</p></header>
 <CinematicEntrance filmUrl={approvedFilm()}/>
 <nav aria-label="Explore the museum" className={styles.exhibits}>{exhibits.map(e=><Link key={e.href} href={e.href} className={styles.exhibit}><span className={styles.eyebrow}>Exhibit {e.number}</span><h2>{e.title}</h2><p>{e.description}</p></Link>)}</nav>
 <p className={styles.footnote}>Editorial prototype. Cinematic imagery and sound are artistic presentation only. Authentic cultivar photography requires independent identity and rights verification; unresolved genetic accounts remain attributed or disputed. All publication remains locked.</p>
 </div></main>;
}
