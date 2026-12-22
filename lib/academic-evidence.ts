import {findIntelligenceTrack,type IntelligenceTrackId,type IntelligenceStage} from "@/lib/intelligence-pathway";
export const evidenceStages=[{id:"voice",label:"Voice Coach",fields:["What did you observe or explain?","What reasoning supports your explanation?","What would change your conclusion?"]},{id:"chart",label:"Chart Analyst",fields:["Describe the candle/chart evidence and timeframe. Include your references.","Explain your interpretation and distinguish it from observation.","What counter-evidence or limitations should be considered?"]},{id:"floor",label:"Virtual Trading Floor",fields:["Summarize the fictional replay or capital worksheet and its assumptions.","Explain your decisions and modeled risk using the simulated evidence.","What would you revise, and what remained uncertain?"]}] as const;
export const reviewOutcomes=[{id:"developing",label:"Developing reasoning"},{id:"revise",label:"Revision recommended"},{id:"demonstrated",label:"Reasoning demonstrated in this submission"}] as const;
export type ReviewOutcome=typeof reviewOutcomes[number]["id"];
export type EvidenceSubmission={id:string;student_id:string;track:IntelligenceTrackId;stage:IntelligenceStage;title:string;observation:string;reasoning:string;reconsideration:string;created_at:string};
export type EvidenceReview={evidence_id:string;reviewer_id:string;outcome:ReviewOutcome;feedback:string;reviewed_at:string};
export type EvidenceEntry=EvidenceSubmission & {review:EvidenceReview|null};
export type EvidenceScope="mine"|"review";
export type EvidenceSnapshot={scope:EvidenceScope;page:number;entries:EvidenceEntry[];hasMore:boolean;canReview:boolean};
export const evidencePageSize=20;
export const maxEvidencePage=1000;
export function findEvidenceStage(value:unknown){return evidenceStages.find(stage=>stage.id===value)??null;}
export function findReviewOutcome(value:unknown){return reviewOutcomes.find(outcome=>outcome.id===value)??null;}
export function evidenceHref(track?:IntelligenceTrackId,stage?:IntelligenceStage){
  const params=new URLSearchParams();if(findIntelligenceTrack(track))params.set("track",track!);if(findEvidenceStage(stage))params.set("stage",stage!);
  return "/academic-evidence"+(params.size?"?"+params.toString():"");
}
type SubmissionInput=Pick<EvidenceSubmission,"track"|"stage"|"title"|"observation"|"reasoning"|"reconsideration">;
type ReviewInput=Pick<EvidenceReview,"evidence_id"|"outcome"|"feedback">;
type ValidAction={action:"submit";data:SubmissionInput}|{action:"review";data:ReviewInput};
type Validation={ok:true;value:ValidAction}|{ok:false;error:string};
function bounded(value:unknown,min:number,max:number):string|null{
  if(typeof value!=="string"||value.length>max||value.includes("\u0000"))return null;
  const trimmed=value.trim();return trimmed.length>=min?trimmed:null;
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function allowsKeys(obj:Record<string,unknown>,keys:string[]){return Object.keys(obj).every(key=>keys.includes(key));}
export function validateEvidenceAction(raw:unknown):Validation{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return {ok:false,error:"Invalid evidence request."};
  const body=raw as Record<string,unknown>;
  if(body.action==="submit"){
    if(!allowsKeys(body,["action","track","stage","title","observation","reasoning","reconsideration"]))return {ok:false,error:"Unexpected submission field."};
    const track=findIntelligenceTrack(body.track),stage=findEvidenceStage(body.stage),title=bounded(body.title,3,120),observation=bounded(body.observation,12,2000),reasoning=bounded(body.reasoning,12,2000),reconsideration=bounded(body.reconsideration,12,2000);
    if(!track||!stage||!title||!observation||!reasoning||!reconsideration)return {ok:false,error:"Choose a topic and stage, then complete all three evidence fields (12–2000 characters each)."};
    return {ok:true,value:{action:"submit",data:{track:track.id,stage:stage.id,title,observation,reasoning,reconsideration}}};
  }
  if(body.action==="review"){
    if(!allowsKeys(body,["action","evidence_id","outcome","feedback"]))return {ok:false,error:"Unexpected review field."};
    const outcome=findReviewOutcome(body.outcome),feedback=bounded(body.feedback,12,2000);
    if(typeof body.evidence_id!=="string"||!uuid.test(body.evidence_id)||!outcome||!feedback)return {ok:false,error:"Choose a formative outcome and provide specific feedback (12–2000 characters)."};
    return {ok:true,value:{action:"review",data:{evidence_id:body.evidence_id,outcome:outcome.id,feedback}}};
  }
  return {ok:false,error:"Unsupported evidence action."};
}
export function parseEvidencePage(search:URLSearchParams):{scope:EvidenceScope;page:number}|null{
  const scope=search.get("scope")??"mine",value=search.get("page")??"0";
  if((scope!=="mine"&&scope!=="review")||!/^(0|[1-9]\d{0,3})$/.test(value)||Number(value)>maxEvidencePage)return null;
  return {scope,page:Number(value)};
}
