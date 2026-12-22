import {NextResponse} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase-server";
import {findIntelligenceTrack} from "@/lib/intelligence-pathway";
import {loadIntelligenceSnapshot} from "@/lib/intelligence-progress";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
export async function GET(request:Request){
  try{
    const db=await createSupabaseServerClient();
    const {data:{user},error}=await db.auth.getUser();
    if(error||!user)return NextResponse.json({error:"Authentication required."},{status:401,headers});
    const track=findIntelligenceTrack(new URL(request.url).searchParams.get("track"));
    if(!track)return NextResponse.json({error:"Choose a supported academic pathway."},{status:400,headers});
    const snapshot=await loadIntelligenceSnapshot(db,user.id,track);
    return NextResponse.json(snapshot,{headers});
  }catch{
    return NextResponse.json({error:"Learning record snapshot unavailable."},{status:503,headers});
  }
}
