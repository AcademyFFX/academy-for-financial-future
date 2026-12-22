"use client";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {evidenceHref} from "@/lib/academic-evidence";
import {useEffect,useState} from "react";
import {countLabels,findIntelligenceTrack,intelligenceLinks,intelligenceTracks,trackFromSearch,validLessonLink,type IntelligenceSnapshot,type IntelligenceTrackId} from "@/lib/intelligence-pathway";

export function IntelligencePathwayHub(){
  const search=useSearchParams();
  const initialTrack=trackFromSearch(search.toString())?.id??intelligenceTracks[0].id;
  return <PathwayWorkspace key={initialTrack} initialTrack={initialTrack}/>;
}
function PathwayWorkspace({initialTrack}:{initialTrack:IntelligenceTrackId}){
  const [trackId,setTrackId]=useState<IntelligenceTrackId>(initialTrack);
  const [snapshot,setSnapshot]=useState<IntelligenceSnapshot|null>(null);
  const [failure,setFailure]=useState("");
  const [revision,setRevision]=useState(0);
  const track=findIntelligenceTrack(trackId)??intelligenceTracks[0];
  const links=intelligenceLinks(track);
  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    async function load(){
      try{
        const response=await fetch("/api/intelligence-pathway?track="+encodeURIComponent(track.id),{cache:"no-store",signal:controller.signal});
        if(!response.ok)throw new Error("Unavailable");
        const data=await response.json() as IntelligenceSnapshot;
        if(data.track!==track.id||!data.counts||!Array.isArray(data.curriculum?.recommendations)||typeof data.curriculum.context!=="string")throw new Error("Unavailable");
        if(active)setSnapshot(data);
      }catch{if(active&&!controller.signal.aborted)setFailure("Personal records could not be retrieved. Try refreshing.");}
    }
    void load();
    return ()=>{active=false;controller.abort();};
  },[track.id,revision]);
  const current=snapshot?.track===track.id?snapshot:null;
  const steps=[
    {title:"Voice Coach",detail:"Explain and reconsider your reasoning in the guided exercise.",href:links.voice,action:"Practice reasoning"},
    {title:"Chart Analyst",detail:"Distinguish verifiable observations from interpretation.",href:links.chart,action:track.chartLabel},
    {title:"Virtual Trading Floor",detail:"Apply your reasoning in a fictional, non-executing simulation.",href:links.floor,action:track.floorLabel}
  ];
  return <section id="intelligence-pathway" className="terminal-panel grid gap-6 p-5 scroll-mt-24" aria-labelledby="intelligence-pathway-title">
    <div><p className="text-xs uppercase tracking-[.18em] text-gold-300">AFF Intelligent Learning &amp; Trading Laboratory</p><h2 id="intelligence-pathway-title" className="mt-2 text-2xl font-semibold text-white">Guided academic pathways</h2><p className="mt-2 text-sm text-ink/72">Choose a topic, explain it, investigate evidence and apply your reasoning. You can revisit any stage; progression is not an official assessment.</p></div>
    <fieldset className="grid gap-3 md:grid-cols-3">
      <legend className="mb-3 text-sm font-semibold text-white">Choose your learning topic</legend>
      {intelligenceTracks.map(item=><label key={item.id} className={"flex cursor-pointer items-start gap-3 border p-4 "+(track.id===item.id?"border-gold-400 bg-navy-950":"border-gold-500/20")}><input type="radio" name="intelligence-track" checked={track.id===item.id} onChange={()=>{if(item.id===track.id)return;setSnapshot(null);setFailure("");setTrackId(item.id);}} className="mt-1 accent-yellow-500"/><span className="text-sm font-semibold text-white">{item.title}</span></label>)}
    </fieldset>
    <p className="text-sm text-ink/72">{track.description}</p>
    <div className="grid gap-3 md:grid-cols-3">{steps.map((step,index)=><article key={step.title} className="flex flex-col gap-3 border border-gold-500/20 bg-navy-950 p-4"><p className="text-xs text-gold-300">Stage {index+1}</p><h3 className="text-lg font-semibold text-white">{step.title}</h3><p className="flex-1 text-sm text-ink/72">{step.detail}</p><Link href={step.href} className="border border-gold-500/40 px-3 py-2 text-sm font-semibold text-gold-300">{step.action}</Link></article>)}</div>
    <Link href={evidenceHref(track.id)} className="w-fit border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-300">Open academic evidence &amp; instructor feedback</Link>
    <p className="text-xs leading-6 text-ink/65">Only the selected topic travels between tools. Private submissions, transcripts and results are not transferred or automatically submitted.</p>
    <div className="grid gap-3 border-t border-gold-500/20 pt-5">
      <h3 className="text-lg font-semibold text-white">Published lessons in your enrolled courses</h3>
      <p className="text-sm text-ink/72" aria-live="polite">{current?current.curriculum.context:failure||"Checking your accessible curriculum…"}</p>
      {current?.curriculum.recommendations.filter(item=>validLessonLink(item.href)).map(item=><Link key={item.href} href={item.href} className="border border-gold-500/20 bg-navy-950 p-3"><span className="text-xs text-gold-300">{item.courseTitle}</span><span className="block font-semibold text-white">{item.lessonTitle}</span><span className="mt-1 block text-sm text-ink/70">{item.reason}</span></Link>)}
    </div>
    <div className="grid gap-4 border-t border-gold-500/20 pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold text-white">Your personal activity records</h3><p className="mt-1 text-sm text-ink/70">Across all topics, not track-specific. Browser-only exercises and downloads are not counted.</p></div><button type="button" onClick={()=>{setSnapshot(null);setFailure("");setRevision(n=>n+1);}} className="border border-gold-500/40 px-3 py-2 text-sm font-semibold text-gold-300">Refresh records</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{countLabels.map(item=>{
        const count=current?.counts[item.key];
        return <article key={item.key} className="border border-gold-500/20 bg-navy-950 p-4"><p className="text-2xl font-semibold text-white">{current?(typeof count==="number"&&Number.isSafeInteger(count)&&count>=0?count:"Unavailable"):failure?"Unavailable":"Loading…"}</p><p className="mt-1 text-sm font-semibold text-white">{item.label}</p><p className="mt-2 text-xs leading-5 text-ink/70">{item.detail}</p></article>;
      })}</div>
      <p className="text-sm leading-6 text-ink/72">Official mastery, grades and certification require authorized instructor evaluation. No automatic completion or certification is inferred here.</p>
    </div>
  </section>;
}
