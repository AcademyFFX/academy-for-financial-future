import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeChartSubmission } from "../lib/chart-analyst.ts";
import { normalizeChartReport } from "../lib/chart-report.ts";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const regular = analyzeChartSubmission({fileName:"chart.png", platform:"TradingView", studentNotes:"NFP news"});
const review = analyzeChartSubmission({fileName:"chart.pdf", platform:"MT5", drMoricetteReviewMode:true});
for (const result of [regular, review]) {
  assert.equal(result.overallGrade, null);
  assert.equal(result.riskRating, "Not assessed");
  assert.equal(result.sections.length, 10);
  assert(result.sections.every(s => s.grade === "Not assessed"));
  assert.match(result.summary, /not been examined/);
}
assert.match(review.summary, /no instructor review has been completed/i);
const legacy = normalizeChartReport({id:1, file_name:"chart.png", overall_grade:84, risk_rating:"Moderate", public_url:"https://example.com/legacy.png"});
assert.equal(legacy.overall_grade, null);
assert.equal(legacy.risk_rating, "Not assessed");
assert.equal(legacy.analysis_status, "legacy_unverified");
assert.equal(legacy.public_url, null);
const checklist = normalizeChartReport({id:2, file_name:"chart.png", analysis_status:"checklist_only", sections:regular.sections}, "https://example.com/signed.png");
assert.equal(checklist.analysis_status, "checklist_only");
assert(checklist.sections.every(s=>s.grade==="Not assessed"));
const sql = read("docs/aff-int-001/restore-candidate.sql");
assert.equal((sql.match(/^create table public\./gm) ?? []).length,10);
assert.equal((sql.match(/enable row level security/g) ?? []).length,10);
assert.doesNotMatch(sql,/insert into storage\.buckets|delete from |truncate |drop table /i);
assert.match(sql,/revoke all on function public\.aff_int_save_voice_exchange[^;]+from public,anon,authenticated/);
assert.match(sql,/revoke all on function public\.aff_int_save_chart_checklist[^;]+from public,anon,authenticated/);
assert.match(sql,/check \(analysis_status <> 'checklist_only' or \(overall_grade is null/);
assert.match(read("app/api/chart-analyst/route.ts"),/path.startsWith\(user.id \+ "\/"\)/);
assert.match(read("app/api/voice-coach/route.ts"),/if \(saveError\).*status: 503/);
assert.doesNotMatch(read("app/trading-floor/page.tsx"),/Live Market Wall|status: "Bullish"|status: "Bearish"/);
assert.match(read("app/executive-command-center/page.tsx"),/Voice Coach source unavailable/);
assert.equal(JSON.parse(read("vercel.json")).git.deploymentEnabled["dev/aff-int-001-integrity"],false);
console.log("AFF-INT-001: checklist, legacy normalization, access/SQL source guards, dashboard honesty and deployment guard checks passed.");
