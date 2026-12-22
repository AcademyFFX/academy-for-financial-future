import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const file=path=>new URL("../"+path,import.meta.url).href;
const dataUrl=js=>"data:text/javascript;base64,"+Buffer.from(js).toString("base64");
const compile=(path,aliases)=>dataUrl(Object.entries(aliases).reduce((js,[alias,target])=>js.replaceAll(JSON.stringify(alias),JSON.stringify(target)),ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText));
const evidenceUrl=compile("lib/academic-evidence.ts",{"@/lib/intelligence-pathway":file("lib/intelligence-pathway.ts")});
const {validateEvidenceAction,evidenceHref,parseEvidencePage}=await import(evidenceUrl);
const id="10000000-0000-4000-8000-000000000001";
const owner="10000000-0000-4000-8000-000000000002";
const submit={action:"submit",track:"market-structure",stage:"voice",title:"Practice evidence",observation:"A visible sequence of swings.",reasoning:"The timeframe context matters.",reconsideration:"Further closed candles may revise reasoning."};
const review={action:"review",evidence_id:id,outcome:"developing",feedback:"Explain the timeframe evidence and uncertainty."};
assert(validateEvidenceAction(submit).ok);
assert(validateEvidenceAction(review).ok);
for(const track of ["market-structure","liquidity-sweep","risk-mathematics"])for(const stage of ["voice","chart","floor"]){
  assert(validateEvidenceAction({...submit,track,stage}).ok);
  assert.equal(evidenceHref(track,stage),"/academic-evidence?track="+track+"&stage="+stage);
}
for(const bad of [null,[],{}, {...submit,student_id:owner},{...submit,created_at:"fake"},{...submit,grade:99},{...submit,track:"../admin"},{...submit,stage:"admin"},{...submit,title:"  "},{...submit,observation:"x".repeat(2001)},{...submit,reasoning:"\u0000hidden text here"},{...submit,reconsideration:"\n".repeat(20)},{...review,reviewer_id:owner},{...review,reviewed_at:"fake"},{...review,outcome:"passed"},{...review,evidence_id:"bad"},{...review,feedback:"short"}])assert(!validateEvidenceAction(bad).ok);
assert.deepEqual(parseEvidencePage(new URLSearchParams()),{scope:"mine",page:0});
assert.deepEqual(parseEvidencePage(new URLSearchParams("scope=review&page=2")),{scope:"review",page:2});
for(const query of ["scope=all","scope=admin","page=-1","page=1.1","page=1001","page=01","page=NaN"])assert.equal(parseEvidencePage(new URLSearchParams(query)),null);
assert.equal(evidenceHref("../admin","../bad"),"/academic-evidence");
const nextMock=dataUrl("export const NextResponse={json:(body,options)=>new Response(JSON.stringify(body),{status:options.status,headers:options.headers})};");
const dbMock=dataUrl("export const createSupabaseServerClient=()=>globalThis.__affEvidenceDb;");
const {GET,POST}=await import(compile("app/api/academic-evidence/route.ts",{"next/server":nextMock,"@/lib/supabase-server":dbMock,"@/lib/academic-evidence":evidenceUrl}));
const {action:_,...submissionFields}=submit;
const row={id,student_id:owner,created_at:"2026-12-21T20:00:00Z",...submissionFields};
function mock({auth=true,admin=false,submitError=null,reviewError=null,readError=false}={}){
  const trace=[];
  const db={auth:{getUser:async()=>({data:{user:auth?{id:owner}:null},error:null})},rpc:async(name)=>{trace.push(["rpc",name]);return {data:admin,error:null};},from(table){
    const calls=[];trace.push([table,calls]);
    const q={};
    for(const method of ["select","eq","neq","order","range","in","insert","single"])q[method]=(...args)=>{calls.push([method,...args]);return q;};
    q.then=(resolve,reject)=>{
      const insertion=calls.find(x=>x[0]==="insert");
      const result=insertion?{data:table==="aff_int_evidence_reviews"?{evidence_id:id}:{id},error:table==="aff_int_evidence_reviews"?reviewError:submitError}:table==="aff_int_evidence_submissions"?{data:readError?null:[row],error:readError?{message:"missing"}:null}:{data:[{evidence_id:id,reviewer_id:owner,outcome:"developing",feedback:review.feedback,reviewed_at:row.created_at}],error:null};
      return Promise.resolve(result).then(resolve,reject);
    };
    return q;
  }};
  globalThis.__affEvidenceDb=db;return trace;
}
const url="http://localhost/api/academic-evidence";
const get=query=>GET(new Request(url+(query??"")));
const post=(value,headers={})=>POST(new Request(url,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(value)}));
mock({auth:false});assert.equal((await get()).status,401);assert.equal((await post(submit)).status,401);
let trace=mock();let resp=await get("?scope=mine&student_id=other");assert.equal(resp.status,200);assert.equal(resp.headers.get("Cache-Control"),"private, no-store, max-age=0");assert.equal((await resp.json()).entries[0].review.outcome,"developing");
assert(trace.some(x=>x[0]==="aff_int_evidence_submissions"&&x[1].some(y=>y[0]==="eq"&&y[1]==="student_id"&&y[2]===owner)));
assert(trace.some(x=>x[0]==="aff_int_evidence_reviews"&&x[1].some(y=>y[0]==="in"&&y[1]==="evidence_id"&&y[2][0]===id)));
assert.equal((await get("?scope=review")).status,403);
assert.equal((await post(review)).status,403);
trace=mock({admin:true});resp=await get("?scope=review&page=1");assert.equal(resp.status,200);
assert(trace.some(x=>x[0]==="aff_int_evidence_submissions"&&x[1].some(y=>y[0]==="neq"&&y[1]==="student_id"&&y[2]===owner)));
assert(trace.some(x=>x[0]==="aff_int_evidence_submissions"&&x[1].some(y=>y[0]==="range"&&y[1]===20&&y[2]===40)));
assert.equal((await post(review)).status,201);
assert(trace.some(x=>x[0]==="aff_int_evidence_reviews"&&x[1].some(y=>y[0]==="insert"&&!Object.hasOwn(y[1],"reviewer_id"))));
trace=mock();assert.equal((await post(submit)).status,201);
assert(trace.some(x=>x[0]==="aff_int_evidence_submissions"&&x[1].some(y=>y[0]==="insert"&&!Object.hasOwn(y[1],"student_id"))));
assert.equal((await post({...submit,student_id:owner})).status,400);
assert.equal((await post(submit,{Origin:"https://other.invalid"})).status,403);
const previousSite=process.env.NEXT_PUBLIC_SITE_URL;
try{
  process.env.NEXT_PUBLIC_SITE_URL="https://academy.example.invalid";
  assert.equal((await post(submit,{Origin:"https://academy.example.invalid"})).status,201);
  assert.equal((await post(submit,{Origin:"https://academy.example.invalid.evil.invalid"})).status,403);
  assert.equal((await post(submit,{Origin:"https://other.invalid","X-Forwarded-Host":"other.invalid"})).status,403);
  process.env.NEXT_PUBLIC_SITE_URL="http://untrusted.example.invalid";
  assert.equal((await post(submit,{Origin:"http://untrusted.example.invalid"})).status,403);
}finally{if(previousSite===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=previousSite;}

assert.equal((await post(submit,{"Content-Type":"text/plain"})).status,415);
assert.equal((await post(submit,{"Content-Length":"40001"})).status,413);
mock({admin:true,reviewError:{code:"23505"}});assert.equal((await post(review)).status,409);
mock({admin:true,reviewError:{code:"42501"}});assert.equal((await post(review)).status,403);
mock({readError:true});assert.equal((await get()).status,503);
mock({submitError:{code:"error"}});assert.equal((await post(submit)).status,503);
delete globalThis.__affEvidenceDb;
const route=read("app/api/academic-evidence/route.ts");
assert.doesNotMatch(route,/createSupabaseAdminClient|service_role|\.update\(|\.delete\(|certificate|gradebook/);
assert.match(read("components/intelligence-pathway-ribbon.tsx"),/evidenceHref\(track\?\.id,stage\)/);
assert.match(read("components/intelligence-pathway-hub.tsx"),/evidenceHref\(track\.id\)/);
assert.match(read("app/academic-evidence/page.tsx"),/snapshot\?\.scope===scope&&snapshot\.page===page/);
assert.match(read("app/academic-evidence/page.tsx"),/required className="mt-1 accent-yellow-500"/);
console.log("AFF-INT-005B: evidence validation, authenticated API, owner/reviewer scopes, no-store, denied forgery, duplicate review handling and guided pathway integration checks passed.");
