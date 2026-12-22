import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// A page-level auth gate, in addition to middleware and the independent
// authenticated API/RLS checks. This component does not read personal evidence.
export async function IntelligenceSessionGate({children,returnPath}:{children:React.ReactNode;returnPath:string}) {
  const db=await createSupabaseServerClient();
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user)redirect("/login?next="+encodeURIComponent(returnPath));
  return children;
}
