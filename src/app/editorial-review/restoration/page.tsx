import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import RestorationStudio from "./studio";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { title: "Private Photo Restoration Studio", robots: { index: false, follow: false } };

export default async function Page() {
 const db=await createSupabaseServerClient().catch(()=>null);
 if(!db)redirect("/editorial-review");
 const auth=await db.auth.getUser().catch(()=>null);
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)redirect("/editorial-review");
 return <main className="min-h-screen bg-[#f1e9d7] text-[#1b251f]"><header className="bg-[#101512] px-5 py-8 text-[#f1e9d7]"><div className="mx-auto max-w-5xl"><nav className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/editorial-review">Editorial office</Link><Link className="underline" href="/editorial-review/media">Media Library</Link><Link className="underline" href="/editorial-review/restoration/archive">Restoration archive</Link><Link className="underline" href="/editorial-review/volume">Volume I</Link></nav><p className="mt-10 text-xs uppercase tracking-[0.25em] text-[#c9ac70]">Private · Local editing only</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Photo Restoration Studio</h1><p className="mt-4 max-w-xl text-sm leading-6">Editorial tonal corrections for genuine, legally reusable botanical photographs. Preserve the original file and document each exported derivative.</p></div></header><div className="mx-auto max-w-5xl px-5 py-8"><RestorationStudio/></div></main>;
}
