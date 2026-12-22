"use client";
import Link from "next/link";
import {evidenceHref} from "@/lib/academic-evidence";
import {useEffect,useState} from "react";
import {intelligenceLinks,trackFromSearch,type IntelligenceStage,type IntelligenceTrack} from "@/lib/intelligence-pathway";
export function IntelligencePathwayRibbon({stage}:{stage:IntelligenceStage}){
  const [track,setTrack]=useState<IntelligenceTrack|null>(null);
  useEffect(()=>{setTrack(trackFromSearch(window.location.search));},[]);
  const links=track?intelligenceLinks(track):null;
  const stages:[IntelligenceStage,string][]=[["voice","Voice Coach"],["chart","Chart Analyst"],["floor","Trading Floor"]];
  return <nav aria-label="Academic pathway" className="terminal-panel grid gap-3 p-4 xl:col-span-full">
    <div><Link href={links?.hub??"/ai-center#intelligence-pathway"} className="text-sm font-semibold text-gold-300">Guided academic pathways</Link>{track?<p className="mt-1 text-white">{track.title}</p>:<p className="mt-1 text-sm text-ink/70">Choose a topic to connect explanation, chart evidence and practice.</p>}</div>
    <Link href={evidenceHref(track?.id,stage)} className="w-fit border border-gold-500/30 px-3 py-2 text-sm font-semibold text-gold-300">Submit selected evidence for human review</Link>
    {links?<div className="flex flex-wrap gap-2">{stages.map(([id,label])=>id===stage?<span key={id} aria-current="step" className="border border-gold-400 bg-navy-950 px-3 py-2 text-sm font-semibold text-white">{label}</span>:<Link key={id} href={links[id]} className="border border-gold-500/25 px-3 py-2 text-sm text-gold-300">{label}</Link>)}</div>:null}
  </nav>;
}
