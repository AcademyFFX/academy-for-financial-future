"use client";

import {useState} from "react";
import type {CandleAnalysis} from "@/lib/candle-evidence";
import {buildAssessmentQuestions,evaluateCandleAssessment,buildCandleReviewPacket,reflectionPrompts,maxReflectionLength,type PracticeCheck,type Reflections} from "@/lib/candle-assessment";

const control="w-full border border-gold-500/25 bg-navy-950 px-3 py-2 text-white outline-none focus:border-gold-400";
const action="border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300 disabled:opacity-50";
const blankReflections=():Reflections=>({observation:"",interpretation:"",invalidation:"",discipline:""});

export function CandleAssessmentLab({analysis,source}:{analysis:CandleAnalysis;source:"synthetic"|"user"}){
  const questions=buildAssessmentQuestions(analysis);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [reflections,setReflections]=useState<Reflections>(blankReflections);
  const [check,setCheck]=useState<PracticeCheck|null>(null);
  const [status,setStatus]=useState("");
  function updateAnswer(id:string,value:string){
    setAnswers(previous=>({...previous,[id]:value}));
    setCheck(null);
    setStatus("");
  }
  function runCheck(){
    setCheck(evaluateCandleAssessment(analysis,answers));
    setStatus("");
  }
  function reset(){
    setAnswers({});setReflections(blankReflections());setCheck(null);setStatus("");
  }
  function download(){
    if(!check?.ok)return;
    const packet=buildCandleReviewPacket(analysis,source,answers,reflections);
    if(!packet.ok){setStatus(packet.error);return;}
    const blob=new Blob([packet.text],{type:"text/plain;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement("a");
    anchor.href=url;anchor.download="AFF-candle-practice-review-UNOFFICIAL.txt";
    document.body.appendChild(anchor);anchor.click();anchor.remove();
    // Allow the browser to start consuming the blob before releasing the URL.
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus("Review packet prepared for local download. It has not been sent to an instructor or saved to the LMS.");
  }
  const responsesComplete=questions.every(q=>Boolean(answers[q.id]?.trim()));
  const reflectionsComplete=reflectionPrompts.every(prompt=>Boolean(reflections[prompt.id].trim()));
  return <section className="grid gap-5 border border-gold-500/30 bg-navy-950 p-4 sm:p-5" aria-label="Evidence-based academic practice">
    <div>
      <h3 className="text-xl font-semibold text-white">Evidence-Based Academic Practice</h3>
      <p className="mt-2 text-sm leading-6 text-ink/70">Use the candles and evidence above as an open-book learning exercise. Objective questions are calculated from the current dataset. Written reasoning is reserved for human review. Nothing here awards official grades, credit, certification or trading advice.</p>
      <p className="mt-2 text-xs text-gold-300">{source==="synthetic"?"Synthetic lesson — not market data":"User-supplied data — source unverified"} · {analysis.timeframe} · {analysis.candles.length} closed rows (self-attested where supplied)</p>
    </div>
    <div className="grid gap-3">
      <h4 className="text-sm font-semibold text-white">Objective evidence check</h4>
      <p className="text-xs text-ink/65">Answer the {questions.length} questions using the observed prices and timestamps. Questions that require a missing reference are omitted; no fabricated data is substituted.</p>
      {questions.map((q,index)=><label className="grid gap-2 border border-gold-500/15 p-3 text-sm text-ink/80" key={q.id}>
        <span>{index+1}. {q.prompt}</span>
        {q.kind==="choice"?<select className={control} value={answers[q.id]??""} onChange={e=>updateAnswer(q.id,e.target.value)}><option value="">Choose an answer</option>{q.options?.map(option=><option key={option} value={option}>{option}</option>)}</select>:
          <input className={control} type="text" inputMode={q.kind==="integer"?"numeric":"decimal"} maxLength={100} value={answers[q.id]??""} onChange={e=>updateAnswer(q.id,e.target.value)} placeholder={q.kind==="integer"?"Whole number":"Exact decimal price"}/>}
      </label>)}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="bg-gold-500 px-4 py-2 text-sm font-bold text-navy-950 disabled:opacity-50" disabled={!responsesComplete} onClick={runCheck}>Check objective answers</button>
        <button type="button" className={action} onClick={reset}>Reset practice</button>
      </div>
      {check&&!check.ok?<p className="text-sm text-red-300" role="alert">{check.error}</p>:null}
      {check?.ok?<div className="grid gap-3 border border-gold-500/25 p-4" aria-live="polite">
        <p className="font-semibold text-white">{check.correctCount} of {check.questionCount} objective responses match the calculation</p>
        <p className="text-xs text-ink/65">Formative check only. This does not establish academic mastery, and it is not a pass, fail or official grade.</p>
        {check.checked.map(item=><div className="border-t border-gold-500/15 pt-3 text-sm" key={item.id}>
          <p className="font-semibold text-white">{item.prompt}</p>
          <p className={item.correct?"mt-1 text-emerald-300":"mt-1 text-amber-300"}>{item.correct?"Matches the calculated reference":"Revisit the evidence"}</p>
          <p className="mt-1 break-words text-ink/80">Your answer: {item.answer}</p>
          <p className="break-words text-ink/80">Calculated reference: {item.expected}</p>
          <p className="mt-1 break-words text-xs leading-5 text-ink/70">{item.evidence}</p>
        </div>)}
      </div>:null}
    </div>
    <div className="grid gap-3">
      <h4 className="text-sm font-semibold text-white">Reasoning for instructor review</h4>
      <p className="text-xs leading-5 text-ink/65">These four reflections are not machine-graded. The proposed rubric is unweighted and is for instructor judgment, not an approved institutional grading standard.</p>
      {reflectionPrompts.map(prompt=><label className="grid gap-2 border border-gold-500/15 p-3 text-sm text-ink/80" key={prompt.id}>
        <span className="font-semibold text-gold-300">{prompt.label}</span>
        <span className="text-xs leading-5">{prompt.prompt}</span>
        <textarea className={control+" min-h-24"} maxLength={maxReflectionLength} value={reflections[prompt.id]} onChange={e=>{setReflections(previous=>({...previous,[prompt.id]:e.target.value}));setStatus("");}}/>
        <span className="text-xs leading-5 text-ink/65">Suggested instructor criterion: {prompt.review}</span>
      </label>)}
      <p className="text-xs text-ink/65">Suggested qualitative levels: Evidence insufficient · Developing · Supported · Well-supported. No level is assigned automatically.</p>
    </div>
    <div className="grid gap-2">
      <p className="text-xs leading-5 text-ink/70">Download an editable, unofficial text packet containing your answers, reflections, calculated references and the full normalized candle dataset. Only share it with an instructor if authorized to share the underlying data. The app does not transmit the packet, authenticate an instructor review, or store the practice. A new calculation or page refresh clears the exercise.</p>
      <button type="button" className={action+" justify-self-start"} disabled={!check?.ok||!reflectionsComplete} onClick={download}>Download unofficial instructor-review packet</button>
      {status?<p className="text-xs text-gold-300" role="status">{status}</p>:null}
    </div>
  </section>;
}
