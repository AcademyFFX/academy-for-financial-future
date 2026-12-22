import {NextResponse} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase-server";
import {evidencePageSize,maxEvidencePage,parseEvidencePage,validateEvidenceAction,type EvidenceSubmission,type EvidenceReview} from "@/lib/academic-evidence";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
function reply(body:unknown,status=200){return NextResponse.json(body,{status,headers});}
// Behind Next's Node server or a reverse proxy, the request URL can use an
// internal host. Accept the explicitly configured public origin as well, never
// arbitrary forwarded host headers. Invalid configuration fails closed.
function isEvidenceOriginAllowed(request:Request,origin:string){
  if(origin===new URL(request.url).origin)return true;
  try{
    const configured=new URL(process.env.NEXT_PUBLIC_SITE_URL??"");
    const supported=configured.protocol==="https:"||(configured.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(configured.hostname));
    return supported&&!configured.username&&!configured.password&&origin===configured.origin;
  }catch{return false;}
}
const submissionColumns="id,student_id,track,stage,title,observation,reasoning,reconsideration,created_at";
const reviewColumns="evidence_id,reviewer_id,outcome,feedback,reviewed_at";
export async function GET(request:Request){
  try{
    const db=await createSupabaseServerClient();
    const {data:{user},error}=await db.auth.getUser();
    if(error||!user)return reply({error:"Authentication required."},401);
    const query=parseEvidencePage(new URL(request.url).searchParams);
    if(!query)return reply({error:"Invalid evidence page."},400);
    const admin=await db.rpc("is_aff_admin");
    const canReview=!admin.error&&admin.data===true;
    if(query.scope==="review"&&!canReview)return reply({error:"Active AFF administrator authorization required."},403);
    const start=query.page*evidencePageSize;
    const base=db.from("aff_int_evidence_submissions").select(submissionColumns);
    const rows=await (query.scope==="mine"?base.eq("student_id",user.id):base.neq("student_id",user.id)).order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+evidencePageSize);
    if(rows.error||!rows.data)return reply({error:"Evidence records are unavailable."},503);
    const entries=(rows.data as EvidenceSubmission[]).slice(0,evidencePageSize);
    const reviews=entries.length?await db.from("aff_int_evidence_reviews").select(reviewColumns).in("evidence_id",entries.map(row=>row.id)):{data:[],error:null};
    if(reviews.error||!reviews.data)return reply({error:"Review records are unavailable."},503);
    const byId=new Map((reviews.data as EvidenceReview[]).map(row=>[row.evidence_id,row]));
    return reply({scope:query.scope,page:query.page,entries:entries.map(row=>({...row,review:byId.get(row.id)??null})),hasMore:rows.data.length>evidencePageSize&&query.page<maxEvidencePage,canReview});
  }catch{return reply({error:"Academic evidence service unavailable."},503);}
}
export async function POST(request:Request){
  try{
    const db=await createSupabaseServerClient();
    const {data:{user},error}=await db.auth.getUser();
    if(error||!user)return reply({error:"Authentication required."},401);
    const origin=request.headers.get("origin");
    if(origin&&!isEvidenceOriginAllowed(request,origin))return reply({error:"Invalid request origin."},403);
    if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({error:"JSON request required."},415);
    if(Number(request.headers.get("content-length"))>40000)return reply({error:"Evidence request too large."},413);
    const raw=await request.text();
    if(raw.length>40000)return reply({error:"Evidence request too large."},413);
    let body:unknown;
    try{body=JSON.parse(raw);}catch{return reply({error:"Malformed request."},400);}
    const parsed=validateEvidenceAction(body);
    if(!parsed.ok)return reply({error:parsed.error},400);
    if(parsed.value.action==="submit"){
      const result=await db.from("aff_int_evidence_submissions").insert(parsed.value.data).select("id").single();
      if(result.error||!result.data)return reply({error:"Submission could not be confirmed. Refresh your records before retrying."},503);
      return reply({id:result.data.id},201);
    }
    const admin=await db.rpc("is_aff_admin");
    if(admin.error||admin.data!==true)return reply({error:"Active AFF administrator authorization required."},403);
    const result=await db.from("aff_int_evidence_reviews").insert(parsed.value.data).select("evidence_id").single();
    if(result.error?.code==="23505")return reply({error:"This submission already has feedback. Refresh the review desk."},409);
    if(result.error?.code==="42501"||result.error?.code==="23503")return reply({error:"Review not permitted for this submission."},403);
    if(result.error||!result.data)return reply({error:"Feedback could not be confirmed. Refresh the review desk before retrying."},503);
    return reply({id:result.data.evidence_id},201);
  }catch{return reply({error:"Academic evidence service unavailable."},503);}
}
