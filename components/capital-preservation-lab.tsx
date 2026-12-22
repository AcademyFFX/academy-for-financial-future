"use client";

import {useState} from "react";
import {evaluateRiskSizing,modelLossStreak,buildCapitalPracticeWorksheet,exampleRiskInputs,formatPracticeUnits,formatUsdCents,riskPairs,unitSteps,type RiskInputs,type RiskPair,type DrawdownResult} from "@/lib/capital-preservation";

const control="w-full border border-gold-500/25 bg-navy-950 px-3 py-2 text-white outline-none focus:border-gold-400";
const action="border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300 disabled:opacity-50";
const fields=[{id:"capitalUsd",label:"Fictional starting capital (USD)"},{id:"riskPercent",label:"Per-plan planned-loss budget (%)"},{id:"aggregatePercent",label:"Combined planned-loss cap (%)"},{id:"existingRiskUsd",label:"Existing assumed planned loss (USD)"},{id:"stopPips",label:"Hypothetical stop distance (pips)"},{id:"bufferPips",label:"Extra adverse-move allowance (pips)"},{id:"costPer1000Usd",label:"Assumed round-trip cost per 1,000 units (USD)"}] as const;
type StressResult=Extract<DrawdownResult,{ok:true}>;

function RiskMetric({label,value}:{label:string;value:string}){
  return <div className="border border-gold-500/20 bg-navy-950 p-3"><p className="text-xs text-ink/70">{label}</p><p className="mt-1 break-words text-lg font-semibold text-white">{value}</p></div>;
}
function DrawdownPlot({result}:{result:StressResult}){
  const start=Number(result.startingCents),maxLosses=result.rows.length-1;
  const x=(n:number)=>38+n/maxLosses*466,y=(cents:string)=>16+(1-Number(cents)/start)*164;
  const line=(key:"fixedCents"|"recalculatedCents")=>result.rows.map((row,index)=>(index===0?"M":"L")+x(row.losses)+" "+y(row[key])).join(" ");
  return <figure className="grid gap-2">
    <figcaption className="text-sm font-semibold text-white">Modeled equity after consecutive losses</figcaption>
    <div className="overflow-x-auto border border-gold-500/20 bg-navy-950">
      <svg viewBox="0 0 520 216" className="w-full min-w-[360px]" role="img" aria-label="Two hypothetical remaining-equity paths from the starting balance to the selected loss count; exact amounts appear in the table.">
        {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="38" x2="504" y1={16+f*164} y2={16+f*164} stroke="#30445b" strokeDasharray="3 4"/><text x="33" y={20+f*164} fontSize="10" textAnchor="end" fill="#D4B66E">{Math.round((1-f)*100)}%</text></g>)}
        <path d={line("fixedCents")} fill="none" stroke="#F1A28C" strokeWidth="2.5"/>
        <path d={line("recalculatedCents")} fill="none" stroke="#73D0B4" strokeWidth="2.5"/>
        <text x="38" y="200" fontSize="10" fill="#D4B66E">0 losses</text><text x="504" y="200" textAnchor="end" fontSize="10" fill="#D4B66E">{maxLosses} losses</text>
      </svg>
    </div>
    <div className="flex flex-wrap gap-4 text-xs"><span className="text-[#F1A28C]">Fixed starting budget</span><span className="text-[#73D0B4]">Budget recalculated from remaining equity</span></div>
    <p className="text-xs text-ink/65">Illustrative stress paths, not forecasts, probabilities or recommendations. Vertical axis is remaining percent of original fictional capital.</p>
  </figure>;
}

export function CapitalPreservationLab(){
  const [inputs,setInputs]=useState<RiskInputs>({...exampleRiskInputs});
  const [losses,setLosses]=useState("10");
  const [multiplier,setMultiplier]=useState("1");
  const [reflection,setReflection]=useState("");
  const [status,setStatus]=useState("");
  const sizing=evaluateRiskSizing(inputs);
  const stressInput={capitalUsd:inputs.capitalUsd,riskPercent:inputs.riskPercent,losses,lossMultiplier:multiplier};
  const stress=modelLossStreak(stressInput);
  function patch(key:keyof RiskInputs,value:string){setInputs(prev=>({...prev,[key]:value}));setStatus("");}
  function reset(){setInputs({...exampleRiskInputs});setLosses("10");setMultiplier("1");setReflection("");setStatus("");}
  function download(){
    const packet=buildCapitalPracticeWorksheet(inputs,stressInput,reflection);
    if(!packet.ok){setStatus(packet.error);return;}
    const url=URL.createObjectURL(new Blob([packet.text],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download="AFF-capital-preservation-UNOFFICIAL.txt";
    document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus("Worksheet prepared for local download. Nothing was submitted or saved to the LMS.");
  }
  return <section id="capital-preservation-lab" className="terminal-panel grid gap-5 p-5 scroll-mt-24" aria-label="Fictional capital preservation laboratory">
    <div>
      <h2 className="text-xl font-semibold text-white">Risk Intelligence — The Mathematics of Survival</h2>
      <p className="mt-2 text-sm leading-6 text-ink/70">Use fictional USD amounts only. The exercise separates capital, planned loss, stop distance, unit count and stress outcomes. The default $10,000 / 1% / 20-pip lesson is an illustration, not a recommendation. It does not use the synthetic replay quotes or connect to a broker, actual account or live market feed.</p>
    </div>
    <div className="grid gap-3 border border-gold-500/20 bg-navy-950 p-4">
      <h3 className="font-semibold text-white">Position-sizing practice</h3>
      <p className="text-xs text-ink/65">USD-denominated fictional account. Choose your own instructional limits. The combined cap is a sum of assumed planned losses, not measured portfolio exposure, notional value or a guarantee.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-sm text-ink/80">Illustrative pair<select className={control} value={inputs.pair} onChange={e=>patch("pair",e.target.value as RiskPair)}>{riskPairs.map(pair=><option key={pair}>{pair}</option>)}</select></label>
        {fields.map(f=><label className="grid gap-1 text-sm text-ink/80" key={f.id}>{f.label}<input className={control} type="text" inputMode="decimal" maxLength={30} value={inputs[f.id]} onChange={e=>patch(f.id,e.target.value)}/></label>)}
        {inputs.pair==="USD/JPY"?<label className="grid gap-1 text-sm text-ink/80">Hypothetical JPY per USD conversion<input className={control} type="text" inputMode="decimal" maxLength={30} value={inputs.jpyPerUsd} onChange={e=>patch("jpyPerUsd",e.target.value)}/><span className="text-xs text-ink/60">Fixed classroom assumption, not a market quote.</span></label>:null}
        <label className="grid gap-1 text-sm text-ink/80">Illustrative unit increment<select className={control} value={inputs.increment} onChange={e=>patch("increment",e.target.value)}>{unitSteps.map(step=><option key={step}>{step}</option>)}</select></label>
      </div>
      <p className="text-xs text-ink/65">Rounding method: budget down to whole cents; theoretical units down to chosen increment; combined modeled loss up to cents. Cost is a linear assumed round-trip amount per thousand units. Stops and allowance are in pips.</p>
      {sizing.ok?<div className="grid gap-3" aria-live="polite">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <RiskMetric label="Per-plan budget" value={formatUsdCents(sizing.requestedCents)}/>
          <RiskMetric label="Combined cap" value={formatUsdCents(sizing.aggregateCapCents)}/>
          <RiskMetric label="Headroom before plan" value={formatUsdCents(sizing.headroomCents)}/>
          <RiskMetric label="Usable modeled budget" value={formatUsdCents(sizing.usableCents)}/>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <RiskMetric label="Hypothetical base units" value={formatPracticeUnits(sizing.units)}/>
          <RiskMetric label="100,000-unit lot equivalents" value={sizing.equivalentLots}/>
          <RiskMetric label="Stop-only assumed loss" value={formatUsdCents(sizing.stopOnlyCents)}/>
          <RiskMetric label="Modeled loss with allowance & cost" value={formatUsdCents(sizing.modeledLossCents)}/>
          <RiskMetric label="Combined modeled planned loss" value={formatUsdCents(sizing.combinedCents)}/>
          <RiskMetric label="Unused combined cap" value={formatUsdCents(sizing.remainingCents)}/>
        </div>
        <p className="text-sm text-gold-300">{sizing.reason}</p>
        <p className="text-xs leading-5 text-ink/65">Pip size: {sizing.pipSize}. {inputs.pair==="USD/JPY"?"JPY losses are converted using the entered constant JPY/USD assumption. ":""}Mathematical unit count is not proof of affordability or suitability. No actual margin, leverage, broker increments, spreads, deposits, correlations, or changing conversion rates are verified. Actual losses can exceed the modeled amount or account equity.</p>
      </div>:<p role="alert" className="text-sm text-red-300">{sizing.error}</p>}
    </div>
    <div className="grid gap-4 border border-gold-500/20 bg-navy-950 p-4">
      <h3 className="font-semibold text-white">Drawdown and recovery stress laboratory</h3>
      <p className="text-xs leading-5 text-ink/70">Separate hypothetical loss streak using the fictional capital and per-plan percentage above; the position-sizing combined cap, existing assumed loss and unit count do not enter this model. Compare a fixed budget based on starting equity with one recalculated after each loss. The multiplier represents a modeled loss exceeding its planned budget, not a prediction.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm text-ink/80">Consecutive hypothetical losses (1–50)<input className={control} type="text" inputMode="numeric" maxLength={2} value={losses} onChange={e=>{setLosses(e.target.value);setStatus("");}}/></label>
        <label className="grid gap-1 text-sm text-ink/80">Modeled realized-loss multiplier (1–10×)<input className={control} type="text" inputMode="decimal" maxLength={10} value={multiplier} onChange={e=>{setMultiplier(e.target.value);setStatus("");}}/></label>
      </div>
      {stress.ok?<div className="grid gap-3" aria-live="polite">
        <p className="text-xs text-ink/75">Initial modeled per-loss budget: {formatUsdCents(stress.initialBudgetCents)}. {stress.initialBudgetCents==="0"?"This rounds to zero cents; the resulting flat path is a rounding artifact, not evidence of risk-free trading.":""}</p>
        <DrawdownPlot result={stress}/>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["Fixed starting budget",stress.fixed],["Recalculated remaining equity",stress.recalculated]] as const).map(([label,summary])=><div className="border border-gold-500/20 p-3" key={label}>
            <p className="font-semibold text-gold-300">{label}</p><p className="mt-2 text-xl font-semibold text-white">{formatUsdCents(summary.endingCents)}</p>
            <p className="mt-1 text-sm text-ink/75">Drawdown: {summary.drawdownPercent} ({formatUsdCents(summary.drawdownCents)})</p>
            <p className="mt-1 text-sm text-ink/75">Arithmetic gain to recover: {summary.recoveryPercent??"Undefined at zero equity"}</p>
          </div>)}
        </div>
        <div className="max-h-56 overflow-auto border border-gold-500/20">
          <table className="w-full text-left text-xs text-ink/80"><thead className="sticky top-0 bg-navy-900 text-gold-300"><tr><th className="p-2">Losses</th><th className="p-2">Fixed budget</th><th className="p-2">Recalculated budget</th></tr></thead><tbody>{stress.rows.map(row=><tr key={row.losses} className="border-t border-gold-500/10"><td className="p-2">{row.losses}</td><td className="p-2">{formatUsdCents(row.fixedCents)}</td><td className="p-2">{formatUsdCents(row.recalculatedCents)}</td></tr>)}</tbody></table>
        </div>
        <p className="text-xs leading-5 text-ink/65">This model rounds planned loss budgets down and multiplied realized losses up to cents; recalculation may eventually round to zero cents. It floors modeled equity at zero; actual leveraged trading losses can exceed equity. Recovery is an arithmetic ratio, not an expected return.</p>
      </div>:<p role="alert" className="text-sm text-red-300">{stress.error}</p>}
    </div>
    <div className="grid gap-3">
      <h3 className="font-semibold text-white">Capital stewardship reflection</h3>
      <p className="text-xs leading-5 text-ink/70">Change the stop distance or adverse-move allowance without changing the selected loss budget. What changes about the unit count? Examine what happens when the combined cap is exhausted, and how a larger-than-planned loss alters the recovery requirement. Explain your reasoning in your own words.</p>
      <label className="grid gap-1 text-sm text-ink/80">Your reflection (not automatically graded)<textarea className={control+" min-h-24"} maxLength={1200} value={reflection} onChange={e=>{setReflection(e.target.value);setStatus("");}}/></label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={action} disabled={!sizing.ok||!stress.ok||!reflection.trim()} onClick={download}>Download unofficial worksheet</button>
        <button type="button" className={action} onClick={reset}>Reset lesson example</button>
      </div>
      {status?<p role="status" className="text-xs text-gold-300">{status}</p>:null}
      <p className="text-xs text-ink/65">Fictional inputs and results remain in browser memory. The explicit local download is editable and unofficial; no authenticated instructor submission, score, paper-account transaction or LMS persistence occurs.</p>
    </div>
  </section>;
}
