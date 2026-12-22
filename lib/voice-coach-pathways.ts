import type { createSupabaseServerClient } from "@/lib/supabase-server";
import { buildLearningPathway, pathwayCourseIds, pathwayIdentity, unavailablePathway, type PathwayResult } from "@/lib/coach-relevance";

type UserClient=Awaited<ReturnType<typeof createSupabaseServerClient>>;

// Read only through the already authenticated user client. No service-role reads or course assets.
export async function loadVoiceCoachPathway(db:UserClient,userId:string,question:string):Promise<PathwayResult>{
  try{
    const profile=await db.from("students").select("id").eq("auth_user_id",userId).limit(2);
    if(profile.error||!profile.data)return unavailablePathway();
    if(profile.data.length===0)return {context:"No linked student profile was found. Check My Courses; personalized lesson links are unavailable.",recommendations:[]};
    if(profile.data.length!==1)return unavailablePathway();
    const studentId=pathwayIdentity(profile.data[0].id);
    if(!studentId)return unavailablePathway();
    const enrollment=await db.from("enrollments").select("course_id,enrollment_status").eq("student_id",studentId).eq("enrollment_status","Active").limit(257);
    if(enrollment.error||!enrollment.data||enrollment.data.length>256)return unavailablePathway();
    const ids=pathwayCourseIds(enrollment.data);
    if(!ids.length)return {context:"No active course-ID-based enrollment was found. Check My Courses for enrollment or legacy records.",recommendations:[]};
    const courses=await db.from("courses").select("id,course_name,publication_status").in("id",ids).eq("publication_status","Published").limit(257);
    if(courses.error||!courses.data||courses.data.length>256)return unavailablePathway();
    const visibleIds=courses.data.filter(row=>row.publication_status==="Published").map(row=>pathwayIdentity(row.id)).filter(id=>id&&ids.includes(id));
    if(!visibleIds.length)return {context:"No actively enrolled published course was verified. Check My Courses.",recommendations:[]};
    const [lessons,progress]=await Promise.all([
      db.from("lessons").select("id,course_id,lesson_title,title,description,lesson_order,publication_status").in("course_id",visibleIds).eq("publication_status","Published").order("lesson_order",{ascending:true}).order("id",{ascending:true}).limit(751),
      db.from("lesson_progress").select("course_id,lesson_id,completed_at").eq("student_id",userId).in("course_id",visibleIds).limit(901)
    ]);
    if(lessons.error||progress.error||!lessons.data||!progress.data||lessons.data.length>750||progress.data.length>900)return unavailablePathway();
    return buildLearningPathway(question,{enrollments:enrollment.data,courses:courses.data,lessons:lessons.data,progress:progress.data});
  }catch{return unavailablePathway();}
}
