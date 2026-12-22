import type {createSupabaseServerClient} from "@/lib/supabase-server";
import {loadVoiceCoachPathway} from "@/lib/voice-coach-pathways";
import {emptyCounts,validLessonLink,type IntelligenceTrack,type IntelligenceSnapshot,type CountKey} from "@/lib/intelligence-pathway";
type UserClient=Awaited<ReturnType<typeof createSupabaseServerClient>>;
type CheckResponse={count:number|null;error:unknown};
async function exactCount(query:()=>PromiseLike<CheckResponse>):Promise<number|null>{
  try{
    const result=await query();
    return !result.error&&typeof result.count==="number"&&Number.isSafeInteger(result.count)&&result.count>=0?result.count:null;
  }catch{return null;}
}
// Never accept a client-supplied student id. Caller passes authenticated auth.uid; every
// count is explicitly owner-scoped even for an administrator viewing their own pathway.
export async function loadIntelligenceSnapshot(db:UserClient,userId:string,track:IntelligenceTrack):Promise<IntelligenceSnapshot>{
  const counts=emptyCounts();
  const checks:Record<CountKey,()=>PromiseLike<CheckResponse>>={
    voicePrompts:()=>db.from("voice_coach_conversations").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("role","student"),
    voiceResponses:()=>db.from("voice_coach_conversations").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("role","assistant"),
    chartChecklists:()=>db.from("chart_analyst_reports").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("analysis_status","checklist_only"),
    legacyChartReports:()=>db.from("chart_analyst_reports").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("analysis_status","legacy_unverified"),
    reviewRequests:()=>db.from("chart_analyst_reports").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("analysis_status","checklist_only").eq("dr_moricette_review_mode",true),
    publishedIdeas:()=>db.from("trade_ideas").select("id",{count:"exact",head:true}).eq("student_id",userId).eq("status","Published")
  };
  const keys=Object.keys(checks) as CountKey[];
  const [values,curriculum]=await Promise.all([Promise.all(keys.map(key=>exactCount(checks[key]))),loadVoiceCoachPathway(db,userId,track.curriculumQuery)]);
  keys.forEach((key,i)=>counts[key]=values[i]);
  return {track:track.id,counts,curriculum:{context:curriculum.context,recommendations:curriculum.recommendations.filter(item=>validLessonLink(item.href))}};
}
