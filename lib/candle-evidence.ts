// AFF-INT-003B: deterministic, local-only educational candle evidence.
// Prices use fixed 1e-8 integer units. Nothing here verifies a data provider or predicts a trade.
export const candleTimeframes = ["15M","1H"] as const;
export type CandleTimeframe = typeof candleTimeframes[number];
export const minCandles = 8;
export const maxCandles = 500;
export const maxCsvCharacters = 100000;
export const pivotRadius = 2;
const scale = 100000000;
const intervalMs:Record<CandleTimeframe,number>={"15M":15*60000,"1H":60*60000};
export type Candle={timestamp:string;time:number;open:number;high:number;low:number;close:number};
export type Pivot={kind:"high"|"low";index:number;confirmedAt:number;price:number};
export type Structure="Insufficient confirmed swings"|"Higher highs and higher lows"|"Lower highs and lower lows"|"Mixed or equal swings";
export type StructureTransition={index:number;from:Structure;to:Structure};
export type CandleEvent={index:number;kind:"Close above swing high"|"Close below swing low"|"Upper wick beyond swing high"|"Lower wick beyond swing low"|"Two-sided range breach";high?:Pivot;low?:Pivot;close:number};
export type CandleAnalysis={candles:Candle[];timeframe:CandleTimeframe;gaps:{index:number;missing:number}[];pivots:Pivot[];structure:Structure;transitions:StructureTransition[];events:CandleEvent[];latestHigh:Pivot|null;latestLow:Pivot|null;latestHighClosedThrough:boolean;latestLowClosedThrough:boolean};
export type CandleOutcome={ok:true;analysis:CandleAnalysis}|{ok:false;error:string};

export function displayCandlePrice(price:number):string{
  const whole=Math.floor(price/scale), fraction=String(price%scale).padStart(8,"0").replace(/0+$/,"");
  return String(whole)+(fraction?"."+fraction:"");
}
function parsePrice(value:string):number|null{
  if(!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/.test(value))return null;
  const [whole,fraction=""]=value.split(".");
  const price=Number(whole)*scale+Number(fraction.padEnd(8,"0"));
  return Number.isSafeInteger(price)&&price>0?price:null;
}
function parseTimestamp(value:string):number|null{
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value))return null;
  const date=Date.parse(value);
  return Number.isFinite(date)&&new Date(date).toISOString()===value.replace("Z",".000Z")?date:null;
}
function classify(highs:Pivot[],lows:Pivot[]):Structure{
  if(highs.length<2||lows.length<2)return "Insufficient confirmed swings";
  const high1=highs[highs.length-2].price,high2=highs[highs.length-1].price;
  const low1=lows[lows.length-2].price,low2=lows[lows.length-1].price;
  if(high2>high1&&low2>low1)return "Higher highs and higher lows";
  if(high2<high1&&low2<low1)return "Lower highs and lower lows";
  return "Mixed or equal swings";
}
function analyze(candles:Candle[],timeframe:CandleTimeframe,gaps:CandleAnalysis["gaps"]):CandleAnalysis{
  const highs:Pivot[]=[],lows:Pivot[]=[],pivots:Pivot[]=[],events:CandleEvent[]=[],transitions:StructureTransition[]=[];
  const closed=new Set<string>();
  const gapIndices=new Set(gaps.map(g=>g.index));
  let structure:Structure="Insufficient confirmed swings";
  // Evaluate each close against only references that were confirmed BEFORE this bar.
  // Then publish newly confirmed pivots. No retrospective event labels or unseen future bars.
  for(let i=0;i<candles.length;i++){
    const candle=candles[i];
    if(gapIndices.has(i)){
      highs.length=0;lows.length=0;closed.clear();
      const reset:Structure="Insufficient confirmed swings";
      if(structure!==reset)transitions.push({index:i,from:structure,to:reset});
      structure=reset;
    }
    const high=highs[highs.length-1],low=lows[lows.length-1];
    const upper=high&&!closed.has("high:"+high.index)&&candle.high>high.price;
    const lower=low&&!closed.has("low:"+low.index)&&candle.low<low.price;
    if(upper||lower){
      const above=upper&&candle.close>high.price,below=lower&&candle.close<low.price;
      const kind:CandleEvent["kind"]=upper&&lower?"Two-sided range breach":upper?(above?"Close above swing high":"Upper wick beyond swing high"):(below?"Close below swing low":"Lower wick beyond swing low");
      events.push({index:i,kind,...(upper?{high}:{}),...(lower?{low}:{}),close:candle.close});
      // Every level can record at most one close breach until replaced by a newly confirmed pivot.
      if(above)closed.add("high:"+high.index);
      if(below)closed.add("low:"+low.index);
    }
    const k=i-pivotRadius;
    if(k<pivotRadius)continue;
    // Missing intervals within the five-bar pivot window disqualify this candidate.
    let complete=true;
    for(let j=k-pivotRadius+1;j<=i;j++)if(gapIndices.has(j))complete=false;
    if(!complete)continue;
    const candidate=candles[k];
    const neighbors=candles.slice(k-pivotRadius,i+1).filter((_,j)=>j!==pivotRadius);
    const isHigh=neighbors.every(bar=>candidate.high>bar.high);
    const isLow=neighbors.every(bar=>candidate.low<bar.low);
    if(isHigh){const point:Pivot={kind:"high",index:k,confirmedAt:i,price:candidate.high};highs.push(point);pivots.push(point);}
    if(isLow){const point:Pivot={kind:"low",index:k,confirmedAt:i,price:candidate.low};lows.push(point);pivots.push(point);}
    const next=classify(highs,lows);
    if(next!==structure){transitions.push({index:i,from:structure,to:next});structure=next;}
  }
  const latestHigh=highs[highs.length-1]??null,latestLow=lows[lows.length-1]??null;
  return {candles,timeframe,gaps,pivots,structure,transitions,events,latestHigh,latestLow,latestHighClosedThrough:latestHigh!==null&&closed.has("high:"+latestHigh.index),latestLowClosedThrough:latestLow!==null&&closed.has("low:"+latestLow.index)};
}
export function analyzeCandleCsv(input:string,timeframe:unknown,closedCandlesConfirmed:boolean):CandleOutcome{
  const fail=(error:string):CandleOutcome=>({ok:false,error});
  if(closedCandlesConfirmed!==true)return fail("Confirm that the supplied candles are closed. Incomplete bars cannot be assessed.");
  if(timeframe!=="15M"&&timeframe!=="1H")return fail("Choose the 15-minute or hourly timeframe.");
  if(typeof input!=="string"||input.length>maxCsvCharacters)return fail("CSV text exceeds the supported size.");
  const lines=input.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  if(lines[0]?.trim().toLowerCase()!=="timestamp,open,high,low,close")return fail("Use the exact CSV header: timestamp,open,high,low,close.");
  if(lines.length-1<minCandles||lines.length-1>maxCandles)return fail("Supply between 8 and 500 closed candles.");
  const candles:Candle[]=[],gaps:CandleAnalysis["gaps"]=[];
  const interval=intervalMs[timeframe];
  for(let i=1;i<lines.length;i++){
    const parts=lines[i].split(",").map(v=>v.trim());
    if(parts.length!==5)return fail("CSV row "+(i+1)+": expected five comma-separated fields.");
    const [timestamp,...prices]=parts;
    const time=parseTimestamp(timestamp);
    if(time===null)return fail("CSV row "+(i+1)+": use a real UTC timestamp (YYYY-MM-DDTHH:mm:ssZ).");
    const [open,high,low,close]=prices.map(parsePrice);
    if(open===null||high===null||low===null||close===null||low>Math.min(open,close)||high<Math.max(open,close)||low>high)return fail("CSV row "+(i+1)+": invalid OHLC prices. Use positive decimal prices with up to eight decimal places.");
    const previous=candles[candles.length-1];
    if(previous){
      const delta=time-previous.time;
      if(delta<=0||delta%interval!==0)return fail("CSV row "+(i+1)+": timestamps must increase without duplicates and follow the selected interval.");
      if(delta>interval)gaps.push({index:candles.length,missing:delta/interval-1});
    }
    candles.push({timestamp,time,open,high,low,close});
  }
  return {ok:true,analysis:analyze(candles,timeframe,gaps)};
}

// Original synthetic candles. Not currency prices, not historical or live market observations.
export function syntheticCandleCsv(timeframe:CandleTimeframe):string{
  const levels=[100,103,108,104,101,98,101,105,112,107,104,102,105,109,116,111,108,106,109,113,120,116,112,114,110,103,106,109,105,101,98,100,103,99,96,100,104,102,98,95];
  const rows=levels.map((price,i)=>{
    const timestamp=new Date(Date.UTC(2020,0,1)+i*intervalMs[timeframe]).toISOString().replace(".000Z","Z");
    return [timestamp,price,price+2,price-2,i%2===0?price+1:price-1].join(",");
  });
  return ["timestamp,open,high,low,close",...rows].join("\n");
}
