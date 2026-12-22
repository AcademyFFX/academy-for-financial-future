"use client";

import { useEffect, useRef, useState } from "react";
import { chartAnalysisSections, chartEvidenceFileKind, chartTimeframes, maxChartEvidenceEntries, type ChartEvidenceEntry, type ChartEvidencePacket, type ChartEvidenceLocation } from "@/lib/chart-analyst";

const inputClass="w-full border border-gold-500/24 bg-navy-950 px-3 py-2 text-white outline-none focus:border-gold-400 disabled:opacity-60";
type Marker={x:number;y:number;label:number};
export function EvidenceImage({src,localFile,alt,markers,onMark}:{src?:string;localFile?:File;alt:string;markers:Marker[];onMark?:(x:number,y:number)=>void}){
  const imageRef=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    const image=imageRef.current;
    if(!image||!localFile)return;
    const url=URL.createObjectURL(localFile);
    image.src=url;
    return ()=>{image.removeAttribute("src");URL.revokeObjectURL(url);};
  },[localFile]);
  return <div className="max-w-full overflow-auto text-center">
    <div className="relative inline-block max-w-full align-top">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={imageRef} className="block h-auto max-h-[480px] max-w-full" src={src} alt={alt} onClick={onMark ? event=>{
        const bounds=event.currentTarget.getBoundingClientRect();
        if(bounds.width<=0||bounds.height<=0)return;
        const x=Math.min(10000,Math.max(0,Math.round(10000*(event.clientX-bounds.left)/bounds.width)));
        const y=Math.min(10000,Math.max(0,Math.round(10000*(event.clientY-bounds.top)/bounds.height)));
        onMark(x,y);
      }:undefined}/>
      {markers.map((marker,index)=><span key={index} className="pointer-events-none absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-navy-950 bg-gold-400 text-xs font-bold text-navy-950 shadow" style={{left:marker.x/100+"%",top:marker.y/100+"%"}}>{marker.label}</span>)}
    </div>
  </div>;
}
export function EvidenceLocationText({location}:{location:ChartEvidenceLocation}){
  return <span>{location.kind==="image"?"Image position: "+(location.x/100).toFixed(2)+"% from left, "+(location.y/100).toFixed(2)+"% from top":"PDF page "+location.page+" (student-reported)"}</span>;
}
export function ChartEvidenceEditor({file,value,onChange,disabled}:{file:File;value:ChartEvidencePacket;onChange:(value:ChartEvidencePacket)=>void;disabled:boolean}){
  const kind=chartEvidenceFileKind(file.name);
  const [x,setX]=useState("50");
  const [y,setY]=useState("50");
  const [page,setPage]=useState("1");
  const [error,setError]=useState("");
  const markers=value.entries.flatMap((item,index)=>item.location.kind==="image"?[{x:item.location.x,y:item.location.y,label:index+1}]:[]);
  function append(){
    if(disabled||value.entries.length>=maxChartEvidenceEntries)return;
    let location:ChartEvidenceLocation;
    if(kind==="image"){
      const px=Number(x),py=Number(y);
      if(!x.trim()||!y.trim()||!Number.isFinite(px)||!Number.isFinite(py)||px<0||px>100||py<0||py>100){setError("Enter image percentages from 0 to 100.");return;}
      location={kind:"image",x:Math.round(px*100),y:Math.round(py*100)};
    }else if(kind==="pdf"){
      const p=Number(page);
      if(!Number.isInteger(p)||p<1||p>500){setError("Enter a PDF page from 1 to 500.");return;}
      location={kind:"pdf",page:p};
    }else return;
    setError("");
    onChange({...value,entries:[...value.entries,{section:"Market Structure",location,observation:"",interpretation:"",counterEvidence:""}]});
  }
  function update(index:number,patch:Partial<ChartEvidenceEntry>){
    onChange({...value,entries:value.entries.map((item,i)=>i===index?{...item,...patch}:item)});
  }
  if(!kind)return null;
  return <fieldset disabled={disabled} className="grid gap-4 border border-gold-500/24 bg-navy-950 p-4">
    <legend className="px-1 text-lg font-semibold text-white">Chart evidence worksheet (optional)</legend>
    <p className="text-sm leading-6 text-ink/70">Mark a visible chart location or identify a PDF page. Separate what you see from your interpretation and what would contradict it. These are student observations, not verified AI findings. Selecting a different file clears the worksheet.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm text-ink/75">Instrument (student-reported)<input className={inputClass} maxLength={30} value={value.instrument} onChange={event=>onChange({...value,instrument:event.target.value})} placeholder="EUR/USD"/></label>
      <label className="grid gap-1 text-sm text-ink/75">Timeframe (student-reported)<select className={inputClass} value={value.timeframe} onChange={event=>onChange({...value,timeframe:event.target.value})}><option value="">Select timeframe</option>{chartTimeframes.map(item=><option key={item}>{item}</option>)}</select></label>
    </div>
    {kind==="image"?<>
      <EvidenceImage localFile={file} alt="Local preview of selected chart" markers={markers} onMark={disabled?undefined:(mx,my)=>{setX((mx/100).toFixed(2));setY((my/100).toFixed(2));}}/>
      <p className="text-xs leading-5 text-ink/65">Tap the image to select a location, or enter percentages manually. Add the selected point below.</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-sm text-ink/75">From left (%)<input className={inputClass} inputMode="decimal" value={x} onChange={event=>setX(event.target.value)}/></label>
        <label className="grid gap-1 text-sm text-ink/75">From top (%)<input className={inputClass} inputMode="decimal" value={y} onChange={event=>setY(event.target.value)}/></label>
      </div>
    </>:<label className="grid gap-1 text-sm text-ink/75">PDF page number (not automatically verified)<input className={inputClass} inputMode="numeric" value={page} onChange={event=>setPage(event.target.value)}/></label>}
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={append} disabled={value.entries.length>=maxChartEvidenceEntries} className="border border-gold-500/45 px-4 py-2 text-sm font-bold text-gold-300 disabled:opacity-60">Add evidence point</button>
      <span className="text-sm text-ink/65">{value.entries.length} / {maxChartEvidenceEntries} points added</span>
      <button type="button" className="text-sm text-gold-300 underline" onClick={()=>{onChange({instrument:"",timeframe:"",entries:[]});setError("");}}>Clear worksheet</button>
    </div>
    {error?<p role="alert" className="text-sm text-red-300">{error}</p>:null}
    {value.entries.map((item,index)=><div key={index} className="grid gap-3 border border-gold-500/20 bg-navy-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-white">Point {index+1}</p><button type="button" className="text-sm text-gold-300 underline" onClick={()=>onChange({...value,entries:value.entries.filter((_,i)=>i!==index)})}>Remove point {index+1}</button></div>
      <p className="text-xs text-ink/65"><EvidenceLocationText location={item.location}/></p>
      <label className="grid gap-1 text-sm text-ink/75">Evidence category<select className={inputClass} value={item.section} onChange={event=>update(index,{section:event.target.value})}>{chartAnalysisSections.map(section=><option key={section}>{section}</option>)}</select></label>
      {(["observation","interpretation","counterEvidence"] as const).map(key=><label className="grid gap-1 text-sm text-ink/75" key={key}>{key==="observation"?"Observed evidence":key==="interpretation"?"Your interpretation":"Contradicting or missing evidence"}<textarea className={inputClass+" min-h-20"} maxLength={400} value={item[key]} onChange={event=>update(index,{[key]:event.target.value})}/></label>)}
    </div>)}
  </fieldset>;
}
