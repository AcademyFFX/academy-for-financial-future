"use client";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useEffect,useState} from "react";
import {PageHeader} from "@/components/page-header";
import {Section,SectionInner} from "@/components/section";
import {intelligenceTracks,findIntelligenceTrack,trackFromSearch,type IntelligenceTrackId,type IntelligenceStage} from "@/lib/intelligence-pathway";
import {evidenceStages,findEvidenceStage,findReviewOutcome,reviewOutcomes,validateEvidenceAction,type EvidenceEntry,type EvidenceScope,type EvidenceSnapshot,type ReviewOutcome} from "@/lib/academic-evidence";

const fieldClass="w-full border border-gold-500/30 bg-navy-950 p-3 text-sm text-white";
const buttonClass="border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-300 disabled:opacity-50";
const initialFields={title:"",observation:"",reasoning:"",reconsideration:""};
async function saveEvidence(payload:unknown){
  const response=await fetch("/api/academic-evidence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
  const result=await response.json().catch(()=>null);
  if(!response.ok||typeof result?.id!=="string")throw new Error(typeof result?.error==="string"?result.error:"Save could not be confirmed. Refresh before retrying.");
  return result.id as string;
}
function dateLabel(value:string){const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"Date unavailable";}

export default function AcademicEvidencePage(){
  const search=useSearchParams();
  const initialTrack=trackFromSearch(search.toString())?.id;
  const initialStage=findEvidenceStage(search.get("stage"))?.id;
  return <EvidenceWorkspace key={(initialTrack??"none")+":"+(initialStage??"none")} initialTrack={initialTrack} initialStage={initialStage}/>;
}
function EvidenceWorkspace({initialTrack,initialStage}:{initialTrack?:IntelligenceTrackId;initialStage?:IntelligenceStage}){
  const [track,setTrack]=useState<IntelligenceTrackId>(initialTrack??"market-structure");
  const [stage,setStage]=useState<IntelligenceStage>(initialStage??"voice");
  const [fields,setFields]=useState(initialFields);
  const [consent,setConsent]=useState(false);
  const [scope,setScope]=useState<EvidenceScope>("mine");
  const [page,setPage]=useState(0);
  const [revision,setRevision]=useState(0);
  const [snapshot,setSnapshot]=useState<EvidenceSnapshot|null>(null);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const [canReview,setCanReview]=useState(false);
  const [submitOpen,setSubmitOpen]=useState(Boolean(initialTrack||initialStage));
  useEffect(()=>{
    const controller=new AbortController();let active=true;
    async function load(){
      try{
        const response=await fetch("/api/academic-evidence?scope="+scope+"&page="+page,{cache:"no-store",signal:controller.signal});
        const data=await response.json().catch(()=>null);
        if(!response.ok||!data||data.scope!==scope||data.page!==page||!Array.isArray(data.entries)){
          if(active){setError(typeof data?.error==="string"?data.error:"Evidence records unavailable.");if(response.status===403||response.status===401)setCanReview(false);}return;
        }
        if(active){setSnapshot(data as EvidenceSnapshot);setCanReview(data.canReview===true);}
      }catch{if(active&&!controller.signal.aborted)setError("Evidence records unavailable. Refresh to try again.");}
    }
    void load();return()=>{active=false;controller.abort();};
  },[scope,page,revision]);
  const current=snapshot?.scope===scope&&snapshot.page===page?snapshot:null;
  const chosenStage=findEvidenceStage(stage)??evidenceStages[0];
  function refresh(){setSnapshot(null);setError("");setRevision(n=>n+1);}
  function switchScope(next:EvidenceScope){if(scope===next)return;setSnapshot(null);setError("");setMessage("");setScope(next);setPage(0);}
  async function submit(event:React.FormEvent){
    event.preventDefault();
    if(saving||!consent)return;
    const payload={action:"submit",track,stage,...fields};
    const check=validateEvidenceAction(payload);
    if(!check.ok){setMessage(check.error);return;}
    setSaving(true);setMessage("");
    try{await saveEvidence(payload);setFields(initialFields);setConsent(false);setSubmitOpen(false);setPage(0);setScope("mine");refresh();setMessage("Evidence submitted privately for formative instructor feedback.");}
    catch(error){setMessage(error instanceof Error?error.message:"Save could not be confirmed. Refresh before retrying.");}
    finally{setSaving(false);}
  }
  return <>
    <PageHeader eyebrow="AFF Intelligent Learning & Trading Laboratory" title="Academic evidence and instructor feedback" text="Submit your own reasoning for formative human feedback. This journal does not award grades, credits, certification or mastery."/>
    <Section><SectionInner className="grid gap-6">
      <div className="terminal-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <Link className="font-semibold text-gold-300" href="/ai-center#intelligence-pathway">Return to guided academic pathways</Link>
        <button type="button" className={buttonClass} onClick={refresh}>Refresh records</button>
      </div>
      <div className="flex flex-wrap gap-3" aria-label="Evidence views">
        <button type="button" className={buttonClass} aria-pressed={scope==="mine"} onClick={()=>switchScope("mine")}>My evidence</button>
        {canReview?<button type="button" className={buttonClass} aria-pressed={scope==="review"} onClick={()=>switchScope("review")}>Authorized instructor review desk</button>:null}
      </div>
      <p aria-live="polite" className="text-sm text-ink/72">{message||error||(!current?"Loading evidence…":"")}</p>
      {scope==="mine"&&current?<section className="terminal-panel grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold text-white">Submit your learning evidence</h2><button type="button" className={buttonClass} onClick={()=>setSubmitOpen(v=>!v)} aria-expanded={submitOpen}>{submitOpen?"Hide form":"Prepare evidence"}</button></div>
        {submitOpen?<form onSubmit={submit} className="grid gap-4">
          <p className="text-sm leading-6 text-ink/72">Write or paste your own selected observations, explanations and reflection. Evidence is self-reported: no voice recording, chart file or private source record is automatically copied. Authorized AFF administrators can read this submission. Do not include passwords, account identifiers or confidential financial information.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-sm text-ink/80">Topic<select className={fieldClass} value={track} onChange={e=>{const item=findIntelligenceTrack(e.target.value);if(item)setTrack(item.id);}}>{intelligenceTracks.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            <label className="grid gap-1 text-sm text-ink/80">Learning tool<select className={fieldClass} value={stage} onChange={e=>{const item=findEvidenceStage(e.target.value);if(item)setStage(item.id);}}>{evidenceStages.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          </div>
          <label className="grid gap-1 text-sm text-ink/80">Submission title<input className={fieldClass} value={fields.title} onChange={e=>setFields(v=>({...v,title:e.target.value}))} minLength={3} maxLength={120} required/></label>
          {(["observation","reasoning","reconsideration"] as const).map((key,i)=><label key={key} className="grid gap-1 text-sm text-ink/80">{chosenStage.fields[i]}<textarea className={fieldClass} rows={4} minLength={12} maxLength={2000} required value={fields[key]} onChange={e=>setFields(v=>({...v,[key]:e.target.value}))}/><span className="text-xs text-ink/65">{fields[key].length}/2000 characters</span></label>)}
          <label className="flex items-start gap-2 text-sm text-ink/80"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required className="mt-1 accent-yellow-500"/>I choose to share this private, self-reported academic evidence with an authorized AFF administrator. The submission cannot be edited after saving; I can submit a new version if needed.</label>
          <button type="submit" className="bg-gold-500 px-4 py-3 font-bold text-navy-950 disabled:opacity-50" disabled={!consent||saving}>{saving?"Submitting…":"Submit for formative review"}</button>
        </form>:null}
      </section>:null}
      <section className="terminal-panel grid gap-4 p-5">
        <div><h2 className="text-xl font-semibold text-white">{scope==="mine"?"My submitted evidence":"Instructor review desk"}</h2><p className="mt-2 text-sm text-ink/72">{scope==="mine"?"Only your own submissions and their associated human feedback appear in this view.":"Authorized review of other accounts’ submitted evidence. Records are identified by account reference; no names, source histories or private assets are copied. A review is final for this submission; ask for a new submission if revisions are needed."}</p></div>
        {current?<>
          {current.entries.length===0?<p className="text-sm text-ink/70">No records found on this page.</p>:null}
          {current.entries.map(entry=><EvidenceCard key={entry.id} entry={entry} allowReview={scope==="review"&&current.canReview} refresh={refresh}/>)}
          <div className="flex items-center justify-between gap-3"><button type="button" className={buttonClass} disabled={page===0} onClick={()=>{setSnapshot(null);setError("");setPage(p=>Math.max(0,p-1));}}>Previous</button><span className="text-sm text-ink/72">Page {page+1}</span><button type="button" className={buttonClass} disabled={!current.hasMore} onClick={()=>{setSnapshot(null);setError("");setPage(p=>p+1);}}>Next</button></div>
        </>:<p className="text-sm text-ink/72">{error?"Records unavailable — no count or review status inferred.":"Loading…"}</p>}
      </section>
    </SectionInner></Section>
  </>;
}
function EvidenceCard({entry,allowReview,refresh}:{entry:EvidenceEntry;allowReview:boolean;refresh:()=>void}){
  const topic=findIntelligenceTrack(entry.track);
  const [outcome,setOutcome]=useState<ReviewOutcome| "">("");
  const [feedback,setFeedback]=useState("");
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  async function review(event:React.FormEvent){
    event.preventDefault();if(saving||entry.review||!allowReview)return;
    const payload={action:"review",evidence_id:entry.id,outcome,feedback};
    const check=validateEvidenceAction(payload);
    if(!check.ok){setMessage(check.error);return;}
    setSaving(true);setMessage("");
    try{await saveEvidence(payload);refresh();}
    catch(error){setMessage(error instanceof Error?error.message:"Feedback could not be confirmed. Refresh before retrying.");}
    finally{setSaving(false);}
  }
  return <article className="grid gap-3 border border-gold-500/20 bg-navy-950 p-4">
    <div><p className="text-xs text-gold-300">{topic?.title??"Topic unavailable"} · {findEvidenceStage(entry.stage)?.label??"Tool unavailable"}</p><h3 className="mt-1 text-lg font-semibold text-white break-words">{entry.title}</h3><p className="text-xs text-ink/70">Submitted {dateLabel(entry.created_at)} · Self-reported evidence</p>{allowReview?<p className="mt-1 break-all text-xs text-ink/70">Account reference: {entry.student_id}</p>:null}</div>
    {(["observation","reasoning","reconsideration"] as const).map(key=><div key={key}><span className="text-xs font-semibold uppercase text-gold-300">{key}</span><p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink/80">{entry[key]}</p></div>)}
    {entry.review?<div className="grid gap-2 border-t border-gold-500/20 pt-4"><p className="text-sm font-semibold text-white">Instructor feedback · {findReviewOutcome(entry.review.outcome)?.label??"Outcome unavailable"}</p><p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink/80">{entry.review.feedback}</p><p className="text-xs text-ink/70">Recorded {dateLabel(entry.review.reviewed_at)} · Formative feedback only</p></div>:<p className="text-sm font-semibold text-gold-300">Awaiting human feedback</p>}
    {allowReview&&!entry.review?<form className="grid gap-3 border-t border-gold-500/20 pt-4" onSubmit={review}>
      <label className="grid gap-1 text-sm text-ink/80">Formative assessment<select className={fieldClass} value={outcome} onChange={e=>{const item=findReviewOutcome(e.target.value);setOutcome(item?.id??"");}} required><option value="">Choose an outcome</option>{reviewOutcomes.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label className="grid gap-1 text-sm text-ink/80">Specific feedback and suggested next steps<textarea className={fieldClass} value={feedback} onChange={e=>setFeedback(e.target.value)} minLength={12} maxLength={2000} rows={4} required/></label>
      <p className="text-xs text-ink/70">Feedback is attributed to the authenticated reviewer and cannot be edited by this workflow. It is not an official grade or certification decision.</p>
      {message?<p role="alert" className="text-sm text-gold-300">{message}</p>:null}
      <button type="submit" className={buttonClass} disabled={saving||!outcome}>{saving?"Recording…":"Record human feedback"}</button>
    </form>:null}
  </article>;
}
