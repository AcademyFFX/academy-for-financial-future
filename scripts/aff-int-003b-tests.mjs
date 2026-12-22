import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {analyzeCandleCsv,syntheticCandleCsv,displayCandlePrice,maxCandles} from "../lib/candle-evidence.ts";

const HEADER="timestamp,open,high,low,close";
const make=(rows,minutes=15)=>[HEADER,...rows.map((row,i)=>[new Date(Date.UTC(2020,0,1)+i*minutes*60000).toISOString().replace(".000Z","Z"),...row].join(","))].join("\n");
const result=(csv,timeframe="15M")=>{const outcome=analyzeCandleCsv(csv,timeframe,true);assert.equal(outcome.ok,true,outcome.error);return outcome.analysis;};
const synthetic=syntheticCandleCsv("15M");
const sample=result(synthetic);
assert.equal(sample.candles.length,40);
assert.equal(sample.gaps.length,0);
assert.deepEqual(sample.pivots[0],{kind:"high",index:2,confirmedAt:4,price:11000000000});
assert(sample.pivots.every(p=>p.confirmedAt===p.index+2));
assert.deepEqual(sample.transitions.map(t=>[t.index,t.to]),[[13,"Higher highs and higher lows"],[27,"Mixed or equal swings"],[29,"Lower highs and lower lows"],[38,"Mixed or equal swings"]]);
assert(sample.events.some(e=>e.kind==="Upper wick beyond swing high"));
assert(sample.events.some(e=>e.kind==="Lower wick beyond swing low"));
assert(sample.events.some(e=>e.kind==="Close above swing high"));
assert(sample.events.some(e=>e.kind==="Close below swing low"));
assert(sample.events.every(e=>(!e.high||e.high.confirmedAt<e.index)&&(!e.low||e.low.confirmedAt<e.index)));
assert.deepEqual(result(syntheticCandleCsv("1H"),"1H").events,sample.events);
assert.equal(analyzeCandleCsv(synthetic,"1H",true).ok,false);

// Prefix invariance: running with fewer candles cannot change earlier confirmed facts.
const lines=synthetic.split("\n");
for(let length=8;length<=40;length++){
  const prefix=result(lines.slice(0,length+1).join("\n"));
  assert.deepEqual(prefix.pivots,sample.pivots.filter(p=>p.confirmedAt<length));
  assert.deepEqual(prefix.events,sample.events.filter(e=>e.index<length));
  assert.deepEqual(prefix.transitions,sample.transitions.filter(t=>t.index<length));
}
// A strict high at index 2 and a strict low at index 5. Deliberate wick then closes (including repeat).
const setup=[[100,102,98,100],[100,104,98,100],[101,110,99,102],[101,105,99,101],[100,104,97,100],[99,103,90,99],[100,104,96,100],[101,105,97,101]];
const wick=[100,111,95,109],breakHigh=[109,113,100,112],repeat=[112,115,101,114];
const highs=result(make([...setup,wick,breakHigh,repeat]));
assert.deepEqual(highs.events.map(e=>[e.index,e.kind]),[[8,"Upper wick beyond swing high"],[9,"Close above swing high"]]);
assert.equal(highs.latestHighClosedThrough,true);
assert.equal(highs.latestLowClosedThrough,false);
const lower=result(make([...setup,[100,106,89,90],[90,103,87,88],[88,102,86,87]]));
assert.deepEqual(lower.events.map(e=>[e.index,e.kind]),[[8,"Lower wick beyond swing low"],[9,"Close below swing low"]]);
assert.equal(lower.latestLowClosedThrough,true);
const two=result(make([...setup,[100,112,88,101]]));
assert.equal(two.events.length,1);
assert.equal(two.events[0].kind,"Two-sided range breach");
assert.equal(two.events[0].high.index,2);
assert.equal(two.events[0].low.index,5);
assert.equal(two.latestHighClosedThrough,false);
assert.equal(two.latestLowClosedThrough,false);
const equality=result(make([...setup,[100,110,90,100]]));
assert.equal(equality.events.length,0);
const plateaus=result(make(Array(10).fill([100,102,98,100])));
assert.equal(plateaus.pivots.length,0);
assert.equal(plateaus.structure,"Insufficient confirmed swings");
const flat=result(make(Array(8).fill([100,100,100,100])));
assert.equal(flat.events.length,0);
// Exact difference of the eighth decimal, including the high edge of the supported range.
const exact=result(make(Array(8).fill(["999999.00000001","999999.00000003","999999.00000001","999999.00000002"])));
assert.equal(exact.candles[0].high-exact.candles[0].close,1);
assert.equal(displayCandlePrice(exact.candles[0].high),"999999.00000003");
assert.equal(displayCandlePrice(1),"0.00000001");

// A gap resets previous structure and makes five-candle windows spanning the gap ineligible.
const gapLines=lines.slice(0,18).concat(lines.slice(19,22));
const gap=result(gapLines.join("\n"));
assert.equal(gap.gaps.length,1);
assert.equal(gap.gaps[0].missing,1);
assert.equal(gap.structure,"Insufficient confirmed swings");
assert.equal(gap.latestHigh,null);assert.equal(gap.latestLow,null);
assert(gap.pivots.every(p=>p.confirmedAt<gap.gaps[0].index));
assert(gap.events.every(e=>e.index<gap.gaps[0].index));
assert.equal(gap.transitions.at(-1).to,"Insufficient confirmed swings");
const gapThenFresh=result(lines.slice(0,18).concat(lines.slice(19)).join("\n"));
const gapIndex=gapThenFresh.gaps[0].index;
assert(gapThenFresh.events.filter(e=>e.index>=gapIndex).every(e=>(!e.high||e.high.index-2>=gapIndex)&&(!e.low||e.low.index-2>=gapIndex)));
assert(gapThenFresh.pivots.filter(p=>p.confirmedAt>=gapIndex).every(p=>p.index-2>=gapIndex));

// Inputs fail closed: bad date, order, cadence, OHLC bounds, decimal precision, row bounds.
const malformed=[
  "",lines.slice(0,8).join("\n"),make(Array(maxCandles+1).fill([100,102,98,100])),
  synthetic.replace(HEADER,"time,o,h,l,c"),synthetic.replace("2020-01-01T00:00:00Z","2020-02-31T00:00:00Z"),
  synthetic.replace("2020-01-01T00:15:00Z","2020-01-01T00:00:00Z"),
  synthetic.replace("2020-01-01T00:15:00Z","2020-01-01T00:14:00Z"),
  synthetic.replace("2020-01-01T00:15:00Z","2020-01-01T00:15:00+00:00"),
  make(Array(8).fill([100,99,98,100])),make(Array(8).fill([100,102,101,100])),
  make(Array(8).fill(["1e2",102,98,100])),make(Array(8).fill([0,102,0,100])),
  make(Array(8).fill(["100.000000001",102,98,100])),make(Array(8).fill([1000000,1000001,999999,1000000])),
  synthetic.replace(",100,102,98,101",",100,102,98,101,1"),
  "x".repeat(100001)
];
for(const csv of malformed)assert.equal(analyzeCandleCsv(csv,"15M",true).ok,false);
assert.equal(analyzeCandleCsv(synthetic,"15M",false).ok,false);
assert.equal(analyzeCandleCsv(synthetic,"1D",true).ok,false);
assert.equal(result(make(Array(500).fill([100,102,98,100]))).candles.length,500);
assert.deepEqual(result(synthetic.replace(/\n/g,"\r\n")).events,sample.events);
const component=readFileSync(new URL("../components/candle-intelligence-lab.tsx",import.meta.url),"utf8");
assert.doesNotMatch(component,/\bfetch\s*\(|supabase|localStorage|sessionStorage|indexedDB|WebSocket/);
assert.match(component,/onChange=\{e=>\{setCsv\(e.target.value\);setClosed\(false\);setSource\("user"\);clearResult\(\);\}\}/);
assert.match(component,/analyzeCandleCsv\(csv,timeframe,closed\)/);
assert.match(readFileSync(new URL("../app/chart-analyst/page.tsx",import.meta.url),"utf8"),/<CandleIntelligenceLab \/>/);
console.log("AFF-INT-003B: exact OHLC arithmetic, strict pivots, prefix invariance, trend changes, wick and close breaks, ambiguous two-sided observations, gap reset, malformed-input rejection and local-only component checks passed.");
