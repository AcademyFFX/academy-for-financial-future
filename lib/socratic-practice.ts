// Original formative examples; no confidential examination materials or model-based grading.
export type PracticeReference = {courseTitle:string;lessonTitle:string;href:string;reason:string};
type Exercise = {id:string; title:string; scenario:string; questions: readonly [string,string,string]; reflections: readonly [string,string]; discussion:string; references: PracticeReference[]};
export const practiceStages = ["Observe","Reason","Reconsider"] as const;
export const practiceResponseLimit = 3400;
export const practiceExercises: Exercise[] = [
  {
    id:"market-structure",title:"Market structure and evidence",
    scenario:"In a fictional EUR/USD exercise, the one-hour chart shows successive higher highs and higher lows. The 15-minute chart makes a lower low inside that range. No later candles are shown.",
    questions:["Describe only the observed evidence. Which observations belong to each timeframe?","Explain two plausible interpretations of the 15-minute lower low. What evidence is missing?","What observation would make you revise each interpretation? Why should you avoid assuming the next price move?"],
    reflections:["Check whether you separated observations from interpretation and identified the timeframe.","Check whether your two interpretations can be distinguished by evidence."],
    discussion:"The higher-timeframe sequence and shorter-timeframe lower low can coexist. The latter could reflect a pullback or an evolving structural change. Further swing context and candle closes are missing. A description is not proof of a future move.",
    references:[{courseTitle:"Forex Anatomy",lessonTitle:"The Skeleton: Market Structure",href:"/courses/forex-anatomy/market-structure-skeleton",reason:"Review swing structure."},{courseTitle:"Technical Analysis Lab",lessonTitle:"Multi-Timeframe Analysis Lab",href:"/courses/technical-analysis-lab/multi-timeframe",reason:"Review how timeframe observations relate."}]
  },
  {
    id:"liquidity-sweep",title:"Liquidity sweep or structural break?",
    scenario:"A synthetic 15-minute series moves above two equal highs, then closes back below them. There is no later candle, order-book record or verified market feed.",
    questions:["What is directly observed, and what would be an inference about why price moved?","What would support a sweep interpretation, and what would support a sustained structural break?","Name evidence that could contradict your preferred interpretation. Why can't we establish institutional intent from these observations?"],
    reflections:["Check whether the wick and close were treated as observations, not proof of an institution's actions.","Compare competing hypotheses without predicting the next candle."],
    discussion:"The move above a prior high followed by a close below it may be consistent with a sweep interpretation, but motive is unverified. Subsequent swings and sustained closes can help distinguish hypotheses. No directional signal follows from this incomplete example.",
    references:[{courseTitle:"Forex Anatomy",lessonTitle:"The Heart: Liquidity",href:"/courses/forex-anatomy/liquidity-heart",reason:"Review liquidity concepts."}]
  },
  {
    id:"risk-mathematics",title:"Mathematics of survival",
    scenario:"A fictional worksheet fixes the hypothetical loss budget at 100 learning units. Plan A has a 20-pip stop distance; Plan B has a 40-pip distance. Ignore costs and assume constant monetary value per pip per unit of position.",
    questions:["Which quantities are held constant and which change?","How does theoretical position size change when stop distance doubles while the hypothetical loss budget stays constant?","Name two assumptions that could make real execution differ from this worksheet. Why is the loss budget not a guarantee?"],
    reflections:["Distinguish the fixed loss budget and per-unit pip value from the variable stop distance.","Check the inverse relationship between theoretical size and stop distance."],
    discussion:"Under these stated assumptions, theoretical size is inversely proportional to stop distance; doubling the distance halves size. Costs, gaps, slippage and conversion can change actual results. This is mathematical practice, not a personal trade recommendation.",
    references:[{courseTitle:"Risk and Capital Protection",lessonTitle:"Position Sizing Frameworks",href:"/courses/risk-capital-protection/position-sizing",reason:"Review theoretical risk, distance and size relationships."}]
  },
  {
    id:"human-ai-responsibility",title:"Responsible human–AI collaboration",
    scenario:"A student asks an AI tool to analyze a source for a civic essay. The tool returns a confident conclusion and a citation the student has not checked.",
    questions:["Which information has been supplied, and which claims remain unverified?","How should human judgment and independent source verification complement the AI contribution?","What would you change if the citation were inaccurate? Who retains responsibility for the final submission?"],
    reflections:["Distinguish confidence from evidence. A citation alone does not establish support.","Consider original sources, transparency about assistance and student responsibility."],
    discussion:"AI may assist synthesis and organization, but the student should verify primary evidence, correct unsupported claims, disclose assistance as required and retain academic responsibility. This original exercise reflects human oversight and intellectual independence; it is not a quotation from the AFF Charter.",
    references:[]
  },
  {
    id:"civic-responsibility",title:"Civic reasoning and accountability",
    scenario:"A fictional institution proposes moving funding from maintenance to a public service. The proposal mentions benefits but does not publish cost assumptions or a maintenance plan.",
    questions:["Separate what is stated from the information needed to evaluate the proposal.","Identify competing public responsibilities and evidence supporting a fair comparison.","Propose a transparent review process and name a circumstance that could change your judgment."],
    reflections:["Check assumptions, costs, beneficiaries and tradeoffs rather than judging intent alone.","Consider both present needs and long-term responsibilities."],
    discussion:"A stated benefit alone is insufficient for policy judgment. Consider lawful authorization, credible costs, existing obligations, affected communities, alternatives and transparent evaluation. A defensible position changes when credible evidence warrants revision.",
    references:[]
  }
];
export type PracticeSelection = {exerciseId:string;step:0|1|2};
export function parsePracticeSelection(value:unknown): PracticeSelection|null {
  if (!value || typeof value!=="object" || Array.isArray(value)) return null;
  const row=value as Record<string,unknown>;
  if (typeof row.exerciseId!=="string" || !practiceExercises.some(item=>item.id===row.exerciseId)) return null;
  if (row.step!==0 && row.step!==1 && row.step!==2) return null;
  return {exerciseId:row.exerciseId,step:row.step};
}
export function constructPracticeExchange(selection:PracticeSelection,rawResponse:string) {
  const checked=parsePracticeSelection(selection);
  const response=rawResponse.trim();
  if (!checked || !response || response.length>practiceResponseLimit) return null;
  const exercise=practiceExercises.find(item=>item.id===checked.exerciseId);
  if (!exercise) return null;
  const step=checked.step;
  const savedPrompt="Socratic practice: "+exercise.title+" — "+practiceStages[step]+"\nScenario: "+exercise.scenario+"\nQuestion: "+exercise.questions[step]+"\nStudent reflection: "+response;
  if (savedPrompt.length>4000) return null;
  const practiceNextStep=step===2?null:step===0?1:2;
  const answer=step===2
    ?"Formative reflection recorded. This is a reference discussion, not an automated evaluation of your response.\n\n"+exercise.discussion+"\n\nCompare your three responses with this discussion and identify one improvement. No grade, pass or certification has been awarded."
    :"Formative reflection recorded. Your answer has not been graded or semantically evaluated.\n\n"+exercise.reflections[step]+"\n\nNext question — "+practiceStages[step+1]+": "+exercise.questions[step+1];
  return {savedPrompt,answer,topic:"Socratic practice: "+exercise.title,recommendations:step===2?exercise.references:[],practiceNextStep};
}
