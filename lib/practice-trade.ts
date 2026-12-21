// Hypothetical geometry only: not a market feed, forecast, execution service, or position size calculator.
export type PracticeTrade = {direction: "Buy" | "Sell"; entry: string; stop: string; target: string};
export type PracticeTradeResult =
  | {ok: false; reason: string}
  | {ok: true; riskDistance: number; rewardDistance: number; rewardRisk: number};

// Eight decimal places, at most six integer digits: scaled integers remain exact in JS.
function parsePrice(raw: string): number | null {
  const value = raw.trim();
  if (!/^(?:\d{1,6}(?:\.\d{1,8})?|\.\d{1,8})$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const ticks = Number((whole || "0") + fraction.padEnd(8, "0"));
  return Number.isSafeInteger(ticks) && ticks > 0 ? ticks : null;
}

export function evaluatePracticeTrade(input: PracticeTrade): PracticeTradeResult {
  if (input.direction !== "Buy" && input.direction !== "Sell") return {ok: false, reason: "Choose Buy or Sell."};
  const entry = parsePrice(input.entry), stop = parsePrice(input.stop), target = parsePrice(input.target);
  if (entry === null || stop === null || target === null) return {ok: false, reason: "Enter three positive decimal prices (up to six integer and eight decimal digits)."};
  const riskDistance = input.direction === "Buy" ? entry - stop : stop - entry;
  const rewardDistance = input.direction === "Buy" ? target - entry : entry - target;
  if (riskDistance <= 0 || rewardDistance <= 0) return {ok: false, reason: input.direction === "Buy" ? "For a hypothetical buy, stop < entry < target." : "For a hypothetical sell, target < entry < stop."};
  const rewardRisk = rewardDistance / riskDistance;
  if (!Number.isFinite(rewardRisk)) return {ok: false, reason: "The entered prices are too close to calculate reliably."};
  return {ok: true,riskDistance: riskDistance / 1e8,rewardDistance: rewardDistance / 1e8,rewardRisk};
}
