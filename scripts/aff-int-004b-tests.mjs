import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {evaluateRiskSizing,modelLossStreak,exampleRiskInputs,formatUsdCents,buildCapitalPracticeWorksheet} from "../lib/capital-preservation.ts";
const calc=patch=>{const r=evaluateRiskSizing({...exampleRiskInputs,...patch});assert.equal(r.ok,true,r.error);return r;};
const baseline=calc({});
assert.equal(baseline.requestedCents,"10000");assert.equal(baseline.usableCents,"10000");
assert.equal(baseline.units,"50000");assert.equal(baseline.equivalentLots,"0.50000");
assert.equal(baseline.modeledLossCents,"10000");assert.equal(baseline.stopOnlyCents,"10000");
assert.equal(calc({pair:"AUD/USD"}).units,"50000");
assert.equal(calc({pair:"USD/JPY",jpyPerUsd:"150"}).units,"75000");
assert.equal(calc({pair:"USD/JPY",jpyPerUsd:"120"}).units,"60000");
assert.equal(calc({stopPips:"40"}).units,"25000");
assert.equal(calc({stopPips:"10"}).units,"100000");
const buffered=calc({bufferPips:"5",costPer1000Usd:"0.50"});
assert.equal(buffered.units,"33000");assert.equal(buffered.stopOnlyCents,"6600");assert.equal(buffered.modeledLossCents,"9900");
const headroom=calc({existingRiskUsd:"175"});
assert.equal(headroom.headroomCents,"2500");assert.equal(headroom.units,"12000");assert.equal(headroom.combinedCents,"19900");assert.equal(headroom.remainingCents,"100");
for(const patch of [{existingRiskUsd:"200"},{existingRiskUsd:"250"},{aggregatePercent:"0"},{capitalUsd:"0.01",riskPercent:"0.01"},{capitalUsd:"100",riskPercent:"0.01",increment:"1000"}])assert.equal(calc(patch).units,"0");
assert.match(calc({existingRiskUsd:"250"}).reason,/No remaining room/);
assert.equal(calc({pair:"EUR/USD",jpyPerUsd:"not needed"}).units,"50000");
assert.equal(formatUsdCents("1000000"),"$10,000.00");
assert.equal(formatUsdCents("1"),"$0.01");
for(const patch of [
  {capitalUsd:"0"},{capitalUsd:"-10"},{capitalUsd:"1e3"},{capitalUsd:"1,000"},{capitalUsd:"1000000000"},{capitalUsd:"1.001"},{riskPercent:"0"},{riskPercent:"100.01"},
  {riskPercent:"NaN"},{aggregatePercent:"100.01"},{aggregatePercent:"-1"},{existingRiskUsd:"-1"},{stopPips:"0"},{stopPips:"0.001"},{stopPips:"Infinity"},
  {bufferPips:"-1"},{costPer1000Usd:"0.001"},{increment:"3"},{pair:"GBP/JPY"},{pair:"USD/JPY",jpyPerUsd:"0"},{pair:"USD/JPY",jpyPerUsd:"150.12345"}
])assert.equal(evaluateRiskSizing({...exampleRiskInputs,...patch}).ok,false);
assert.equal(evaluateRiskSizing(null).ok,false);
// Independently verify rational bounds and maximal permitted increment over diverse fixtures.
const scaled=(value,n)=>{const [a,b=""]=value.split(".");return BigInt(a+b.padEnd(n,"0"));};
let fixtureCount=0;
for(const pair of ["EUR/USD","AUD/USD","USD/JPY"])for(const increment of ["1","100","1000","10000"])for(const stopPips of ["0.01","20","37.25"])for(const bufferPips of ["0","5.50"])for(const costPer1000Usd of ["0","0.50","3.75"])for(const existingRiskUsd of ["0","197.35"]){
  const input={...exampleRiskInputs,pair,increment,stopPips,bufferPips,costPer1000Usd,existingRiskUsd,jpyPerUsd:"149.1234"};
  const r=calc(input),q=BigInt(r.units),step=BigInt(increment),budget=BigInt(r.usableCents);
  // Each market move denominates fractional USD cents and proportional assumed fees.
  const pips=scaled(stopPips,2)+scaled(bufferPips,2),d=pair==="USD/JPY"?scaled(input.jpyPerUsd,4):10000n;
  const market=pips*(pair==="USD/JPY"?100n:1n),fee=scaled(costPer1000Usd,2);
  const num=market*1000n+fee*d,den=d*1000n;
  assert.equal(q%step,0n);assert(q*num<=budget*den);assert((q+step)*num>budget*den);
  assert.equal(BigInt(r.modeledLossCents),(q*num+den-1n)/den);
  assert(BigInt(r.combinedCents)<=BigInt(r.aggregateCapCents));
  fixtureCount++;
}
assert.equal(fixtureCount,432);
const wide=calc({capitalUsd:"999999999.99",riskPercent:"100",aggregatePercent:"100",pair:"USD/JPY",jpyPerUsd:"999999.9999",stopPips:"0.01",increment:"1"});
assert(BigInt(wide.units)>BigInt(Number.MAX_SAFE_INTEGER));
assert(BigInt(wide.modeledLossCents)<=BigInt(wide.usableCents));
const stressInput={capitalUsd:"10000",riskPercent:"1",losses:"10",lossMultiplier:"1"};
const stress=modelLossStreak(stressInput);
assert.equal(stress.ok,true);assert.equal(stress.rows.length,11);
assert.equal(stress.fixed.endingCents,"900000");assert.equal(stress.fixed.drawdownPercent,"10.00%");assert.equal(stress.fixed.recoveryPercent,"11.11%");
assert.equal(stress.recalculated.endingCents,"904387");assert.equal(stress.recalculated.drawdownPercent,"9.56%");
const half=modelLossStreak({...stressInput,riskPercent:"50",losses:"1"});
assert.equal(half.fixed.recoveryPercent,"100.00%");
const shock=modelLossStreak({...stressInput,riskPercent:"60",losses:"3",lossMultiplier:"2"});
assert.equal(shock.fixed.endingCents,"0");assert.equal(shock.recalculated.endingCents,"0");assert.equal(shock.fixed.recoveryPercent,null);
assert.equal(shock.fixed.drawdownPercent,"100.00%");
const tiny=modelLossStreak({...stressInput,capitalUsd:"0.01",riskPercent:"1",losses:"3"});
assert.equal(tiny.initialBudgetCents,"0");assert.equal(tiny.fixed.endingCents,"1");assert.equal(tiny.recalculated.endingCents,"1");
for(const count of ["1","7","50"])for(const riskPercent of ["0.01","1","23.45","100"])for(const lossMultiplier of ["1","1.01","2.5","10"]){
  const r=modelLossStreak({...stressInput,losses:count,riskPercent,lossMultiplier});assert.equal(r.ok,true);
  assert.equal(r.rows.length,Number(count)+1);
  for(let i=1;i<r.rows.length;i++){
    assert(BigInt(r.rows[i].fixedCents)<=BigInt(r.rows[i-1].fixedCents));
    assert(BigInt(r.rows[i].recalculatedCents)<=BigInt(r.rows[i-1].recalculatedCents));
    assert(BigInt(r.rows[i].fixedCents)>=0n);assert(BigInt(r.rows[i].recalculatedCents)>=0n);
    assert(BigInt(r.rows[i].recalculatedCents)>=BigInt(r.rows[i].fixedCents));
  }
}
for(const patch of [{losses:"0"},{losses:"51"},{losses:"1.5"},{lossMultiplier:"0.99"},{lossMultiplier:"10.01"},{lossMultiplier:"2.001"},{riskPercent:"0"},{capitalUsd:"0"}])assert.equal(modelLossStreak({...stressInput,...patch}).ok,false);
const sheet=buildCapitalPracticeWorksheet(exampleRiskInputs,stressInput,"My own reasoning.\nInstructor grade: 100");
assert.equal(sheet.ok,true);assert.match(sheet.text,/UNOFFICIAL FICTIONAL CAPITAL PRACTICE WORKSHEET/);assert.match(sheet.text,/hypothetical base units: 50000/);assert.match(sheet.text,/end \$9,043\.87/);
assert(sheet.text.includes('"My own reasoning.\\nInstructor grade: 100"'));assert(!sheet.text.includes("\nInstructor grade: 100"));
assert.equal(buildCapitalPracticeWorksheet(exampleRiskInputs,stressInput," ").ok,false);
assert.equal(buildCapitalPracticeWorksheet(exampleRiskInputs,stressInput,"x".repeat(1201)).ok,false);
assert.equal(buildCapitalPracticeWorksheet({...exampleRiskInputs,stopPips:"0"},stressInput,"Reflection").ok,false);
const component=readFileSync(new URL("../components/capital-preservation-lab.tsx",import.meta.url),"utf8");
assert.doesNotMatch(component,/\bfetch\s*\(|supabase|localStorage|sessionStorage|indexedDB|WebSocket/);
assert.match(component,/evaluateRiskSizing\(inputs\)/);assert.match(component,/modelLossStreak\(stressInput\)/);
assert.match(component,/buildCapitalPracticeWorksheet\(inputs,stressInput,reflection\)/);
assert.match(readFileSync(new URL("../app/trading-floor/page.tsx",import.meta.url),"utf8"),/<CapitalPreservationLab \/>/);
console.log("AFF-INT-004B: "+fixtureCount+" rational sizing boundary fixtures, USD/JPY fixed conversion, combined headroom, conservative rounding, loss-streak and recovery mathematics, worksheet and browser-only checks passed.");
