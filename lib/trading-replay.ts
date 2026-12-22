// AFF-INT-004A: one hypothetical replay plan per run, using original synthetic prices only.
import {analyzeCandleCsv,displayCandlePrice,type Candle,type CandleAnalysis} from "./candle-evidence";
import {sessionReference} from "./replay-session";
export const replayVersion="AFF-INT-004A-v1";
const scale=100000000,quarter=15*60000,hour=4*quarter;
export const replayScenarios=[
  {id:"winter",label:"Winter session exercise",date:Date.UTC(2020,0,13),initial:52,levels:[100,103,108,104,99,103,112,106,101,107,116,109,104,108,114,119,113,108,105,111,106,102,98,103]},
  {id:"summer",label:"Summer session exercise",date:Date.UTC(2020,6,13),initial:48,levels:[110,106,102,108,112,104,99,103,107,101,96,104,108,102,99,105,112,107,103,109,114,106,100,104]},
  {id:"range",label:"Wide-range exercise",date:Date.UTC(2020,0,14),initial:52,levels:[100,104,108,102,98,104,109,101,97,103,110,104,100,104,98,108,100,107,96,103,110,101,98,104]}
] as const;
export type ReplayScenarioId=typeof replayScenarios[number]["id"];
type Direction="Buy"|"Sell";
export type ReplayPlanInput={direction:Direction;stop:string;target:string;rationale:string;invalidation:string};
type LockedPlan={direction:Direction;stop:number;target:number;rationale:string;invalidation:string;decisionIndex:number;decisionClose:number;decisionTime:string;structure15M:string;structure1H:string};
type Fill={index:number;price:number;risk:number;reward:number};
type Exit={index:number;price:number;reason:"Stop touched"|"Target touched"|"Gap through stop"|"Gap through target (capped at target)";r:number};
export type ReplayTrade={status:"queued"|"open"|"closed"|"ambiguous"|"rejected"|"end_unresolved";plan:LockedPlan;reason:string;fill?:Fill;exit?:Exit;resolvedIndex?:number};
export type ReplayState={scenarioId:ReplayScenarioId;visibleCount:number;trade:ReplayTrade|null};
export type ReplayView={analysis15M:CandleAnalysis;analysis1H:CandleAnalysis|null;visibleCount:number;total:number;asOf:number;sessions:ReturnType<typeof sessionReference>;trade:ReplayTrade|null};
const scenarioById=(id:ReplayScenarioId)=>replayScenarios.find(s=>s.id===id)??replayScenarios[0];
function iso(time:number){return new Date(time).toISOString().replace(".000Z","Z");}
const timestamp=(time:number)=>({time,timestamp:iso(time)});
function buildScenario(id:ReplayScenarioId):Candle[]{
  const scenario=scenarioById(id);
  const candles:Candle[]=[];
  let previous=scenario.levels[0]*scale;
  scenario.levels.forEach((level,h)=>{
    const start=previous,end=level*scale;
    for(let q=0;q<4;q++){
      const index=h*4+q,close=start+Math.round((end-start)*(q+1)/4);
      // Price gaps are intentionally possible even with contiguous timestamps.
      const open=id==="range"&&index===scenario.initial?previous+2*scale:previous;
      const wide=id==="range"&&index===scenario.initial+1?5*scale:0;
      const high=Math.max(open,close)+(1+(index%3)*.25)*scale+wide;
      const low=Math.min(open,close)-(1+((index+1)%3)*.25)*scale-wide;
      candles.push({...timestamp(scenario.date+index*quarter),open,high,low,close});
      previous=close;
    }
  });
  return candles;
}
export function createReplay(scenarioId:ReplayScenarioId):ReplayState{
  const scenario=scenarioById(scenarioId);
  return {scenarioId:scenario.id,visibleCount:scenario.initial,trade:null};
}
function csv(candles:Candle[]){
  return ["timestamp,open,high,low,close",...candles.map(c=>[c.timestamp,...[c.open,c.high,c.low,c.close].map(displayCandlePrice)].join(","))].join("\n");
}
export function aggregateClosedHourly(candles:Candle[]):Candle[]{
  const groups:Candle[]=[];
  // Only UTC-aligned groups containing all four consecutive closed 15-minute bars.
  for(let i=0;i+3<candles.length;i++){
    const first=candles[i];
    if(first.time%hour!==0)continue;
    const block=candles.slice(i,i+4);
    if(!block.every((c,j)=>c.time===first.time+j*quarter))continue;
    groups.push({...timestamp(first.time),open:first.open,high:Math.max(...block.map(c=>c.high)),low:Math.min(...block.map(c=>c.low)),close:block[3].close});
    i+=3;
  }
  return groups;
}
function calculate(candles:Candle[],frame:"15M"|"1H"){
  const result=analyzeCandleCsv(csv(candles),frame,true);
  return result.ok?result.analysis:null;
}
export function getReplayView(state:ReplayState):ReplayView{
  const all=buildScenario(state.scenarioId),candles=all.slice(0,state.visibleCount);
  const analysis15M=calculate(candles,"15M");
  if(!analysis15M)throw new Error("Original replay scenario failed validation.");
  const analysis1H=calculate(aggregateClosedHourly(candles),"1H");
  const asOf=candles[candles.length-1].time+quarter;
  return {analysis15M,analysis1H,visibleCount:candles.length,total:all.length,asOf,sessions:sessionReference(asOf),trade:state.trade};
}
function price(raw:unknown):number|null{
  if(typeof raw!=="string")return null;
  const value=raw.trim();
  if(!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/.test(value))return null;
  const [whole,fraction=""]=value.split(".");
  const n=Number(whole)*scale+Number(fraction.padEnd(8,"0"));
  return Number.isSafeInteger(n)&&n>0?n:null;
}
function inRange(direction:Direction,stop:number,entry:number,target:number){
  return direction==="Buy"?stop<entry&&entry<target:target<entry&&entry<stop;
}
export type PlanResult={ok:true;state:ReplayState}|{ok:false;error:string};
export function queueReplayPlan(state:ReplayState,input:ReplayPlanInput):PlanResult{
  const fail=(error:string):PlanResult=>({ok:false,error});
  if(state.trade)return fail("Only one plan is allowed per replay. Reset to start a new exercise.");
  const view=getReplayView(state);
  if(view.visibleCount>=view.total)return fail("No unrevealed candle remains for a hypothetical fill.");
  if(input.direction!=="Buy"&&input.direction!=="Sell")return fail("Choose a practice direction.");
  const stop=price(input.stop),target=price(input.target),entry=view.analysis15M.candles[view.visibleCount-1].close;
  if(stop===null||target===null||!inRange(input.direction,stop,entry,target))return fail("Stop and target must bracket the currently observed close in the chosen direction, using exact positive decimal prices.");
  if(typeof input.rationale!=="string"||typeof input.invalidation!=="string"||!input.rationale.trim()||!input.invalidation.trim()||input.rationale.length>800||input.invalidation.length>800)return fail("Record both your observed evidence and invalidation reasoning (1–800 characters each).");
  const plan:LockedPlan={direction:input.direction,stop,target,rationale:input.rationale.trim(),invalidation:input.invalidation.trim(),decisionIndex:view.visibleCount-1,decisionClose:entry,decisionTime:iso(view.asOf),structure15M:view.analysis15M.structure,structure1H:view.analysis1H?.structure??"Insufficient closed hourly candles"};
  return {ok:true,state:{...state,trade:{status:"queued",plan,reason:"Plan locked at the last revealed candle's close. A hypothetical fill can occur only at the next candle's open."}}};
}
function exitTrade(trade:ReplayTrade,fill:Fill,index:number,exitPrice:number,reason:Exit["reason"]):ReplayTrade{
  const signed=trade.plan.direction==="Buy"?exitPrice-fill.price:fill.price-exitPrice;
  return {...trade,status:"closed",fill,exit:{index,price:exitPrice,reason,r:signed/fill.risk},resolvedIndex:index,reason};
}
// No intrabar ordering inferred: dual-touch remains ambiguous, not an invented win/loss.
export function resolveReplayBar(trade:ReplayTrade,candle:Candle,index:number,isLast:boolean):ReplayTrade{
  if(trade.status!=="queued"&&trade.status!=="open")return trade;
  const {plan}=trade;
  const buy=plan.direction==="Buy";
  let fill=trade.fill;
  if(trade.status==="queued"){
    if(index!==plan.decisionIndex+1)return {...trade,status:"rejected",resolvedIndex:index,reason:"The required next candle was not available; no fill."};
    if(!inRange(plan.direction,plan.stop,candle.open,plan.target))return {...trade,status:"rejected",resolvedIndex:index,reason:"Next open was at or outside the locked stop/target bracket; no simulated fill."};
    fill={index,price:candle.open,risk:Math.abs(candle.open-plan.stop),reward:Math.abs(plan.target-candle.open)};
  }else if(!fill){
    return {...trade,status:"rejected",resolvedIndex:index,reason:"No valid fill was recorded."};
  }else{
    if(buy?candle.open<=plan.stop:candle.open>=plan.stop)return exitTrade(trade,fill,index,candle.open,"Gap through stop");
    if(buy?candle.open>=plan.target:candle.open<=plan.target)return exitTrade(trade,fill,index,plan.target,"Gap through target (capped at target)");
  }
  const stopTouched=buy?candle.low<=plan.stop:candle.high>=plan.stop;
  const targetTouched=buy?candle.high>=plan.target:candle.low<=plan.target;
  if(stopTouched&&targetTouched)return {...trade,status:"ambiguous",fill,resolvedIndex:index,reason:"Both stop and target were within one candle. Intrabar order is unknown; no realized result assigned."};
  if(stopTouched)return exitTrade(trade,fill,index,plan.stop,"Stop touched");
  if(targetTouched)return exitTrade(trade,fill,index,plan.target,"Target touched");
  if(isLast)return {...trade,status:"end_unresolved",fill,resolvedIndex:index,reason:"Replay ended without a decisive exit; no realized result assigned."};
  return {...trade,status:"open",fill,reason:"Hypothetical position remains open; no realized result yet."};
}
export function advanceReplay(state:ReplayState):ReplayState{
  const all=buildScenario(state.scenarioId),index=state.visibleCount;
  if(index>=all.length)return state;
  const trade=state.trade?resolveReplayBar(state.trade,all[index],index,index===all.length-1):null;
  return {...state,visibleCount:index+1,trade};
}
export function isResolved(trade:ReplayTrade|null){return !!trade&&["closed","ambiguous","rejected","end_unresolved"].includes(trade.status);}
export function buildReplayJournal(state:ReplayState,reflection:string):{ok:true;text:string}|{ok:false;error:string}{
  const trade=state.trade;
  if(!trade||!isResolved(trade))return {ok:false,error:"Wait until the practice plan has resolved or the replay has ended."};
  if(typeof reflection!=="string"||!reflection.trim()||reflection.length>1200)return {ok:false,error:"Write a post-exercise reflection (1–1200 characters)."};
  const view=getReplayView(state),p=trade.plan,fill=trade.fill,exit=trade.exit;
  const text=[
    "AFF UNIVERSITY — UNOFFICIAL SYNTHETIC REPLAY JOURNAL",replayVersion,
    "Synthetic educational exercise, not historical or live market data. No order placed, account changed, instructor review performed or official grade awarded.",
    "Scenario: "+scenarioById(state.scenarioId).label+"; revealed candles: "+view.visibleCount+" of "+view.total+"; as of "+iso(view.asOf),
    "Decision time: "+p.decisionTime+"; direction: "+p.direction+"; observed close: "+displayCandlePrice(p.decisionClose),
    "Locked stop: "+displayCandlePrice(p.stop)+"; target: "+displayCandlePrice(p.target),
    "Confirmed 15M structure at decision: "+p.structure15M,"Confirmed 1H structure at decision: "+p.structure1H,
    "Student rationale: "+JSON.stringify(p.rationale),"Student invalidation: "+JSON.stringify(p.invalidation),
    "Outcome: "+trade.status+" — "+trade.reason,
    "Hypothetical fill: "+(fill?displayCandlePrice(fill.price)+" (bar "+(fill.index+1)+")":"None"),
    "Hypothetical exit: "+(exit?displayCandlePrice(exit.price)+" (bar "+(exit.index+1)+"), "+exit.reason:"No decisive exit"),
    "Result in R (before costs): "+(exit?String(exit.r):"Not assigned"),
    "Student reflection: "+JSON.stringify(reflection.trim()),
    "Rules: next-open fill only if inside bracket, stop gaps at open, target gaps capped at target, dual-touch ambiguous. Fees, spreads, slippage, currency conversion, margin, probability and broker execution excluded. No financial return is implied.",
    "REVEALED DATA ONLY — UTC 15-minute candle start timestamps",csv(view.analysis15M.candles),"END OF UNOFFICIAL JOURNAL"
  ].join("\n");
  return {ok:true,text};
}
