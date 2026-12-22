// Deterministic curriculum retrieval helpers. No network or model calls.
const stopWords = new Set("about after also and are before being can could does explain for from give have how into its learn me more my of on or our please question should shows tell than that the their them these they this those through to understand use was what when where which why will with would you your".split(" "));

export function normalizeCoachText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function meaningfulWords(value: string) {
  return new Set(normalizeCoachText(value).split(" ").filter(word => word.length >= 2 && !stopWords.has(word)));
}

export function matchesCoachPhrase(question: string, phrase: string) {
  const normalized = normalizeCoachText(phrase);
  return normalized.length > 0 && (" " + normalizeCoachText(question) + " ").includes(" " + normalized + " ");
}

export function coachRelevance(question: string, text: string) {
  const terms = meaningfulWords(question);
  const candidate = meaningfulWords(text);
  return Array.from(terms).filter(term => candidate.has(term)).length;
}

export function rankCoachKnowledge<T extends {topic: string; keywords: string[]}>(question: string, entries: T[]): T | undefined {
  return entries.map((entry, index) => ({
    entry, index,
    score: entry.keywords.reduce((score, keyword) =>
      matchesCoachPhrase(question, keyword) ? score + normalizeCoachText(keyword).split(" ").length ** 2 : score, 0)
      + (matchesCoachPhrase(question, entry.topic) ? 5 : 0)
  })).filter(row => row.score > 0).sort((a,b) => b.score - a.score || a.index - b.index)[0]?.entry;
}

export function relevantInstructorNotes(question: string, notes: string[]) {
  return notes.map((raw,index) => {
    const note = raw.trim().slice(0, 2000);
    const title = note.split(":", 1)[0];
    const titleScore = coachRelevance(question, title);
    const bodyScore = coachRelevance(question, note);
    return {note,index,score: titleScore * 3 + bodyScore, eligible: titleScore >= 1 || bodyScore >= 2};
  }).filter(row => row.note && row.eligible).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,2).map(row => row.note);
}

export function completedLessonCount(rows: {lesson_id?: string | number | null; completed_at?: string | null}[]) {
  return new Set(rows.filter(row => row.lesson_id != null && typeof row.completed_at === "string" && row.completed_at.trim() !== "" && Number.isFinite(Date.parse(row.completed_at))).map(row => String(row.lesson_id))).size;
}

// Database-backed pathway selection. No publication, enrollment, or completion is inferred.
export type PathwayCourse = {id:unknown;course_name:unknown;publication_status:unknown};
export type PathwayLesson = {id:unknown;course_id:unknown;lesson_title:unknown;title?:unknown;description?:unknown;lesson_order?:unknown;publication_status:unknown};
export type PathwayEnrollment = {course_id:unknown;enrollment_status:unknown};
export type PathwayProgress = {course_id:unknown;lesson_id:unknown;completed_at:unknown};
export type PathwaySuggestion = {courseTitle:string;lessonTitle:string;href:string;reason:string};
export type PathwayResult = {context:string;recommendations:PathwaySuggestion[]};

function canonicalId(value:unknown):string {
  if (typeof value==="number") return Number.isSafeInteger(value)&&value>0?String(value):"";
  return typeof value==="string"&&/^[1-9][0-9]{0,15}$/.test(value)&&Number.isSafeInteger(Number(value))?value:"";
}
function cleanTitle(value:unknown):string {
  return typeof value==="string"?value.trim().slice(0,250):"";
}
export function pathwayCourseIds(enrollments:PathwayEnrollment[]) {
  return Array.from(new Set(enrollments.filter(row=>row.enrollment_status==="Active").map(row=>canonicalId(row.course_id)).filter(Boolean)));
}
export function pathwayIdentity(value:unknown){return canonicalId(value);}
export function unavailablePathway():PathwayResult {
  return {context:"Your published-course enrollment and progress could not be verified. No personalized lesson links are offered in this response. Check My Courses or try again later.",recommendations:[]};
}
export function buildLearningPathway(question:string, input:{enrollments:PathwayEnrollment[];courses:PathwayCourse[];lessons:PathwayLesson[];progress:PathwayProgress[]}):PathwayResult {
  const enrolled=new Set(pathwayCourseIds(input.enrollments));
  const courses=new Map(input.courses.filter(row=>row.publication_status==="Published"&&enrolled.has(canonicalId(row.id))&&cleanTitle(row.course_name)).map(row=>[canonicalId(row.id),cleanTitle(row.course_name)]));
  const completed=new Set(input.progress.filter(row=>typeof row.completed_at==="string"&&row.completed_at.trim()!==""&&Number.isFinite(Date.parse(row.completed_at))&&canonicalId(row.course_id)&&canonicalId(row.lesson_id)).map(row=>canonicalId(row.course_id)+":"+canonicalId(row.lesson_id)));
  const seen=new Set<string>();
  const candidates=input.lessons.flatMap(row=>{
    const courseId=canonicalId(row.course_id),id=canonicalId(row.id);
    const courseTitle=courses.get(courseId),lessonTitle=cleanTitle(row.lesson_title)||cleanTitle(row.title);
    const key=courseId+":"+id;
    if(!id||!courseTitle||!lessonTitle||row.publication_status!=="Published"||seen.has(key))return [];
    seen.add(key);
    const order=typeof row.lesson_order==="number"&&Number.isSafeInteger(row.lesson_order)&&row.lesson_order>=0?row.lesson_order:Number.MAX_SAFE_INTEGER;
    const description=typeof row.description==="string"?row.description.slice(0,2000).replace(/<[^>]*>/g," "):"";
    const score=5*coachRelevance(question,lessonTitle)+coachRelevance(question,courseTitle)+coachRelevance(question,description);
    return [{courseId,id,courseTitle,lessonTitle,order,done:completed.has(key),score}];
  });
  const completedCount=candidates.filter(row=>row.done).length;
  const context=candidates.length
    ? "Verified pathway: "+courses.size+" actively enrolled published course(s), "+completedCount+" of "+candidates.length+" published lesson(s) marked complete in matched records. A lesson not marked complete is not proof of a learning gap."
    : "No published lessons could be matched to your active, course-ID-based enrollments. Check My Courses for enrollment or legacy records.";
  const wantsNext=["next lesson","study next","continue learning","resume study","learning pathway"].some(phrase=>matchesCoachPhrase(question,phrase));
  let ranked=candidates.filter(row=>row.score>0).sort((a,b)=>b.score-a.score||Number(a.done)-Number(b.done)||a.order-b.order||Number(a.id)-Number(b.id));
  if(wantsNext){
    const nextByCourse=new Map<string,typeof candidates[number]>();
    const pending=candidates.filter(row=>!row.done).sort((a,b)=>a.order-b.order||Number(a.id)-Number(b.id));
    for(const row of pending){if(!nextByCourse.has(row.courseId))nextByCourse.set(row.courseId,row);}
    ranked=Array.from(nextByCourse.values()).sort((a,b)=>b.score-a.score||a.order-b.order||Number(a.courseId)-Number(b.courseId));
  }
  const recommendations=ranked.slice(0,3).map(row=>({
    courseTitle:row.courseTitle,lessonTitle:row.lessonTitle,
    href:"/student-courses/"+encodeURIComponent(row.courseId)+"/lessons/"+encodeURIComponent(row.id),
    reason:row.done?"Related by keyword; recorded complete — review.":wantsNext?"First published lesson in order not marked complete for this course.":"Related by keyword; not marked complete in matched records."
  }));
  return {context:context+(wantsNext&&candidates.length&&recommendations.length===0?" All matched published lessons are recorded complete.":""),recommendations};
}
