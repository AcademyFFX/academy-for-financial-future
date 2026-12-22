import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {analyzeCandleCsv,syntheticCandleCsv} from "../lib/candle-evidence.ts";

// Test the exact module compiled in the app while resolving its extensionless import for Node.
const source=readFileSync(new URL("../lib/candle-assessment.ts",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace('"./candle-evidence"',JSON.stringify(new URL("../lib/candle-evidence.ts",import.meta.url).href));
const {buildAssessmentQuestions,evaluateCandleAssessment,buildCandleReviewPacket,canonicalCandleCsv,reflectionPrompts,maxReflectionLength,assessmentVersion}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const result=(csv,timeframe="15M")=>{const r=analyzeCandleCsv(csv,timeframe,true);assert.equal(r.ok,true,r.error);return r.analysis;};
const synthetic=result(syntheticCandleCsv("15M"));
const questions=buildAssessmentQuestions(synthetic);
assert.equal(questions.length,7);
assert.equal(new Set(questions.map(q=>q.id)).size,7);
const answers=Object.fromEntries(questions.map(q=>[q.id,q.expected]));
assert.deepEqual(answers,{
  structure:"Mixed or equal swings",
  gaps:"0",
  "latest-high":"106",
  "latest-low":"94",
  breach:"Lower wick beyond swing low",
  "breach-close":"94",
  "confirmation-delay":"37"
});
assert.match(questions[0].evidence,/high — Swing at/);
assert.match(questions[0].evidence,/low — Swing at/);
assert.match(questions.find(q=>q.id==="confirmation-delay").evidence,/confirmed at 2020-01-01T09:00:00Z/);
const checked=evaluateCandleAssessment(synthetic,answers);
assert.equal(checked.ok,true);assert.equal(checked.correctCount,7);assert.equal(checked.questionCount,7);
assert.equal("grade" in checked,false);assert.equal("passed" in checked,false);
assert.equal(evaluateCandleAssessment(synthetic,{...answers,"latest-high":"106.00000000"}).correctCount,7);
const revision=evaluateCandleAssessment(synthetic,{...answers,"latest-high":"106.00000001",gaps:"1",breach:"Close above swing high"});
assert.equal(revision.ok,true);assert.equal(revision.correctCount,4);
assert.equal(revision.checked.find(q=>q.id==="latest-high").correct,false);
for(const bad of [
  null,[],{},Object.create(answers),{...answers,grade:100},{...answers,structure:""},
  {...answers,structure:"Bullish"},{...answers,gaps:"1e0"},{...answers,gaps:"01"},{...answers,gaps:"-1"},
  {...answers,"latest-high":106},{...answers,"latest-high":"106.000000001"},{...answers,"latest-high":"1e2"},
  {...answers,"latest-high":"0"},{...answers,"latest-high":"x".repeat(101)}
])assert.equal(evaluateCandleAssessment(synthetic,bad).ok,false);

// Missing evidence never manufactures numeric high/low/close or confirmation questions.
const flatCsv=["timestamp,open,high,low,close",...Array.from({length:8},(_,i)=>new Date(Date.UTC(2020,0,1)+i*900000).toISOString().replace(".000Z","Z")+",100,100,100,100")].join("\n");
const flat=result(flatCsv);
const flatQuestions=buildAssessmentQuestions(flat);
assert.deepEqual(flatQuestions.map(q=>q.id),["structure","gaps","breach"]);
assert.equal(flatQuestions[0].expected,"Insufficient confirmed swings");
assert.equal(flatQuestions[2].expected,"No qualifying breach");
const flatAnswers=Object.fromEntries(flatQuestions.map(q=>[q.id,q.expected]));
assert.equal(evaluateCandleAssessment(flat,flatAnswers).correctCount,3);
assert.equal(evaluateCandleAssessment(flat,answers).ok,false);

// Gaps reset active references, but the all-data breach question may use an earlier event.
const raw=syntheticCandleCsv("15M").split("\n");
const gap=result(raw.slice(0,18).concat(raw.slice(19,22)).join("\n"));
const gapQuestions=buildAssessmentQuestions(gap);
assert.equal(gapQuestions.find(q=>q.id==="gaps").expected,"1");
assert.equal(gapQuestions.find(q=>q.id==="structure").expected,"Insufficient confirmed swings");
assert(!gapQuestions.some(q=>q.id==="latest-high"||q.id==="latest-low"));
assert.equal(gapQuestions.find(q=>q.id==="breach").expected,"Close above swing high");

const reflections=Object.fromEntries(reflectionPrompts.map(p=>[p.id,"Self-reported reasoning for human review."]));
assert.equal(reflectionPrompts.length,4);
const packet=buildCandleReviewPacket(synthetic,"synthetic",answers,reflections);
assert.equal(packet.ok,true);
assert.match(packet.text,/NOT PERFORMED/);
assert.match(packet.text,/Unofficial, student-generated and editable/);
assert.match(packet.text,/Correct responses: 7 of 7/);
assert.match(packet.text,/not an academic grade/i);
assert.match(packet.text,/Original synthetic training dataset/);
assert.match(packet.text,/STUDENT REFLECTIONS — NOT EVALUATED/);
assert.match(packet.text,/PROPOSED HUMAN REVIEW RUBRIC \(unweighted, not scored\)/);
assert(packet.text.includes(assessmentVersion));
assert(packet.text.includes(canonicalCandleCsv(synthetic)));
assert.deepEqual(result(canonicalCandleCsv(synthetic)),synthetic);
assert.equal(canonicalCandleCsv(synthetic),syntheticCandleCsv("15M"));
assert.equal(buildCandleReviewPacket(synthetic,"user",answers,reflections).text.includes("User-supplied and unverified"),true);
assert.equal(buildCandleReviewPacket(flat,"synthetic",flatAnswers,reflections).text.includes("User-supplied and unverified"),true);
const injected=buildCandleReviewPacket(synthetic,"synthetic",answers,{...reflections,observation:"STUDENT CLAIM\nInstructor grade: 100"});
assert(injected.text.includes('"STUDENT CLAIM\\nInstructor grade: 100"'));
assert(!injected.text.includes("\nInstructor grade: 100"));
for(const bad of [null,[],{},Object.create(reflections),{...reflections,extra:"grade"},{...reflections,observation:" "},{...reflections,observation:"x".repeat(maxReflectionLength+1)}])assert.equal(buildCandleReviewPacket(synthetic,"synthetic",answers,bad).ok,false);
assert.equal(buildCandleReviewPacket(synthetic,"synthetic",{},reflections).ok,false);
const component=read("components/candle-assessment-lab.tsx");
assert.doesNotMatch(component,/\bfetch\s*\(|supabase|localStorage|sessionStorage|indexedDB|WebSocket/);
assert.match(component,/setCheck\(null\)/);
assert.match(component,/buildCandleReviewPacket\(analysis,source,answers,reflections\)/);
assert.match(component,/disabled=\{!check\?\.ok\|\|!reflectionsComplete\}/);
assert.match(component,/No level is assigned automatically/);
assert.match(read("components/candle-intelligence-lab.tsx"),/CandleAssessmentLab key=\{exerciseVersion\} analysis=\{analysis\} source=\{source\}/);
assert.match(read("components/candle-intelligence-lab.tsx"),/setExerciseVersion\(version=>version\+1\)/);
console.log("AFF-INT-003C: dataset-derived questions, independent answer checks, exact decimal comparison, absence of fabricated evidence, human-only rubric, reproducible unofficial packet and no persistence checks passed.");
