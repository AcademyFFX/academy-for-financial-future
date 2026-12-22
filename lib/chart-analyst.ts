export type ChartAnalystSection = {
  title: string;
  finding: string;
  grade: "Developing" | "Competent" | "Professional" | "Institutional" | "Not assessed";
  action: string;
  evidence?: ChartEvidenceEntry[];
};

export type ChartAnalysisResult = {
  summary: string;
  overallGrade: null;
  riskRating: "Not assessed";
  sections: ChartAnalystSection[];
};

export const chartAnalysisSections = [
  "Market Structure",
  "Trend Analysis",
  "Liquidity Mapping",
  "BOS Detection",
  "CHOCH Detection",
  "Fair Value Gap Detection",
  "Order Block Detection",
  "Risk Management Evaluation",
  "Trade Grading",
  "Forex Anatomy Concept Mapping"
];


export const chartTimeframes = ["1M","5M","15M","30M","1H","4H","1D","1W","Other"] as const;
export const maxChartEvidenceEntries = 8;
export type ChartEvidenceLocation = {kind:"image";x:number;y:number}|{kind:"pdf";page:number};
export type ChartEvidenceEntry = {
  section:string;
  pointNumber?:number;
  location:ChartEvidenceLocation;
  observation:string;
  interpretation:string;
  counterEvidence:string;
};
export type ChartEvidencePacket={instrument:string;timeframe:string;entries:ChartEvidenceEntry[]};
export type ChartEvidenceValidation={ok:true;evidence:ChartEvidencePacket|null}|{ok:false;error:string};

export function chartEvidenceFileKind(fileName:string):"image"|"pdf"|null{
  return /\.(png|jpe?g)$/i.test(fileName)?"image":/\.pdf$/i.test(fileName)?"pdf":null;
}
export function chartEvidenceMime(fileName:string):string|null{
  return /\.png$/i.test(fileName)?"image/png":/\.jpe?g$/i.test(fileName)?"image/jpeg":/\.pdf$/i.test(fileName)?"application/pdf":null;
}
function safeEvidenceText(value:unknown):string{
  return typeof value==="string"?value.trim():"";
}
export function validateChartEvidence(input:unknown,fileName:string):ChartEvidenceValidation{
  const fail=(error:string):ChartEvidenceValidation=>({ok:false,error});
  if(input===undefined||input===null)return {ok:true,evidence:null};
  if(typeof input!=="object"||Array.isArray(input))return fail("Invalid evidence packet.");
  const row=input as Record<string,unknown>;
  if(typeof row.instrument!=="string"||typeof row.timeframe!=="string"||!Array.isArray(row.entries))return fail("Invalid evidence packet.");
  const instrument=row.instrument.trim(),timeframe=row.timeframe.trim();
  if(!instrument&&!timeframe&&!row.entries.length)return {ok:true,evidence:null};
  if(!/^[A-Za-z0-9][A-Za-z0-9 ./_-]{0,29}$/.test(instrument)||!chartTimeframes.some(item=>item===timeframe))return fail("Enter the instrument and choose a timeframe.");
  const kind=chartEvidenceFileKind(fileName);
  if(!kind||row.entries.length<1||row.entries.length>maxChartEvidenceEntries)return fail("Add between one and eight chart observations.");
  const entries:ChartEvidenceEntry[]=[];
  for(const raw of row.entries){
    if(!raw||typeof raw!=="object"||Array.isArray(raw))return fail("Invalid observation.");
    const item=raw as Record<string,unknown>;
    if(typeof item.section!=="string"||!chartAnalysisSections.includes(item.section))return fail("Choose a valid evidence category.");
    const observation=safeEvidenceText(item.observation),interpretation=safeEvidenceText(item.interpretation),counterEvidence=safeEvidenceText(item.counterEvidence);
    if([observation,interpretation,counterEvidence].some(value=>!value||value.length>400))return fail("Each point needs an observation, interpretation and counter-evidence (1–400 characters each).");
    if(!item.location||typeof item.location!=="object"||Array.isArray(item.location))return fail("Provide a chart location.");
    const loc=item.location as Record<string,unknown>;
    let location:ChartEvidenceLocation;
    if(kind==="image"&&loc.kind==="image"&&typeof loc.x==="number"&&typeof loc.y==="number"&&Number.isInteger(loc.x)&&Number.isInteger(loc.y)&&loc.x>=0&&loc.x<=10000&&loc.y>=0&&loc.y<=10000)location={kind:"image",x:loc.x,y:loc.y};
    else if(kind==="pdf"&&loc.kind==="pdf"&&typeof loc.page==="number"&&Number.isInteger(loc.page)&&loc.page>=1&&loc.page<=500)location={kind:"pdf",page:loc.page};
    else return fail("Provide a valid image marker or PDF page reference matching the uploaded file.");
    entries.push({section:item.section,pointNumber:entries.length+1,location,observation,interpretation,counterEvidence});
  }
  return {ok:true,evidence:{instrument,timeframe,entries}};
}

const sectionGuidance: Record<string, { finding: string; action: string }> = {
  "Market Structure": {
    finding: "Identify higher highs, higher lows, lower highs, and lower lows before choosing directional bias.",
    action: "Mark the most recent swing high, swing low, and current structural range."
  },
  "Trend Analysis": {
    finding: "Trend quality should be confirmed across the active trading timeframe and one higher timeframe.",
    action: "Label bullish, bearish, or ranging conditions before planning execution."
  },
  "Liquidity Mapping": {
    finding: "Liquidity usually rests above obvious highs, below obvious lows, and near equal highs or equal lows.",
    action: "Circle buy-side and sell-side liquidity before entering a trade idea."
  },
  "BOS Detection": {
    finding: "A break of structure should close beyond a meaningful swing point, not only wick through it.",
    action: "Confirm the candle close and retest zone before grading the break."
  },
  "CHOCH Detection": {
    finding: "A change of character suggests a possible shift from continuation into reversal or distribution.",
    action: "Compare the CHOCH candle with prior structure and the liquidity event that preceded it."
  },
  "Fair Value Gap Detection": {
    finding: "Fair value gaps represent imbalance zones that may act as draw-on-price or mitigation areas.",
    action: "Highlight clean three-candle imbalances and note whether price has already mitigated them."
  },
  "Order Block Detection": {
    finding: "A quality order block should be connected to displacement, liquidity, and a structural break.",
    action: "Only grade an order block after validating the move it created."
  },
  "Risk Management Evaluation": {
    finding: "Risk should be planned from invalidation, stop placement, position size, and reward-to-risk.",
    action: "Write the entry, stop loss, take profit, and maximum risk before execution."
  },
  "Trade Grading": {
    finding: "A professional setup requires clear bias, liquidity logic, execution model, and risk discipline.",
    action: "Grade the trade A, B, C, or no-trade based on checklist completion."
  },
  "Forex Anatomy Concept Mapping": {
    finding: "Map the chart to the AFF anatomy model: skeleton, muscles, blood flow, nervous system, heart, clock, skin, and brain.",
    action: "Name which Forex Anatomy concept is most visible on the chart."
  }
};

export function analyzeChartSubmission(input: {
  fileName: string;
  platform: string;
  studentNotes?: string;
  drMoricetteReviewMode?: boolean;
  evidence?: ChartEvidencePacket | null;
}): ChartAnalysisResult {
  const sections: ChartAnalystSection[] = chartAnalysisSections.map((title) => ({
    title,
    finding: sectionGuidance[title].finding,
    grade: "Not assessed",
    action: sectionGuidance[title].action,
    ...(input.evidence ? { evidence: input.evidence.entries.filter(entry=>entry.section===title) } : {})
  }));
  return {
    summary: "Submission received. This educational checklist is general guidance, not analysis of the image or PDF. Visual evidence has not been examined; no grade or risk assessment has been assigned." +
      (input.evidence ? ` Student-reported instrument: ${input.evidence.instrument}; timeframe: ${input.evidence.timeframe}. ${input.evidence.entries.length} student-supplied evidence point(s) recorded. Locations and claims are not independently verified.` : "") +
      (input.drMoricetteReviewMode ? " Instructor review requested; no instructor review has been completed." : ""),
    overallGrade: null,
    riskRating: "Not assessed",
    sections
  };
}
