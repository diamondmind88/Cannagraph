import {createSupabaseServerClient} from "@/lib/supabase/server";
import ExperienceShell from "./experience-shell";
import type {ReactNode} from "react";
export const dynamic="force-dynamic";
export default async function EditorialExperienceLayout({children}:{children:ReactNode}){
 const db=await createSupabaseServerClient().catch(()=>null);
 const auth=db?await db.auth.getUser().catch(()=>null):null;
 if(!auth||auth.error||auth.data.user?.app_metadata.cannagraph_editor!==true)return <>{children}</>;
 return <ExperienceShell>{children}</ExperienceShell>;
}
