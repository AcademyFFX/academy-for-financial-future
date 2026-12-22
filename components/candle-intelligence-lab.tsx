"use client";
import {useState} from "react";
import {CandleAssessmentLab} from "@/components/candle-assessment-lab";
import {analyzeCandleCsv,candleTimeframes,displayCandlePrice,maxCsvCharacters,syntheticCandleCsv,type CandleAnalysis,type CandleTimeframe,type Pivot} from "@/lib/candle-evidence";

const control="border border-gold-500/25 bg-navy-950 px-3 py-2 text-white outline-none focus:border-gold-400";
const action="border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300 disabled:opacity-50";

function stamp(timestamp:string){return timestamp.replace("T"," ").replace("Z"," UTC");}
function PivotReference({point,analysis}:{point:Pivot|null;analysis:CandleAnalysis}){
  if(!point)return <span>No confirmed reference in the current continuous segment.</span>;
  return <span>{displayCandlePrice(point.price)} at {stamp(analysis.candles[point.index].timestamp)}; confirmed {stamp(analysis.candles[point.confirmedAt].timestamp)}.</span>;
}

export function CandlePlot({analysis}:{analysis:CandleAnalysis}){
  const offset=Math.max(0,analysis.candles.length-60);
  const bars=analysis.candles.slice(offset);
  const min=Math.min(...bars.map(bar=>bar.low)),max=Math.max(...bars.map(bar=>bar.high)),span=Math.max(1,max-min);
  const width=780,height=250,left=16,right=90,top=22,bottom=220,plotWidth=width-left-right;
  const x=(index:number)=>left+(index+.5)*plotWidth/bars.length;
  const y=(price:number)=>max===min?(top+bottom)/2:top+(max-price)/span*(bottom-top);
  const bodyWidth=Math.max(2,plotWidth/bars.length*.6);
  const visiblePivots=analysis.pivots.filter(point=>point.index>=offset);
  return <figure className="grid gap-2">
    <figcaption className="text-sm font-semibold text-white">Most recent {bars.length} candles — plotted from supplied OHLC values</figcaption>
    <div className="overflow-x-auto border border-gold-500/20 bg-navy-950">
      <svg viewBox={"0 0 "+width+" "+height} className="w-full min-w-[560px]" role="img" aria-label="Candlestick chart of supplied OHLC values. Exact evidence and pivot timestamps are listed below.">
        {[0,.25,.5,.75,1].map(f=>{
          const price=Math.round(max-span*f);
          return <g key={f}><line x1={left} x2={width-right} y1={top+(bottom-top)*f} y2={top+(bottom-top)*f} stroke="#294058" strokeDasharray="4 4"/><text x={width-right+5} y={top+(bottom-top)*f+4} fill="#D4B66E" fontSize="10">{displayCandlePrice(max===min?max:price)}</text></g>;
        })}
        {bars.map((bar,i)=>{
          const color=bar.close>=bar.open?"#58C3A0":"#F08B8B";
          return <g key={bar.timestamp}><title>{stamp(bar.timestamp)} O {displayCandlePrice(bar.open)} H {displayCandlePrice(bar.high)} L {displayCandlePrice(bar.low)} C {displayCandlePrice(bar.close)}</title><line x1={x(i)} x2={x(i)} y1={y(bar.high)} y2={y(bar.low)} stroke={color}/><rect x={x(i)-bodyWidth/2} y={Math.min(y(bar.open),y(bar.close))} width={bodyWidth} height={Math.max(1,Math.abs(y(bar.open)-y(bar.close)))} fill={color}/></g>;
        })}
        {analysis.gaps.filter(g=>g.index>=offset).map(g=><line key={g.index} x1={x(g.index-offset)-plotWidth/bars.length/2} x2={x(g.index-offset)-plotWidth/bars.length/2} y1={top} y2={bottom} stroke="#F4B668" strokeDasharray="2 3" strokeWidth="2"/>)}
        {visiblePivots.map(p=><g key={p.kind+":"+p.index}><circle cx={x(p.index-offset)} cy={y(p.price)} r="3.5" fill="#D4B66E" stroke="#0A182B"/><text x={x(p.index-offset)} y={y(p.price)+(p.kind==="high"?-7:12)} textAnchor="middle" fill="#E5CC91" fontSize="9">{p.kind==="high"?"H":"L"}</text></g>)}
        <text x={left} y={240} fill="#D4B66E" fontSize="10">{bars[0].timestamp}</text>
        <text x={width-right} y={240} textAnchor="end" fill="#D4B66E" fontSize="10">{bars[bars.length-1].timestamp}</text>
      </svg>
    </div>
    <p className="text-xs text-ink/65">H/L = confirmed swings; gold dashed vertical lines = missing intervals. Candles are equally spaced by row, not elapsed time. A zero-range price is centered. The plot is retrospective; swing confirmation timestamps below show when a reference became available.</p>
  </figure>;
}

export function CandleIntelligenceLab(){
  const [timeframe,setTimeframe]=useState<CandleTimeframe>("15M");
  const [csv,setCsv]=useState("");
  const [source,setSource]=useState<"synthetic"|"user">("user");
  const [closed,setClosed]=useState(false);
  const [analysis,setAnalysis]=useState<CandleAnalysis|null>(null);
  const [exerciseVersion,setExerciseVersion]=useState(0);
  const [error,setError]=useState("");
  function clearResult(){setAnalysis(null);setError("");}
  function run(){
    clearResult();
    const result=analyzeCandleCsv(csv,timeframe,closed);
    if(result.ok){setAnalysis(result.analysis);setExerciseVersion(version=>version+1);}else setError(result.error);
  }
  return <section id="quantitative-candle-lab" className="terminal-panel grid gap-5 p-5 scroll-mt-24" aria-label="Quantitative candle intelligence laboratory">
    <div>
      <h2 className="text-xl font-semibold text-white">Quantitative Candle Intelligence</h2>
      <p className="mt-2 text-sm leading-6 text-ink/70">Study closed 15-minute or hourly candles using exact prices. Paste an exported OHLC CSV or load the original synthetic lesson. This browser-only calculation does not interpret uploaded chart images, obtain market quotes, or save a report.</p>
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm text-ink/75">Timeframe<select className={control} value={timeframe} onChange={e=>{setTimeframe(e.target.value as CandleTimeframe);setClosed(false);setSource("user");clearResult();}}>{candleTimeframes.map(t=><option key={t}>{t}</option>)}</select></label>
      <button type="button" className={action} onClick={()=>{setCsv(syntheticCandleCsv(timeframe));setSource("synthetic");setClosed(true);clearResult();}}>Load synthetic lesson</button>
      <button type="button" className={action} onClick={()=>{setCsv("");setClosed(false);setSource("user");clearResult();}}>Clear</button>
    </div>
    <label className="grid gap-2 text-sm text-ink/75">OHLC CSV (8–500 rows, UTC timestamps)
      <textarea className={control+" min-h-40 w-full font-mono text-xs"} value={csv} maxLength={maxCsvCharacters} onChange={e=>{setCsv(e.target.value);setClosed(false);setSource("user");clearResult();}} placeholder={"timestamp,open,high,low,close\n2020-01-01T00:00:00Z,100,102,98,101"} spellCheck={false}/>
    </label>
    <p className="text-xs text-ink/65">Use an exact five-column header and UTC timestamps such as 2020-01-01T00:00:00Z. Prices must be positive decimals, up to eight decimal places. Volume and other columns are not accepted. Data provenance is not independently verified.</p>
    <label className="flex items-start gap-2 text-sm text-ink/80"><input className="mt-1 accent-gold-500" type="checkbox" checked={closed} onChange={e=>{setClosed(e.target.checked);clearResult();}}/> I confirm all entered candles are closed (not currently forming).</label>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="bg-gold-500 px-4 py-2 text-sm font-bold text-navy-950 disabled:opacity-50" disabled={!closed||!csv.trim()} onClick={run}>Calculate candle evidence</button>
      <span className="text-xs text-ink/70">{source==="synthetic"?"Original synthetic lesson — not market data":"User-supplied data — unverified source"}</span>
    </div>
    {error?<p role="alert" className="text-sm text-red-300">{error}</p>:null}
    {analysis?<div className="grid gap-5" aria-live="polite">
      <div className="grid gap-3 sm:grid-cols-3">
        {[[String(analysis.candles.length),"Closed rows supplied"],[String(analysis.pivots.length),"Confirmed swings"],[String(analysis.events.length),"Level breach observations"]].map(([value,label])=><div className="border border-gold-500/20 bg-navy-950 p-3" key={label}><p className="text-xl font-semibold text-white">{value}</p><p className="text-xs text-ink/75">{label}</p></div>)}
      </div>
      <div className="border border-gold-500/20 bg-navy-950 p-4">
        <p className="text-xs text-gold-300">Latest confirmed structure · {analysis.timeframe}</p>
        <p className="mt-1 font-semibold text-white">{analysis.structure}</p>
        <p className="mt-2 text-xs leading-5 text-ink/70">This classification compares the two most recent confirmed swing highs and lows in the current continuous segment. It is not a prediction.</p>
        <p className="mt-3 text-sm text-ink/80"><strong>Latest swing high: </strong><PivotReference point={analysis.latestHigh} analysis={analysis}/></p>
        <p className="mt-2 text-sm text-ink/80"><strong>Latest swing low: </strong><PivotReference point={analysis.latestLow} analysis={analysis}/></p>
        <p className="mt-3 text-sm text-gold-300">Evidence that challenges the classification: {analysis.structure==="Higher highs and higher lows"?"a close below the latest confirmed low challenges the rising swing pattern; subsequent confirmed swings may change the classification.":analysis.structure==="Lower highs and lower lows"?"a close above the latest confirmed high challenges the falling swing pattern; subsequent confirmed swings may change the classification.":"Neither a directional pattern nor a directional invalidation is established by the current swing classification."}</p>
        <p className="mt-2 text-xs text-ink/65">These are historical references, not suggested orders or stop levels. {analysis.latestHighClosedThrough?"A later close has exceeded the latest high. ":""}{analysis.latestLowClosedThrough?"A later close has crossed below the latest low.":""}</p>
      </div>
      {analysis.gaps.length?<p className="border border-gold-500/35 p-3 text-sm text-gold-300">{analysis.gaps.length} gap(s), {analysis.gaps.reduce((sum,g)=>sum+g.missing,0)} interval(s) absent. Structure and active references reset across every gap. Weekend closures may also appear as gaps.</p>:null}
      <CandlePlot analysis={analysis}/>
      <div className="grid gap-2">
        <h3 className="text-base font-semibold text-white">Close breaks versus wick breaches</h3>
        <p className="text-xs leading-5 text-ink/70">Strict close beyond a previously confirmed level is a close breach; a wick beyond it with the close at or back inside the level is a wick breach. Wick breaches do not prove actual liquidity orders or institutional intent. A two-sided range breach is ambiguous.</p>
        {analysis.events.length===0?<p className="text-sm text-ink/65">No qualifying breaches were observed against prior confirmed references.</p>:<><p className="text-xs text-ink/65">Showing the most recent {Math.min(20,analysis.events.length)} of {analysis.events.length} observations.</p><div className="grid gap-2">{analysis.events.slice(-20).reverse().map(event=><article className="border border-gold-500/20 bg-navy-950 p-3 text-sm" key={event.index}>
          <p className="font-semibold text-white">{event.kind}</p>
          <p className="mt-1 text-xs text-ink/70">{stamp(analysis.candles[event.index].timestamp)}</p>
          <p className="mt-1 text-xs text-ink/75">Observed high {displayCandlePrice(analysis.candles[event.index].high)} · low {displayCandlePrice(analysis.candles[event.index].low)} · close {displayCandlePrice(event.close)}</p>
          {event.high?<p className="mt-1 text-xs text-ink/75">Referenced high: <PivotReference point={event.high} analysis={analysis}/></p>:null}
          {event.low?<p className="mt-1 text-xs text-ink/75">Referenced low: <PivotReference point={event.low} analysis={analysis}/></p>:null}
          <p className="mt-2 text-xs text-gold-300">Review whether later closed candles support or contradict the observation.</p>
        </article>)}</div></>}
      </div>
      <div className="grid gap-2"><h3 className="text-base font-semibold text-white">Confirmed structure transitions</h3>
        {analysis.transitions.length===0?<p className="text-sm text-ink/65">No classification change in the supplied period.</p>:<><p className="text-xs text-ink/65">Most recent {Math.min(12,analysis.transitions.length)} of {analysis.transitions.length} transitions.</p>{analysis.transitions.slice(-12).reverse().map(t=><p className="border border-gold-500/20 p-3 text-xs text-ink/80" key={t.index}>{stamp(analysis.candles[t.index].timestamp)}: {t.from} → {t.to}</p>)}</>}
      </div>
      <p className="text-xs leading-5 text-ink/65">Strict swing rule: two candles on each side, confirmed at the close of the second right-hand candle. Equal highs or lows are not strict pivots. References are compared only after confirmation, and repeated closes beyond the same reference are not counted again. These calculations are educational only; no official grade, trade recommendation or instructor review is produced. Data and results disappear on refresh or navigation.</p>
      <CandleAssessmentLab key={exerciseVersion} analysis={analysis} source={source}/>
    </div>:null}
  </section>;
}
