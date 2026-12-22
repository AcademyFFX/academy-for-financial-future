// AFF-INT-003C — formative, open-book checks. Never an official grade.
import {displayCandlePrice,syntheticCandleCsv,type CandleAnalysis,type Pivot} from "./candle-evidence";

export const assessmentVersion="AFF-INT-003C-v1";
export const maxReflectionLength=1200;
const structureOptions=["Insufficient confirmed swings","Higher highs and higher lows","Lower highs and lower lows","Mixed or equal swings"] as const;
const breachOptions=["No qualifying breach","Close above swing high","Close below swing low","Upper wick beyond swing high","Lower wick beyond swing low","Two-sided range breach"] as const;
export type AssessmentQuestion={id:string;prompt:string;kind:"choice"|"price"|"integer";options?:readonly string[];expected:string;evidence:string};
export type CheckedAnswer={id:string;prompt:string;answer:string;expected:string;correct:boolean;evidence:string};
export type PracticeCheck={ok:true;checked:CheckedAnswer[];correctCount:number;questionCount:number}|{ok:false;error:string};
export const reflectionPrompts=[
  {id:"observation",label:"Observable evidence",prompt:"Cite a candle timestamp and price or explain why a required swing is unavailable. Distinguish observation from inference.",review:"Traceable timestamp and level; accurate use of the supplied data; no fabricated evidence."},
  {id:"interpretation",label:"Market structure reasoning",prompt:"Explain the structure classification and, if present, a wick or close breach. Why does the observation not establish institutional intent?",review:"Correct distinction between confirmed structure, wick breaches, close breaches and unproven market intent."},
  {id:"invalidation",label:"Counter-evidence and uncertainty",prompt:"What contrary evidence or missing interval would cause you to reconsider your interpretation? Explain how confirmation delays affect your conclusion.",review:"Meaningful alternative interpretation, recognition of missing data and respect for confirmation timing."},
  {id:"discipline",label:"AFF Forex Anatomy and capital stewardship",prompt:"Connect the chart to the skeleton (market structure) or blood flow (liquidity analogy). Explain why evidence discipline matters before a hypothetical decision.",review:"Accurate use of the AFF analogy and responsible reasoning; separates a historical observation from a trade recommendation."}
] as const;
export type ReflectionId=typeof reflectionPrompts[number]["id"];
export type Reflections=Record<ReflectionId,string>;

function pointEvidence(point:Pivot,analysis:CandleAnalysis):string{
  return "Swing at "+analysis.candles[point.index].timestamp+", confirmed at "+analysis.candles[point.confirmedAt].timestamp+"; price "+displayCandlePrice(point.price)+".";
}
export function buildAssessmentQuestions(analysis:CandleAnalysis):AssessmentQuestion[]{
  const segmentStart=analysis.gaps.length?analysis.gaps[analysis.gaps.length-1].index:0;
  const segmentPivots=analysis.pivots.filter(p=>p.index-2>=segmentStart);
  const recentHighs=segmentPivots.filter(p=>p.kind==="high").slice(-2);
  const recentLows=segmentPivots.filter(p=>p.kind==="low").slice(-2);
  const structureEvidence="Current continuous segment: "+recentHighs.length+" recent confirmed high(s), "+recentLows.length+" recent confirmed low(s). "+[...recentHighs,...recentLows].map(p=>p.kind+" — "+pointEvidence(p,analysis)).join(" ")+" Compare the most recent two of each; missing or mixed swings do not establish a directional structure.";
  const questions:AssessmentQuestion[]=[
    {id:"structure",prompt:"What is the latest confirmed structure in the current continuous segment?",kind:"choice",options:structureOptions,expected:analysis.structure,evidence:structureEvidence},
    {id:"gaps",prompt:"How many expected candle intervals are missing across the supplied dataset?",kind:"integer",expected:String(analysis.gaps.reduce((sum,g)=>sum+g.missing,0)),evidence:analysis.gaps.length+" timestamp gap(s). Active references reset at each gap; the number describes absent intervals, not confirmed market closure or data-provider failure."}
  ];
  for(const [kind,point] of [["high",analysis.latestHigh],["low",analysis.latestLow]] as const){
    if(point)questions.push({id:"latest-"+kind,prompt:"Enter the exact latest confirmed swing "+kind+" price in the current continuous segment.",kind:"price",expected:displayCandlePrice(point.price),evidence:pointEvidence(point,analysis)});
  }
  const event=analysis.events[analysis.events.length-1];
  questions.push({id:"breach",prompt:"What was the most recent qualifying breach across the supplied dataset?",kind:"choice",options:breachOptions,expected:event?.kind??"No qualifying breach",evidence:event?"Observed at "+analysis.candles[event.index].timestamp+"; high "+displayCandlePrice(analysis.candles[event.index].high)+", low "+displayCandlePrice(analysis.candles[event.index].low)+", close "+displayCandlePrice(event.close)+". "+([event.high,event.low].filter((p):p is Pivot=>Boolean(p)).map(p=>pointEvidence(p,analysis)).join(" ")):"No bar breached an eligible previously confirmed active reference under the selected rule."});
  if(event){
    questions.push({id:"breach-close",prompt:"Enter the exact closing price of that most recent breach candle.",kind:"price",expected:displayCandlePrice(event.close),evidence:"The observed close at "+analysis.candles[event.index].timestamp+" was "+displayCandlePrice(event.close)+"."});
    const reference=event.high??event.low;
    if(reference)questions.push({id:"confirmation-delay",prompt:"The breach referenced a swing "+reference.kind+" at "+analysis.candles[reference.index].timestamp+". At which numbered candle was that pivot first confirmed? Count from 1, excluding the CSV header.",kind:"integer",expected:String(reference.confirmedAt+1),evidence:pointEvidence(reference,analysis)+" A pivot is not available until the second right-hand candle closes."});
  }
  return questions;
}

function canonicalPrice(value:string):string|null{
  if(!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/.test(value))return null;
  const [whole,fraction=""]=value.split(".");
  const tail=fraction.replace(/0+$/,"");
  if(whole==="0"&&!tail)return null;
  return whole+(tail?"."+tail:"");
}
function canonicalAnswer(question:AssessmentQuestion,input:unknown):string|null{
  if(typeof input!=="string"||input.length>100)return null;
  const value=input.trim();
  if(question.kind==="choice")return question.options?.includes(value)?value:null;
  if(question.kind==="price")return canonicalPrice(value);
  return /^(?:0|[1-9]\d{0,10})$/.test(value)&&Number.isSafeInteger(Number(value))?value:null;
}

export function evaluateCandleAssessment(analysis:CandleAnalysis,answers:unknown):PracticeCheck{
  const fail=(error:string):PracticeCheck=>({ok:false,error});
  if(!answers||typeof answers!=="object"||Array.isArray(answers))return fail("Complete each objective question before checking.");
  const record=answers as Record<string,unknown>;
  const questions=buildAssessmentQuestions(analysis);
  if(Object.keys(record).some(id=>!questions.some(q=>q.id===id)))return fail("Answers contain fields that do not belong to this dataset. Start a new check.");
  const checked:CheckedAnswer[]=[];
  for(const question of questions){
    const answer=canonicalAnswer(question,Object.prototype.hasOwnProperty.call(record,question.id)?record[question.id]:undefined);
    if(answer===null)return fail("Enter a valid answer for: "+question.prompt);
    checked.push({id:question.id,prompt:question.prompt,answer,expected:question.expected,correct:answer===question.expected,evidence:question.evidence});
  }
  return {ok:true,checked,correctCount:checked.filter(item=>item.correct).length,questionCount:checked.length};
}

function validatedReflections(input:unknown):Reflections|null{
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const raw=input as Record<string,unknown>;
  if(Object.keys(raw).some(key=>!reflectionPrompts.some(p=>p.id===key)))return null;
  const reflections={} as Reflections;
  for(const prompt of reflectionPrompts){
    const value=Object.prototype.hasOwnProperty.call(raw,prompt.id)?raw[prompt.id]:null;
    if(typeof value!=="string"||!value.trim()||value.length>maxReflectionLength)return null;
    reflections[prompt.id]=value.trim();
  }
  return reflections;
}
export function canonicalCandleCsv(analysis:CandleAnalysis):string{
  return ["timestamp,open,high,low,close",...analysis.candles.map(candle=>[candle.timestamp,...[candle.open,candle.high,candle.low,candle.close].map(displayCandlePrice)].join(","))].join("\n");
}
export type ReviewPacket={ok:true;text:string}|{ok:false;error:string};
export function buildCandleReviewPacket(analysis:CandleAnalysis,source:"synthetic"|"user",answers:unknown,reflectionInput:unknown):ReviewPacket{
  const outcome=evaluateCandleAssessment(analysis,answers);
  if(!outcome.ok)return {ok:false,error:outcome.error};
  const reflections=validatedReflections(reflectionInput);
  if(!reflections)return {ok:false,error:"Complete each reflection (1–1200 characters). Reflections are not automatically graded."};
  const csv=canonicalCandleCsv(analysis);
  const fixture=source==="synthetic"&&csv===syntheticCandleCsv(analysis.timeframe);
  const text=[
    "AFF UNIVERSITY — CHART EVIDENCE PRACTICE REVIEW PACKET",
    "Method: "+assessmentVersion+" / AFF-INT-003B closed-candle rules",
    "Unofficial, student-generated and editable. Not an authenticated submission or grade.",
    "Instructor review: NOT PERFORMED. No certification, pass, course credit or trade recommendation.",
    "The instructor should recompute the evidence from the attached canonical rows and use independent judgment.",
    "Source: "+(fixture?"Original synthetic training dataset — not market data.":"User-supplied and unverified dataset; closed-bar status self-attested."),
    "Timeframe: "+analysis.timeframe+"; rows: "+analysis.candles.length+"; first: "+analysis.candles[0].timestamp+"; last: "+analysis.candles[analysis.candles.length-1].timestamp,
    "",
    "OBJECTIVE OPEN-BOOK CHECK (not an academic grade)",
    "Correct responses: "+outcome.correctCount+" of "+outcome.questionCount,
    ...outcome.checked.flatMap((item,i)=>[
      (i+1)+". "+item.prompt,
      "Student answer: "+JSON.stringify(item.answer),
      "Calculated reference: "+JSON.stringify(item.expected),
      "Check: "+(item.correct?"matches":"revisit"),
      "Evidence: "+item.evidence,""
    ]),
    "STUDENT REFLECTIONS — NOT EVALUATED",
    "Quoted fields are student-supplied statements, not institutional findings.",
    ...reflectionPrompts.flatMap(prompt=>[prompt.label+": "+JSON.stringify(reflections[prompt.id]),"Suggested instructor criterion: "+prompt.review,""]),
    "PROPOSED HUMAN REVIEW RUBRIC (unweighted, not scored)",
    "For each criterion: Evidence insufficient / Developing / Supported / Well-supported. Instructor records reasoning separately.",
    "No instructor grade or sign-off is represented by this file.",
    "",
    "CANONICAL CANDLE DATA (exact normalized decimal values, UTC)",
    csv,
    "",
    "END OF UNOFFICIAL REVIEW PACKET"
  ].join("\n");
  return {ok:true,text};
}
