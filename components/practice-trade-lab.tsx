"use client";

import { useState } from "react";
import { evaluatePracticeTrade, type PracticeTrade } from "@/lib/practice-trade";

const empty: PracticeTrade = {direction:"Buy",entry:"",stop:"",target:""};
const fields = [{key:"entry",label:"Hypothetical entry"},{key:"stop",label:"Hypothetical stop"},{key:"target",label:"Hypothetical target"}] as const;

export function PracticeTradeLab() {
  const [plan,setPlan] = useState<PracticeTrade>(empty);
  const result = evaluatePracticeTrade(plan);
  const hasFields = Boolean(plan.entry || plan.stop || plan.target);
  const format = (value: number) => value.toLocaleString("en-US",{maximumSignificantDigits: 8});
  const inputClass = "w-full border border-gold-500/24 bg-navy-900 px-3 py-3 text-white outline-none focus:border-gold-400";
  return (
    <section className="terminal-panel p-5" aria-labelledby="practice-lab-heading">
      <h2 id="practice-lab-heading" className="text-xl font-semibold text-white">Trade plan practice laboratory</h2>
      <p className="mt-2 text-sm leading-6 text-ink/70">Enter hypothetical prices to check plan geometry and reward-to-risk before discussing a practice idea. This exercise uses no live market data, places no orders, and does not estimate the likelihood of profit.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-2 text-sm font-semibold text-ink/72">Practice direction
          <select className={inputClass} value={plan.direction} onChange={event=>setPlan(current=>({...current,direction:event.target.value==="Sell"?"Sell":"Buy"}))}>
            <option>Buy</option><option>Sell</option>
          </select>
        </label>
        {fields.map(field=><label key={field.key} className="grid gap-2 text-sm font-semibold text-ink/72">{field.label}
          <input className={inputClass} inputMode="decimal" maxLength={15} value={plan[field.key]} onChange={event=>setPlan(current=>({...current,[field.key]:event.target.value}))}/>
        </label>)}
      </div>
      <div className="mt-4" aria-live="polite">
        {result.ok ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {[["Stop distance (price units)",format(result.riskDistance)],["Target distance (price units)",format(result.rewardDistance)],["Reward / risk",format(result.rewardRisk)+" R"]].map(([label,value])=><div className="border border-gold-500/24 bg-navy-950 p-3" key={label}><p className="text-xs text-ink/70">{label}</p><p className="mt-1 text-xl font-semibold text-white">{value}</p></div>)}
          </div>
        ) : <p className="text-sm text-ink/70">{hasFields ? result.reason : "Enter three prices to calculate a hypothetical ratio."}</p>}
      </div>
      <p className="mt-3 text-xs leading-5 text-ink/65">Distances exclude fees, spreads, slippage and conversion. A valid ratio does not mean a trade is suitable or likely to succeed. Values stay in this page and are not published.</p>
      <button className="mt-3 border border-gold-500/30 px-3 py-2 text-sm font-semibold text-gold-300" type="button" onClick={()=>setPlan(empty)}>Clear practice plan</button>
    </section>
  );
}
