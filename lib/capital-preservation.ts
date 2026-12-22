// AFF-INT-004B: fictional USD-denominated classroom models only.
// BigInt rational arithmetic prevents binary floating-point rounding from exceeding a modeled cap.
const ZERO=BigInt(0),ONE=BigInt(1),HUNDRED=BigInt(100),THOUSAND=BigInt(1000),TEN_THOUSAND=BigInt(10000);
export const capitalModelVersion="AFF-INT-004B-v1";
export const riskPairs=["EUR/USD","AUD/USD","USD/JPY"] as const;
export const unitSteps=["1","100","1000","10000"] as const;
export type RiskPair=typeof riskPairs[number];
export type RiskInputs={pair:RiskPair;capitalUsd:string;riskPercent:string;aggregatePercent:string;existingRiskUsd:string;stopPips:string;bufferPips:string;costPer1000Usd:string;jpyPerUsd:string;increment:string};
export const exampleRiskInputs:RiskInputs={pair:"EUR/USD",capitalUsd:"10000",riskPercent:"1",aggregatePercent:"2",existingRiskUsd:"0",stopPips:"20",bufferPips:"0",costPer1000Usd:"0",jpyPerUsd:"150",increment:"1000"};
export type SizingResult={ok:true;capitalCents:string;requestedCents:string;aggregateCapCents:string;existingCents:string;headroomCents:string;usableCents:string;units:string;equivalentLots:string;stopOnlyCents:string;modeledLossCents:string;combinedCents:string;remainingCents:string;pipSize:string;reason:string}|{ok:false;error:string};

function fixed(raw:unknown,decimals:number,maxIntegerDigits:number):bigint|null{
  if(typeof raw!=="string"||raw.length>30)return null;
  const value=raw.trim();
  const pattern=new RegExp("^(?:0|[1-9]\\d{0,"+(maxIntegerDigits-1)+"})(?:\\.\\d{1,"+decimals+"})?$");
  if(!pattern.test(value))return null;
  const [whole,fraction=""]=value.split(".");
  return BigInt(whole+fraction.padEnd(decimals,"0"));
}
function ceilDiv(n:bigint,d:bigint){return (n+d-ONE)/d;}
function min(a:bigint,b:bigint){return a<b?a:b;}
function positiveHeadroom(cap:bigint,used:bigint){return cap>used?cap-used:ZERO;}
function decimal(value:bigint,places:number):string{
  const digits=value.toString().padStart(places+1,"0");
  return digits.slice(0,-places)+"."+digits.slice(-places);
}
export function formatUsdCents(cents:string):string{
  const value=decimal(BigInt(cents),2);
  const [whole,fraction]=value.split(".");
  return "$"+whole.replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+fraction;
}
export function formatPracticeUnits(units:string):string{return units.replace(/\B(?=(\d{3})+(?!\d))/g,",");}
function validPercent(value:bigint|null,allowZero=false):value is bigint{return value!==null&&(allowZero?value>=ZERO:value>ZERO)&&value<=TEN_THOUSAND;}

export function evaluateRiskSizing(input:RiskInputs):SizingResult{
  const fail=(error:string):SizingResult=>({ok:false,error});
  if(!input||typeof input!=="object"||!riskPairs.some(p=>p===input.pair))return fail("Select a supported illustrative currency pair.");
  if(!unitSteps.some(s=>s===input.increment))return fail("Select an illustrative whole-unit increment.");
  const capital=fixed(input.capitalUsd,2,9),requestedPct=fixed(input.riskPercent,2,3),aggregatePct=fixed(input.aggregatePercent,2,3),existing=fixed(input.existingRiskUsd,2,9);
  if(capital===null||capital<=ZERO||!validPercent(requestedPct)||!validPercent(aggregatePct,true)||existing===null)return fail("Enter positive fictional capital, a per-plan percentage above 0 and at most 100, a combined cap from 0 to 100, and nonnegative existing planned loss.");
  const stop=fixed(input.stopPips,2,6),buffer=fixed(input.bufferPips,2,6),fee=fixed(input.costPer1000Usd,2,6);
  if(stop===null||stop<=ZERO||buffer===null||fee===null)return fail("Enter a positive hypothetical stop distance, a nonnegative extra pip allowance and nonnegative assumed dollar cost per 1,000 units.");
  const isJPY=input.pair==="USD/JPY",rate=isJPY?fixed(input.jpyPerUsd,4,6):null;
  if(isJPY&&(rate===null||rate<=ZERO))return fail("Enter a positive, explicitly hypothetical JPY per USD conversion rate (up to four decimal places).");
  // Per-unit modeled market loss as a fraction of one US cent:
  // USD quote: hundredth-pips / 10,000; JPY quote: hundredth-pips * 100 / rate scaled 1e4.
  const marketDen=isJPY?rate!:TEN_THOUSAND;
  const factor=isJPY?HUNDRED:ONE;
  const totalMarketNum=(stop+buffer)*factor;
  const numerator=totalMarketNum*THOUSAND+fee*marketDen;
  const denominator=marketDen*THOUSAND;
  const requested=capital*requestedPct/TEN_THOUSAND,aggregateCap=capital*aggregatePct/TEN_THOUSAND;
  const headroom=positiveHeadroom(aggregateCap,existing),budget=min(requested,headroom);
  const step=BigInt(input.increment);
  const units=(budget*denominator/numerator/step)*step;
  const stopOnly=ceilDiv(units*stop*factor,marketDen);
  const modeled=ceilDiv(units*numerator,denominator);
  const combined=existing+modeled,remaining=positiveHeadroom(aggregateCap,combined);
  const reason=units===ZERO?(headroom===ZERO?"No remaining room under the chosen combined planned-loss cap.":budget===ZERO?"The selected per-plan budget rounds down to zero cents.":"Even one selected unit increment exceeds the available modeled budget."):"Rounded down to the chosen unit increment under the modeled budget.";
  return {ok:true,capitalCents:String(capital),requestedCents:String(requested),aggregateCapCents:String(aggregateCap),existingCents:String(existing),headroomCents:String(headroom),usableCents:String(budget),units:String(units),equivalentLots:decimal(units,5),stopOnlyCents:String(stopOnly),modeledLossCents:String(modeled),combinedCents:String(combined),remainingCents:String(remaining),pipSize:isJPY?"0.01 JPY":"0.0001 USD",reason};
}

export type DrawdownInputs={capitalUsd:string;riskPercent:string;losses:string;lossMultiplier:string};
export type DrawdownRow={losses:number;fixedCents:string;recalculatedCents:string};
type DrawdownSummary={endingCents:string;drawdownCents:string;drawdownPercent:string;recoveryPercent:string|null};
export type DrawdownResult={ok:true;rows:DrawdownRow[];fixed:DrawdownSummary;recalculated:DrawdownSummary;startingCents:string;initialBudgetCents:string;lossMultiplier:string}|{ok:false;error:string};
function roundedPercent(n:bigint,d:bigint):string{
  return decimal((n*TEN_THOUSAND+d/BigInt(2))/d,2)+"%";
}
function summary(start:bigint,end:bigint):DrawdownSummary{
  const lost=start-end;
  return {endingCents:String(end),drawdownCents:String(lost),drawdownPercent:roundedPercent(lost,start),recoveryPercent:end===ZERO?null:roundedPercent(lost,end)};
}
export function modelLossStreak(input:DrawdownInputs):DrawdownResult{
  const fail=(error:string):DrawdownResult=>({ok:false,error});
  if(!input||typeof input!=="object")return fail("Enter a fictional loss-streak scenario.");
  const start=fixed(input.capitalUsd,2,9),risk=fixed(input.riskPercent,2,3),multiplier=fixed(input.lossMultiplier,2,2);
  if(start===null||start<=ZERO||!validPercent(risk)||multiplier===null||multiplier<HUNDRED||multiplier>BigInt(1000))return fail("Use positive fictional capital, 0.01–100% planned loss, and a 1.00–10.00× modeled realized-loss multiplier.");
  if(typeof input.losses!=="string"||!/^(?:[1-9]|[1-4]\d|50)$/.test(input.losses))return fail("Select one to fifty hypothetical consecutive losses.");
  const count=Number(input.losses),initialBudget=start*risk/TEN_THOUSAND;
  let fixedEquity=start,remainingEquity=start;
  const rows:DrawdownRow[]=[{losses:0,fixedCents:String(start),recalculatedCents:String(start)}];
  for(let n=1;n<=count;n++){
    const fixedLoss=ceilDiv(initialBudget*multiplier,HUNDRED);
    const remainingBudget=remainingEquity*risk/TEN_THOUSAND;
    const remainingLoss=ceilDiv(remainingBudget*multiplier,HUNDRED);
    // Explicit instructional floor, not a guarantee that losses in a real account stop at zero.
    fixedEquity-=min(fixedLoss,fixedEquity);
    remainingEquity-=min(remainingLoss,remainingEquity);
    rows.push({losses:n,fixedCents:String(fixedEquity),recalculatedCents:String(remainingEquity)});
  }
  return {ok:true,rows,fixed:summary(start,fixedEquity),recalculated:summary(start,remainingEquity),startingCents:String(start),initialBudgetCents:String(initialBudget),lossMultiplier:decimal(multiplier,2)};
}


export function buildCapitalPracticeWorksheet(sizingInput:RiskInputs,stressInput:DrawdownInputs,reflection:string):{ok:true;text:string}|{ok:false;error:string}{
  const sizing=evaluateRiskSizing(sizingInput),stress=modelLossStreak(stressInput);
  if(!sizing.ok)return {ok:false,error:sizing.error};
  if(!stress.ok)return {ok:false,error:stress.error};
  if(typeof reflection!=="string"||!reflection.trim()||reflection.length>1200)return {ok:false,error:"Write a fictional exercise reflection (1–1200 characters)."};
  return {ok:true,text:[
    "AFF UNIVERSITY — THE MATHEMATICS OF SURVIVAL",
    "UNOFFICIAL FICTIONAL CAPITAL PRACTICE WORKSHEET | "+capitalModelVersion,
    "Educational model; no actual account, order, grade or instructor review.",
    "POSITION-SIZING ILLUSTRATION (USD)",
    "Pair: "+sizingInput.pair+"; fictional capital: "+formatUsdCents(sizing.capitalCents),
    "Per-plan planned-loss percent: "+sizingInput.riskPercent+"; combined planned-loss cap percent: "+sizingInput.aggregatePercent+"; existing assumed loss: "+formatUsdCents(sizing.existingCents),
    "Pip size: "+sizing.pipSize+"; stop pips: "+sizingInput.stopPips+"; extra modeled adverse pips: "+sizingInput.bufferPips+"; assumed proportional round-trip USD cost per 1,000 units: "+sizingInput.costPer1000Usd,
    ...(sizingInput.pair==="USD/JPY"?["Hypothetical fixed JPY per USD conversion: "+sizingInput.jpyPerUsd]:[]),
    "Unit increment: "+sizingInput.increment+"; usable budget: "+formatUsdCents(sizing.usableCents)+"; hypothetical base units: "+sizing.units+"; 100,000-unit equivalents: "+sizing.equivalentLots,
    "Modeled stop-only loss: "+formatUsdCents(sizing.stopOnlyCents)+"; modeled loss with allowance and cost: "+formatUsdCents(sizing.modeledLossCents)+"; combined modeled planned loss: "+formatUsdCents(sizing.combinedCents),
    "Decision note: "+sizing.reason,
    "",
    "SEPARATE LOSS-STREAK STRESS EXERCISE",
    "Starting fictional capital: "+formatUsdCents(stress.startingCents)+"; per-loss planned percent: "+stressInput.riskPercent+"; loss multiplier: "+stress.lossMultiplier+"x; count: "+stressInput.losses,
    "Fixed starting budget: end "+formatUsdCents(stress.fixed.endingCents)+", drawdown "+stress.fixed.drawdownPercent+", mathematical recovery "+(stress.fixed.recoveryPercent??"undefined at zero"),
    "Recalculated remaining-equity budget: end "+formatUsdCents(stress.recalculated.endingCents)+", drawdown "+stress.recalculated.drawdownPercent+", mathematical recovery "+(stress.recalculated.recoveryPercent??"undefined at zero"),
    "Loss number,Fixed budget remaining USD,Recalculated budget remaining USD",
    ...stress.rows.map(row=>[row.losses,decimal(BigInt(row.fixedCents),2),decimal(BigInt(row.recalculatedCents),2)].join(",")),
    "",
    "Student reflection (unevaluated): "+JSON.stringify(reflection.trim()),
    "Model limits: fixed conversion, linear assumed costs, no live quotes, real execution, leverage, margin, notional/correlation model, or probabilities. Actual loss may exceed planned loss, including beyond equity. The stress model floors balance at zero and rounds budgets down and modeled losses up to cents. Recovery percentages are arithmetic, not forecasts. Editable local file, not an institutional submission.",
    "END OF UNOFFICIAL WORKSHEET"
  ].join("\n")};
}
