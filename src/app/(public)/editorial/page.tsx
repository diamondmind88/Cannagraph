import Link from "next/link";
import Image from "next/image";
import { entityHref } from "@/lib/entity-navigation";
import { getPublishedEntityByPublicId, getPublicCultivarResearch, getPublicEntities } from "@/lib/public-data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Living Cannabis Encyclopedia", description: "An editorial prototype of Cannagraph's living botanical archive." };

const featuredId = "CNG-CUL-00000003";

const plates = {
  flower: {
    src: "https://upload.wikimedia.org/wikipedia/commons/0/05/Sativa.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Sativa.jpg",
    alt: "Close-up of a cannabis flower identified by its photographer as Super Silver Haze",
    width: 1131, height: 1290,
    credit: "Psychonaught · 2009 · Public domain",
    context: "Photographer-reported Super Silver Haze; exact seed-line identity is not independently authenticated.",
  },
  trichomes: {
    src: "https://upload.wikimedia.org/wikipedia/commons/0/02/Super_silver_haze_trichomes.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Super_silver_haze_trichomes.jpg",
    alt: "Microscope photograph of cannabis glandular trichomes",
    width: 2592, height: 1944,
    credit: "Rikva · October 3, 2009 · Public domain",
    context: "Photographer-reported Super Silver Haze. Magnification and seed-line identity have not been independently verified.",
  },
  heritage: {
    src: "https://upload.wikimedia.org/wikipedia/commons/7/79/Cannabis_sativa_Koehler_drawing.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Cannabis_sativa_Koehler_drawing.jpg",
    alt: "Historical botanical illustration of Cannabis sativa with anatomical details",
    width: 1816, height: 2177,
    credit: "Walther Otto Müller · Köhler’s medicinal plants, 1887 · Public domain",
    context: "Historical species-level illustration, not a cultivar portrait. The source scan has previously been retouched for contrast and sharpness.",
  },
} as const;

type Plate = (typeof plates)[keyof typeof plates];

function BotanicalPlate({ plate, number, eager = false }: { plate: Plate; number: string; eager?: boolean }) {
  return <figure className="min-w-0 border border-current/25">
    <div className="overflow-hidden bg-[#101512]">
      <Image src={plate.src} alt={plate.alt} width={plate.width} height={plate.height} unoptimized loading={eager ? "eager" : "lazy"} className="mx-auto block h-auto max-h-[38rem] w-full object-contain" />
    </div>
    <figcaption className="space-y-2 p-4 text-xs leading-relaxed">
      <p className="font-semibold uppercase tracking-widest">Cannagraph archival plate {number}</p>
      <p>{plate.credit}</p>
      <p>{plate.context}</p>
      <a href={plate.source} className="underline underline-offset-4" target="_blank" rel="noreferrer">Original image and rights record ↗</a>
    </figcaption>
  </figure>;
}
const rooms = [
  { id: "encyclopedia", label: "The Encyclopedia", note: "Cultivar identities and documented histories" },
  { id: "atlas", label: "The Genetic Atlas", note: "Explicit relationships, not inferred ancestry" },
  { id: "heritage", label: "The Heritage Archive", note: "History with documented dates and contexts" },
  { id: "microscope", label: "Under the Microscope", note: "Authenticated botanical photography" },
  { id: "people", label: "The People Behind the Plant", note: "Breeders and preservationists" },
  { id: "library", label: "The Library", note: "Source documents and research evidence" },
] as const;

const section = "scroll-mt-32 border-b border-[#b7ac91]/40 px-5 py-14 sm:px-10 lg:px-16 lg:py-20";
const kicker = "text-xs font-semibold uppercase tracking-[0.19em]";
const heading = "mt-3 font-serif text-4xl leading-tight tracking-tight sm:text-5xl";
const action = "inline-flex min-h-11 items-center border border-current px-4 py-2 text-sm font-semibold hover:underline focus-visible:outline-offset-4";
const format = (value: string) => value.replaceAll("_", " ");

async function readFeatured() {
  const entity = await getPublishedEntityByPublicId(featuredId);
  return entity?.entityType === "cultivar" && entity.slug ? getPublicCultivarResearch(entity.slug) : null;
}

export default async function EditorialPage() {
  const [featuredResult, collectionResult, peopleResult] = await Promise.allSettled([
    readFeatured(), getPublicEntities("cultivar", 8), getPublicEntities("breeder", 6),
  ]);
  const record = featuredResult.status === "fulfilled" ? featuredResult.value : null;
  const collection = collectionResult.status === "fulfilled" ? collectionResult.value : [];
  const people = peopleResult.status === "fulfilled" ? peopleResult.value : [];
  const featuredUnavailable = featuredResult.status === "rejected";
  const title = record?.entity.canonicalName ?? "Super Silver Haze";
  const statusCopy = featuredUnavailable ? "The archive could not be reached. Retry later; this does not mean evidence is absent." : "No published evidence is available for this section yet.";
  const archiveHref = record ? entityHref(record.entity) : "/search?q=CNG-CUL-00000003";
  const year = record?.cultivar?.year_introduced;

  return (
    <div className="bg-[#f1e9d7] text-[#1b251f]">
      <section className="bg-[#101512] px-5 py-16 text-[#f1e9d7] sm:px-10 lg:px-16 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className={kicker + " text-[#c9ac70]"}>Cannagraph / Editorial prototype / Volume 01</p>
            <h1 className="mt-6 max-w-3xl font-serif text-5xl leading-[0.98] tracking-tight sm:text-7xl lg:text-8xl">The living record <span className="italic text-[#c9ac70]">of the plant.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-[#d2d9cd] sm:text-lg">An independent botanical encyclopedia of cannabis genetics, history, people and evidence. Read the story. Trace the source. Preserve what might otherwise disappear.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#encyclopedia" className={action}>Open volume 01</a><Link href="/search" className={action + " text-[#c9ac70]"}>Search the archive</Link></div>
          </div>
          <div className="space-y-3">
            <p className={kicker + " text-[#e2c68b]"}>Featured specimen / Super Silver Haze</p>
            <BotanicalPlate plate={plates.flower} number="001" eager />
            <a href="#reader" className="inline-block text-sm text-[#e2c68b] underline underline-offset-4">Read the cultivar record ↗</a>
          </div>
        </div>
      </section>

      <nav aria-label="Encyclopedia experiences" className="border-b border-[#b7ac91] bg-[#e4dac5] px-5 py-6 sm:px-10 lg:px-16">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {rooms.map((room, i) => <a key={room.id} href={"#" + room.id} className="min-h-16 border-l border-[#a69a80] px-3 py-2 text-sm font-medium hover:bg-[#f8f2e5]"><span className="block font-mono text-xs text-[#545e4e]">0{i + 1}</span>{room.label}</a>)}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl">
        <section id="encyclopedia" className={section}>
          <p className={kicker + " text-[#345542]"}>01 / The Encyclopedia</p>
          <h2 className={heading}>Selected from the archive</h2>
          <p className="mt-3 max-w-2xl leading-7">Explore published identities without conflating seed lines, cuts and phenotypes.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <a href="#reader" className="group border border-[#aa9c80] bg-[#20372b] p-6 text-[#f1e9d7]">
              <p className={kicker + " text-[#e2c68b]"}>Opening feature</p>
              <h3 className="mt-8 font-serif text-3xl group-hover:underline">{title}</h3>
              <p className="mt-3 text-sm">{record ? "Read the published record" : "Editorial selection · data pending"}</p>
            </a>
            {collection.filter(e => e.publicId !== featuredId).map(e => <Link key={e.id} href={entityHref(e)} className="border border-[#aa9c80] bg-[#faf5e9] p-6 hover:bg-white"><p className="font-mono text-xs">{e.publicId}</p><h3 className="mt-6 font-serif text-2xl">{e.canonicalName}</h3><p className="mt-3 text-sm">Open canonical record</p></Link>)}
          </div>
          {collectionResult.status === "rejected" ? <p className="mt-4 text-sm" role="status">Collection temporarily unavailable.</p> : collection.length === 0 ? <p className="mt-4 text-sm">No published collection records returned.</p> : null}
          <Link href="/cultivars" className={action + " mt-6"}>Browse published cultivars</Link>
        </section>

        <article id="reader" className={section + " bg-[#faf5e9]"} aria-labelledby="reader-title">
          <p className={kicker + " text-[#345542]"}>Editorial reader / Field notes 001</p>
          <h2 id="reader-title" className="mt-4 break-words font-serif text-5xl leading-none sm:text-7xl">{title}</h2>
          <p className="mt-4 font-mono text-xs">{featuredId} · {record ? "Published canonical record" : "Record not loaded"}</p>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.45fr]">
            <div>
              <p className="max-w-3xl font-serif text-xl leading-9 sm:text-2xl">{record?.entity.description ?? (record ? "An editorial narrative has not yet been published for this record." : statusCopy)}</p>
              <h3 className="mt-10 font-serif text-3xl">What the archive records</h3>
              {record?.claims.length ? <div className="mt-5 space-y-4">{record.claims.map(c => <details key={c.id} className="border border-[#b7ac91] p-4"><summary className="cursor-pointer break-words font-medium"><span className="mr-2 text-xs uppercase tracking-wide text-[#345542]">{format(c.status)}</span>{format(c.predicate)}</summary><p className="mt-3 break-words leading-7">{c.objectEntity?.canonicalName ?? c.object_text ?? c.object_number?.toString() ?? c.object_date ?? (c.object_boolean == null ? "Unknown" : String(c.object_boolean))}</p><p className="mt-2 text-xs">Confidence: {c.confidence == null ? "not recorded" : Math.round(c.confidence * 100) + "%"} · {c.evidence.length} evidence link(s)</p><ul className="mt-3 space-y-2 text-sm">{c.evidence.map((e,i) => <li key={e.source_document_id + ":" + i}>{e.document?.source ? <Link className="underline" href={"/sources/" + e.document.source.id}>{e.document.title ?? e.document.source.title}</Link> : "Source document unavailable"} · {format(e.stance)}{e.locator ? " · " + e.locator : ""}</li>)}</ul></details>)}</div> : <p className="mt-4">{statusCopy}</p>}
              <Link href={archiveHref} className={action + " mt-6"}>Open full canonical research record</Link>
            </div>
            <aside className="border-t border-[#b7ac91] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <p className={kicker}>Record notes</p><dl className="mt-5 space-y-5 text-sm"><div><dt className="font-semibold">Origin</dt><dd>{record?.cultivar?.origin_country_code ?? "Not loaded or not evidenced"}</dd></div><div><dt className="font-semibold">Introduction year</dt><dd>{year ?? "Not loaded or not evidenced"}</dd></div><div><dt className="font-semibold">Aliases</dt><dd>{record?.names.length ? record.names.map(n => n.name + " (" + format(n.status) + ")").join("; ") : "Not loaded or not evidenced"}</dd></div></dl>
              <p className="mt-8 text-sm leading-6">A published record is not proof that every associated assertion is true. Expand individual claims for status, confidence and provenance.</p>
            </aside>
          </div>
        </article>

        <section id="atlas" className={section + " bg-[#20372b] text-[#f1e9d7]"}>
          <p className={kicker + " text-[#e2c68b]"}>02 / The Genetic Atlas</p><h2 className={heading}>Trace the family</h2>
          <p className="mt-3 max-w-2xl leading-7">Only explicit relationships from the public record appear. Roles, disputes and confidence remain visible.</p>
          <div className="mt-8 grid gap-4 lg:grid-cols-3 lg:items-start">
            <div><h3 className="mb-3 text-sm font-semibold uppercase tracking-wide">Recorded parents</h3>{record?.lineage.length ? record.lineage.map(r => <details key={r.id} className="mb-3 border border-[#b8a476] p-4"><summary className="cursor-pointer font-serif text-xl">{r.parent?.canonicalName ?? "Parent identity unavailable"}</summary><p className="mt-3 text-sm">{format(r.parent_role)} · {format(r.status)} · {r.confidence == null ? "Confidence not recorded" : Math.round(r.confidence*100)+"% confidence"}</p>{r.parent && <Link href={entityHref(r.parent)} className="mt-3 block underline">Open parent record</Link>}<ul className="mt-3 space-y-2 text-sm">{r.evidence.map((e,i)=><li key={e.source_document_id+":"+i}>{e.document?.source ? <Link className="underline" href={"/sources/"+e.document.source.id}>{e.document.title ?? e.document.source.title}</Link> : "Source unavailable"} · {format(e.stance)}{e.locator ? " · "+e.locator : ""}</li>)}</ul></details>) : <p className="border border-dashed border-[#b8a476] p-4 text-sm">{statusCopy}</p>}</div>
            <div className="border border-[#e2c68b] p-6 text-center"><p className={kicker + " text-[#e2c68b]"}>Focal identity</p><p className="mt-4 font-serif text-3xl">{title}</p><p className="mt-3 text-xs">{featuredId}</p></div>
            <div><h3 className="mb-3 text-sm font-semibold uppercase tracking-wide">Recorded descendants</h3>{record?.descendants.length ? record.descendants.map(d=><div key={d.id} className="mb-3 border border-[#b8a476] p-4">{d.child ? <Link href={entityHref(d.child)} className="underline">{d.child.canonicalName}</Link> : "Child identity unavailable"}<p className="mt-2 text-xs">{format(d.status)} · {format(d.parent_role)}</p></div>) : <p className="border border-dashed border-[#b8a476] p-4 text-sm">{statusCopy}</p>}</div>
          </div>
          <p className="mt-5 text-sm text-[#e0e7dc]">Atlas preview · expandable relationship records. Multi-hop graph exploration is separate existing branch work.</p>
        </section>

        <section id="heritage" className={section}>
          <p className={kicker + " text-[#345542]"}>03 / The Heritage Archive</p><h2 className={heading}>A chronology in evidence</h2>
          <ol className="mt-8 border-l-2 border-[#9a8050] pl-6"><li><p className="font-serif text-4xl">{year ?? "Date unresolved"}</p><p className="mt-3 font-medium">{title} — introduction year</p><p className="mt-2 text-sm">{year == null ? statusCopy : "Year recorded in the canonical cultivar field; consult linked evidence before treating it as settled history."}</p><a href="#library" className="mt-3 inline-block underline">Inspect source records</a></li></ol>
          <p className="mt-6 text-sm">Timeline preview only. Decade, region and breeding-movement collections require reviewed historical records.</p>
          <div className="mt-10 grid items-start gap-8 md:grid-cols-2">
            <BotanicalPlate plate={plates.heritage} number="003" />
            <div className="pt-4"><p className={kicker + " text-[#345542]"}>From the historical collection / 1887</p><h3 className="mt-4 font-serif text-3xl italic">Cannabis sativa L.</h3><p className="mt-4 leading-7">Historical botanical illustrations provide context for the long tradition of documenting the plant. This plate is presented as an archival illustration, not as evidence of a specific modern cultivar or its ancestry.</p></div>
          </div>
        </section>

        <section id="microscope" className={section + " bg-[#faf5e9]"}>
          <p className={kicker + " text-[#345542]"}>04 / Under the Microscope</p><h2 className={heading}>The botanical plates</h2>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <BotanicalPlate plate={plates.trichomes} number="002" />
            <div className="pt-4"><p className={kicker + " text-[#345542]"}>Microscopy / archival specimen</p><h3 className="mt-4 font-serif text-3xl">A closer look at glandular trichomes</h3><p className="mt-4 leading-7">A real historical microscope photograph, reproduced without generative alteration. Its descriptive caption and credit remain attached to the image.</p></div>
          </div>
        </section>
        <section id="people" className={section}>
          <p className={kicker + " text-[#345542]"}>05 / The People Behind the Plant</p><h2 className={heading}>The names worth preserving</h2>
          {people.length ? <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{people.map(p=><Link key={p.id} href={entityHref(p)} className="border border-[#b7ac91] bg-[#faf5e9] p-5 hover:underline"><p className="font-serif text-2xl">{p.canonicalName}</p><p className="mt-2 font-mono text-xs">{p.publicId}</p></Link>)}</div> : <p className="mt-5">{peopleResult.status === "rejected" ? "Breeder records temporarily unavailable." : "No published breeder records returned."}</p>}
        </section>
        <section id="library" className={section + " bg-[#faf5e9]"}>
          <p className={kicker + " text-[#345542]"}>06 / The Library</p><h2 className={heading}>Follow the evidence</h2>
          <p className="mt-3 max-w-2xl leading-7">Sources are not votes. Contradictions, provenance and the distinction between reported claims and supported findings matter.</p>
          {record?.sources.length ? <ul className="mt-6 divide-y divide-[#b7ac91] border-y border-[#b7ac91]">{record.sources.map(s=><li key={s.id} className="py-5"><Link href={"/sources/"+s.id} className="font-serif text-xl underline">{s.title}</Link><p className="mt-2 text-sm">{s.publisher ?? "Publisher not recorded"} · {format(s.sourceType)}</p></li>)}</ul> : <p className="mt-5">{statusCopy}</p>}
          <Link href="/search" className={action + " mt-6"}>Search the canonical archive</Link>
        </section>
      </div>
      <footer className="bg-[#101512] px-5 py-8 text-[#f1e9d7] sm:px-10 lg:px-16"><p className={kicker + " text-[#e2c68b]"}>Cannagraph / editorial V1</p><p className="mt-3 max-w-2xl text-sm leading-6">Original editorial presentation, existing evidence model. No generated cultivar imagery, fabricated lineage, or publication changes.</p><a href="#encyclopedia" className="mt-4 inline-block underline">Return to the collection</a></footer>
    </div>
  );
}
