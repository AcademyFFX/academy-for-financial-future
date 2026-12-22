"use client";

import {useMemo,useState} from "react";
import {CandlePlot} from "@/components/candle-intelligence-lab";
import {displayCandlePrice} from "@/lib/candle-evidence";
import {advanceReplay,buildReplayJournal,createReplay,getReplayView,isResolved,queueReplayPlan,replayScenarios,type ReplayPlanInput,type ReplayScenarioId} from "@/lib/trading-replay";

const control="w-full border border-gold-500/25 bg-navy-950 px-3 py-2 text-white outline-none focus:border-gold-400 disabled:opacity-60";
const action="border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-300 disabled:opacity-50";
const blank=():ReplayPlanInput=>({direction:"Buy",stop:"",target:"",rationale:"",invalidation:""});
const money=(price:number)=>displayCandlePrice(price);
const ratio=(value:number)=>value.toLocaleString("en-US",{maximumSignificantDigits:6})+" R";
const stateLabel={queued:"Plan locked — awaiting next open",open:"Hypothetical position open",closed:"Simulated exit observed",ambiguous:"Ambiguous intrabar outcome",rejected:"No fill",end_unresolved:"Replay ended without a decisive exit"} as const;

export function TradingReplayLab(){
  const [state,setState]=useState(()=>createReplay("winter"));
  const [form,setForm]=useState<ReplayPlanInput>(blank);
  const [frame,setFrame]=useState<"15M"|"1H">("15M");
  const [reflection,setReflection]=useState("");
  const [status,setStatus]=useState("");
  const view=useMemo(()=>getReplayView(state),[state]);
  const trade=state.trade,done=view.visibleCount>=view.total,closed=view.analysis15M.candles[view.visibleCount-1];
  const activeChart=frame==="15M"?view.analysis15M:view.analysis1H;
  function reset(id:ReplayScenarioId){
    setState(createReplay(id));setForm(blank());setReflection("");setStatus("");setFrame("15M");
  }
  function lock(){
    const outcome=queueReplayPlan(state,form);
    if(!outcome.ok){setStatus(outcome.error);return;}
    setState(outcome.state);setStatus("");
  }
  function step(){setState(current=>advanceReplay(current));setStatus("");}
  function download(){
    const journal=buildReplayJournal(state,reflection);
    if(!journal.ok){setStatus(journal.error);return;}
    const url=URL.createObjectURL(new Blob([journal.text],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;link.download="AFF-synthetic-replay-journal-UNOFFICIAL.txt";
    document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus("Journal prepared for local download. It has not been submitted or saved to the LMS.");
  }
  return <section id="synthetic-replay-lab" className="terminal-panel grid gap-5 p-5 scroll-mt-24" aria-label="Synthetic market replay laboratory">
    <div>
      <h2 className="text-xl font-semibold text-white">New York Intraday Replay Laboratory</h2>
      <p className="mt-2 text-sm leading-6 text-ink/70">Study the 1H context and 15M evidence one closed candle at a time. All prices below are original synthetic training values, not actual market quotes. No broker, real funds, trading signal, live feed or grade.</p>
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm text-ink/75">Exercise (changing it resets your practice)
        <select className={control} value={state.scenarioId} onChange={e=>reset(e.target.value as ReplayScenarioId)}>{replayScenarios.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select>
      </label>
      <button type="button" className="bg-gold-500 px-4 py-2 text-sm font-bold text-navy-950 disabled:opacity-50" onClick={step} disabled={done}>Reveal next 15M candle</button>
      <button type="button" className={action} onClick={()=>reset(state.scenarioId)}>Reset exercise</button>
    </div>
    <div aria-live="polite" className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="border border-gold-500/20 bg-navy-950 p-3"><p className="text-xs text-ink/70">Revealed candles</p><p className="text-xl font-semibold text-white">{view.visibleCount} / {view.total}</p></div>
        <div className="border border-gold-500/20 bg-navy-950 p-3"><p className="text-xs text-ink/70">Last observed close (synthetic)</p><p className="text-xl font-semibold text-white">{money(closed.close)}</p></div>
        <div className="border border-gold-500/20 bg-navy-950 p-3"><p className="text-xs text-ink/70">Replay decision time (UTC)</p><p className="mt-1 text-sm font-semibold text-white">{new Date(view.asOf).toISOString().replace(".000Z","Z")}</p></div>
      </div>
      {done?<p className="text-sm text-gold-300">All synthetic candles are revealed. Reset to start another practice.</p>:null}
      <div className="grid gap-3 sm:grid-cols-2">
        {([["1H — confirmed context",view.analysis1H],["15M — confirmed evidence",view.analysis15M]] as const).map(([label,a])=><div className="border border-gold-500/20 bg-navy-950 p-3" key={label}>
          <p className="text-xs text-gold-300">{label}</p>
          <p className="mt-1 font-semibold text-white">{a?.structure??"Insufficient closed candles"}</p>
          <p className="mt-2 text-xs text-ink/70">{a?.candles.length??0} closed candles · last high {a?.latestHigh?money(a.latestHigh.price):"not confirmed"} · last low {a?.latestLow?money(a.latestLow.price):"not confirmed"}</p>
          <p className="mt-1 text-xs text-ink/65">Strict pivots are confirmed only after two right-hand candles close.</p>
        </div>)}
      </div>
      <div className="grid gap-2 border border-gold-500/20 bg-navy-950 p-3">
        <h3 className="font-semibold text-white">Session context at replay time</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {view.sessions.map(session=><div key={session.name} className={"border p-2 "+(session.name==="New York"?"border-gold-500/50":"border-gold-500/15")}>
            <p className="text-sm font-semibold text-white">{session.name} · {session.localTime}</p>
            <p className="text-xs text-ink/70">{session.weekday} {session.localDate} · {session.zone}</p>
            <p className="text-xs text-gold-300">{session.start}:00–{session.end}:00 local desk window · {session.withinReference?"Within reference":"Outside reference"}</p>
          </div>)}
        </div>
        <p className="text-xs text-ink/65">Timezone-aware desk conventions, including local daylight-saving changes. These are not verified exchange hours or holiday calendars.</p>
      </div>
      <label className="grid max-w-xs gap-1 text-sm text-ink/75">Revealed chart timeframe
        <select className={control} value={frame} onChange={e=>setFrame(e.target.value==="1H"?"1H":"15M")}><option value="15M">15-minute candles</option><option value="1H">Completed hourly candles</option></select>
      </label>
      {activeChart?<CandlePlot analysis={activeChart}/>:<p className="text-sm text-ink/65">Not enough completed hourly candles to draw the analysis.</p>}
      <p className="text-xs text-ink/65">An hourly bar enters the chart only after all four 15-minute candles of that UTC hour have closed. Unrevealed prices are not used to calculate structure.</p>
    </div>

    <div className="grid gap-3 border border-gold-500/20 bg-navy-950 p-4">
      <h3 className="text-lg font-semibold text-white">Lock a hypothetical plan</h3>
      <p className="text-xs leading-5 text-ink/70">One plan per exercise. Choose stop and target around the observed close, then document evidence and invalidation before revealing the next candle. The simulated entry uses the next open only if it remains strictly inside that bracket.</p>
      {!trade?<fieldset disabled={done} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm text-ink/80">Practice direction<select className={control} value={form.direction} onChange={e=>setForm(p=>({...p,direction:e.target.value==="Sell"?"Sell":"Buy"}))}><option>Buy</option><option>Sell</option></select></label>
          <label className="grid gap-1 text-sm text-ink/80">Hypothetical stop<input className={control} type="text" inputMode="decimal" maxLength={15} value={form.stop} onChange={e=>setForm(p=>({...p,stop:e.target.value}))}/></label>
          <label className="grid gap-1 text-sm text-ink/80">Hypothetical target<input className={control} type="text" inputMode="decimal" maxLength={15} value={form.target} onChange={e=>setForm(p=>({...p,target:e.target.value}))}/></label>
        </div>
        <label className="grid gap-1 text-sm text-ink/80">Observed evidence and reasoning<textarea className={control+" min-h-20"} maxLength={800} value={form.rationale} onChange={e=>setForm(p=>({...p,rationale:e.target.value}))}/></label>
        <label className="grid gap-1 text-sm text-ink/80">What would invalidate this interpretation?<textarea className={control+" min-h-20"} maxLength={800} value={form.invalidation} onChange={e=>setForm(p=>({...p,invalidation:e.target.value}))}/></label>
        <button type="button" className={action+" justify-self-start"} onClick={lock} disabled={done}>Lock practice plan</button>
      </fieldset>:<div className="grid gap-2" aria-live="polite">
        <p className="font-semibold text-gold-300">{stateLabel[trade.status]}</p>
        <p className="text-sm text-ink/80">{trade.reason}</p>
        <p className="text-xs text-ink/70">Locked {trade.plan.decisionTime} · {trade.plan.direction} · observed close {money(trade.plan.decisionClose)} · stop {money(trade.plan.stop)} · target {money(trade.plan.target)}</p>
        <p className="break-words text-xs text-ink/80"><strong>Evidence:</strong> {trade.plan.rationale}</p>
        <p className="break-words text-xs text-ink/80"><strong>Invalidation:</strong> {trade.plan.invalidation}</p>
        {trade.fill?<p className="text-sm text-ink/80">Hypothetical fill {money(trade.fill.price)} on candle {trade.fill.index+1} · initial risk distance {money(trade.fill.risk)} synthetic price units · planned reward/risk at fill {ratio(trade.fill.reward/trade.fill.risk)}</p>:null}
        {trade.exit?<div className="border border-gold-500/30 p-3"><p className="text-xs text-ink/65">Simulated result before costs</p><p className="text-xl font-semibold text-white">{ratio(trade.exit.r)}</p><p className="text-sm text-ink/70">Exit {money(trade.exit.price)} on candle {trade.exit.index+1} · {trade.exit.reason}</p></div>:<p className="text-xs text-ink/70">Realized R: not assigned.</p>}
      </div>}
      <p className="text-xs leading-5 text-ink/65">Model rules: a stop gap exits at the open; a target gap is capped at the target. Single threshold touches use the declared level. Both thresholds touched in one bar are ambiguous; no win or loss is inferred. No fees, spreads, slippage, broker execution, position sizing or currency conversion. Simulated R is not a financial return forecast.</p>
    </div>
    {isResolved(trade)?<div className="grid gap-3 border border-gold-500/20 p-4">
      <h3 className="font-semibold text-white">Post-exercise journal</h3>
      <label className="grid gap-1 text-sm text-ink/80">What did the evidence teach you? What would you reconsider?
        <textarea className={control+" min-h-24"} maxLength={1200} value={reflection} onChange={e=>{setReflection(e.target.value);setStatus("");}}/>
      </label>
      <p className="text-xs text-ink/65">The editable, unofficial download includes the locked plan, outcome, reflection and revealed candle rows only. No grades or instructor review. It remains on your device and is not posted to the Trading Floor or submitted to the LMS.</p>
      <button type="button" className={action+" justify-self-start"} onClick={download} disabled={!reflection.trim()}>Download unofficial replay journal</button>
    </div>:null}
    {status?<p role="status" className="text-sm text-gold-300">{status}</p>:null}
    <p className="text-xs text-ink/65">Practice state is browser-memory only. Changing exercise, resetting, refreshing or leaving the page clears it. This open-book replay is not a secure examination.</p>
  </section>;
}
