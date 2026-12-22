// AFF-INT-005A: bounded public track identifiers and fixed internal navigation.
export const intelligenceTracks=[
  {id:"market-structure",title:"Market structure and multi-timeframe reasoning",description:"Explain confirmed swings, calculate candle evidence, then apply it in a synthetic replay.",practiceId:"market-structure",curriculumQuery:"market structure swing high swing low multi timeframe",chartAnchor:"quantitative-candle-lab",floorAnchor:"synthetic-replay-lab",chartLabel:"Calculate 1H / 15M evidence",floorLabel:"Apply in synthetic replay"},
  {id:"liquidity-sweep",title:"Liquidity, wick breaches and structural breaks",description:"Distinguish observations from claims about market intent; test competing interpretations against revealed candles.",practiceId:"liquidity-sweep",curriculumQuery:"liquidity sweep structural break candle close wick",chartAnchor:"quantitative-candle-lab",floorAnchor:"synthetic-replay-lab",chartLabel:"Compare wick and close breaches",floorLabel:"Practice without future candles"},
  {id:"risk-mathematics",title:"Risk mathematics and capital stewardship",description:"Explain loss budgets and uncertainty, document risk evidence, and compare hypothetical sizing and drawdown.",practiceId:"risk-mathematics",curriculumQuery:"risk capital position sizing stop loss drawdown",chartAnchor:"chart-evidence-intake",floorAnchor:"capital-preservation-lab",chartLabel:"Document risk evidence",floorLabel:"Explore capital preservation"}
] as const;
export type IntelligenceTrackId=typeof intelligenceTracks[number]["id"];
export type IntelligenceTrack=typeof intelligenceTracks[number];
export type IntelligenceStage="voice"|"chart"|"floor";
export function findIntelligenceTrack(id:unknown):IntelligenceTrack|null{return intelligenceTracks.find(track=>track.id===id)??null;}
export function trackFromSearch(search:string):IntelligenceTrack|null{
  return findIntelligenceTrack(new URLSearchParams(search).get("track"));
}
export function intelligenceLinks(track:IntelligenceTrack){
  // Only identifiers obtained by allowlist lookup are used by consumers.
  const value=encodeURIComponent(track.id);
  return {
    hub:"/ai-center?track="+value+"#intelligence-pathway",
    voice:"/voice-coach?track="+value+"#guided-practice-title",
    chart:"/chart-analyst?track="+value+"#"+track.chartAnchor,
    floor:"/trading-floor?track="+value+"#"+track.floorAnchor
  };
}
export type CountKey="voicePrompts"|"voiceResponses"|"chartChecklists"|"legacyChartReports"|"reviewRequests"|"publishedIdeas";
export type IntelligenceCounts=Record<CountKey,number|null>;
export type IntelligenceSnapshot={track:IntelligenceTrackId;counts:IntelligenceCounts;curriculum:{context:string;recommendations:{courseTitle:string;lessonTitle:string;href:string;reason:string}[]}};
export const countLabels:{key:CountKey;label:string;detail:string}[]=[
  {key:"voicePrompts",label:"Saved student voice/text prompts",detail:"Recorded prompt rows; not completed exercises."},
  {key:"voiceResponses",label:"Saved coach responses",detail:"Recorded responses; not verified knowledge."},
  {key:"chartChecklists",label:"Saved chart checklists",detail:"Unverified student evidence; not visual grades."},
  {key:"legacyChartReports",label:"Historical unverified chart records",detail:"Kept separately from new checklists."},
  {key:"reviewRequests",label:"Checklist instructor-review requests",detail:"Requests only; not completed review."},
  {key:"publishedIdeas",label:"Your published practice ideas",detail:"Community ideas; not replay results or trades."}
];
export function validLessonLink(href:unknown):href is string{return typeof href==="string"&&/^\/student-courses\/[1-9]\d{0,15}\/lessons\/[1-9]\d{0,15}$/.test(href);}
export function emptyCounts():IntelligenceCounts{return {voicePrompts:null,voiceResponses:null,chartChecklists:null,legacyChartReports:null,reviewRequests:null,publishedIdeas:null};}
