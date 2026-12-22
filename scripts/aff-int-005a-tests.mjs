import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {intelligenceTracks,findIntelligenceTrack,trackFromSearch,intelligenceLinks,validLessonLink} from "../lib/intelligence-pathway.ts";
import {practiceExercises} from "../lib/socratic-practice.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const file=path=>new URL("../"+path,import.meta.url).href;
const compile=(path,aliases)=>"data:text/javascript;base64,"+Buffer.from(Object.entries(aliases).reduce((js,[alias,target])=>js.replaceAll(JSON.stringify(alias),JSON.stringify(target)),ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText)).toString("base64");
assert.equal(intelligenceTracks.length,3);
for(const track of intelligenceTracks){
  assert.equal(findIntelligenceTrack(track.id),track);
  assert.equal(trackFromSearch("?track="+track.id),track);
  assert(practiceExercises.some(x=>x.id===track.practiceId));
  const links=intelligenceLinks(track);
  assert.equal(links.hub,"/ai-center?track="+track.id+"#intelligence-pathway");
  assert.equal(links.voice,"/voice-coach?track="+track.id+"#guided-practice-title");
  assert.equal(links.chart,"/chart-analyst?track="+track.id+"#"+track.chartAnchor);
  assert.equal(links.floor,"/trading-floor?track="+track.id+"#"+track.floorAnchor);
}
for(const invalid of [null,undefined,{},1,"constructor","../../admin","https://example.org","risk-mathematics&student_id=other","Market-Structure"])assert.equal(findIntelligenceTrack(invalid),null);
assert.equal(trackFromSearch("?track=https%3A%2F%2Fexample.org"),null);
assert.equal(trackFromSearch("?track=market-structure&student_id=other")?.id,"market-structure");
assert(validLessonLink("/student-courses/10/lessons/2"));
for(const href of [null,{}, "https://example.org/student-courses/10/lessons/2","//evil.org","/student-courses/10/lessons/2?x=1","/student-courses/../lessons/2","/student-courses/0/lessons/2","/student-courses/10/lessons/-1","/student-courses/10/lessons/2#secret"])assert(!validLessonLink(href));
const pathwayUrl=compile("lib/voice-coach-pathways.ts",{"@/lib/coach-relevance":file("lib/coach-relevance.ts")});
const {loadIntelligenceSnapshot}=await import(compile("lib/intelligence-progress.ts",{"@/lib/intelligence-pathway":file("lib/intelligence-pathway.ts"),"@/lib/voice-coach-pathways":pathwayUrl}));
const fixture={
  students:[{id:100}],enrollments:[{course_id:10,enrollment_status:"Active"}],
  courses:[{id:10,course_name:"Forex Anatomy",publication_status:"Published"},{id:20,course_name:"Not enrolled",publication_status:"Published"}],
  lessons:[{id:2,course_id:10,lesson_title:"Position sizing and risk",lesson_order:1,publication_status:"Published"},{id:3,course_id:10,lesson_title:"Risk draft",lesson_order:2,publication_status:"Draft"},{id:4,course_id:20,lesson_title:"Risk outside enrollment",lesson_order:1,publication_status:"Published"}],
  lesson_progress:[]
};
function mock(variant="normal"){
  const trace=[];
  const db={from(table){
    const calls=[],q={table,calls};trace.push(q);
    const chain={};
    for(const method of ["select","eq","in","order","limit"])chain[method]=(...args)=>{calls.push([method,...args]);return chain;};
    chain.then=(resolve,reject)=>{
      if(calls.some(x=>x[0]==="select"&&x[2]?.head===true)){
        let result;
        const has=(field,value)=>calls.some(x=>x[0]==="eq"&&x[1]===field&&x[2]===value);
        if(table==="voice_coach_conversations")result=has("role","student")?{count:4,error:null}:{count:0,error:null};
        if(table==="chart_analyst_reports")result=has("dr_moricette_review_mode",true)?{count:1,error:null}:has("analysis_status","legacy_unverified")?{count:null,error:{message:"missing column"}}:{count:2,error:null};
        if(table==="trade_ideas")result={count:7,error:null};
        if(variant==="malformed")result={count:-1,error:null};
        if(variant==="throw")return Promise.reject(new Error("unavailable")).then(resolve,reject);
        return Promise.resolve(result).then(resolve,reject);
      }
      return Promise.resolve({data:fixture[table],error:null}).then(resolve,reject);
    };
    return chain;
  }};
  return {db,trace};
}
const track=findIntelligenceTrack("risk-mathematics"),owner="synthetic-owner";
const {db,trace}=mock();
const snapshot=await loadIntelligenceSnapshot(db,owner,track);
assert.equal(snapshot.track,track.id);
assert.deepEqual(snapshot.counts,{voicePrompts:4,voiceResponses:0,chartChecklists:2,legacyChartReports:null,reviewRequests:1,publishedIdeas:7});
assert.deepEqual(snapshot.curriculum.recommendations.map(x=>x.href),["/student-courses/10/lessons/2"]);
const counts=trace.filter(q=>q.calls.some(x=>x[0]==="select"&&x[2]?.head));
assert.equal(counts.length,6);
for(const q of counts){
  assert(q.calls.some(x=>x[0]==="eq"&&x[1]==="student_id"&&x[2]===owner));
  assert(q.calls.some(x=>x[0]==="select"&&x[1]==="id"&&x[2]?.count==="exact"&&x[2]?.head===true));
}
assert(counts.some(q=>q.table==="trade_ideas"&&q.calls.some(x=>x[0]==="eq"&&x[1]==="status"&&x[2]==="Published")));
assert(trace.some(q=>q.table==="students"&&q.calls.some(x=>x[0]==="eq"&&x[1]==="auth_user_id"&&x[2]===owner)));
assert(trace.every(q=>q.calls.every(x=>x[0]!=="select"||!x[1].includes("*"))));
for(const variant of ["malformed","throw"]){
  const result=await loadIntelligenceSnapshot(mock(variant).db,owner,track);
  assert(Object.values(result.counts).every(x=>x===null));
}
const route=read("app/api/intelligence-pathway/route.ts");
assert.match(route,/db\.auth\.getUser\(\)/);
assert.match(route,/status:401/);
assert.match(route,/status:400/);
assert.match(route,/private, no-store/);
assert.match(route,/loadIntelligenceSnapshot\(db,user\.id,track\)/);
assert.doesNotMatch(route,/searchParams\.get\("student|createSupabaseAdminClient|\.insert\(|\.update\(/);
const hub=read("components/intelligence-pathway-hub.tsx");
assert.match(hub,/snapshot\?\.track===track\.id/);
assert.match(hub,/controller\.abort\(\)/);
assert.match(hub,/cache:"no-store"/);
assert.match(hub,/validLessonLink\(item\.href\)/);
for(const [page,stage] of [["voice-coach","voice"],["chart-analyst","chart"],["trading-floor","floor"]])assert(read("app/"+page+"/page.tsx").includes('<IntelligencePathwayRibbon stage="'+stage+'"'));
const voicePage=read("app/voice-coach/page.tsx");
assert.match(voicePage,/trackFromSearch\(search\.toString\(\)\)\?\.practiceId/);
assert.match(voicePage,/practiceExercises\.some\(item=>item\.id===initialPractice\)/);
for(const [path,id] of [["app/voice-coach/page.tsx","guided-practice-title"],["app/chart-analyst/page.tsx","chart-evidence-intake"],["components/candle-intelligence-lab.tsx","quantitative-candle-lab"],["components/trading-replay-lab.tsx","synthetic-replay-lab"],["components/capital-preservation-lab.tsx","capital-preservation-lab"]])assert(read(path).includes('id="'+id+'"'));
const center=read("app/ai-center/page.tsx");
assert.match(center,/<IntelligencePathwayHub\s*\/>/);
assert.doesNotMatch(center,/studentInsights|adminAnalytics|Weakness Analysis|Progress Prediction|numberValue\(row, \["score"\]\)/);
assert.match(center,/unavailableSources\.includes\(source\)\?"Unavailable"/);
console.log("AFF-INT-005A: three allowlisted pathways, private exact owner counts, genuine-zero vs unavailable states, enrolled/published lesson filtering, fixed links, authentication/no-store, and dashboard integrity checks passed.");
