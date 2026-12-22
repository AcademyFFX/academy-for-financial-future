import { answerForexCoachQuestion, type CoachAnswer } from "@/lib/ai-coach";

export type VoiceCoachMode =
  | "Dr. Moricette Mode"
  | "Forex Instructor Mode"
  | "Institutional Trader Mode"
  | "Civic Leadership Mode"
  | "Career Coach Mode";

export const voiceCoachModes: Array<{
  mode: VoiceCoachMode;
  label: string;
  description: string;
  focus: string;
}> = [
  {
    mode: "Dr. Moricette Mode",
    label: "Dr. Moricette Mode",
    description: "AFF academic philosophy and institutional standards; an educational assistant, not Dr. Moricette personally.",
    focus: "academy leadership, student discipline, certification preparation, and professional formation"
  },
  {
    mode: "Forex Instructor Mode",
    label: "Forex Instructor Mode",
    description: "Clear educational answers for Forex Anatomy, lessons, quizzes, and assignments.",
    focus: "Forex Anatomy, market structure, risk management, and certification materials"
  },
  {
    mode: "Institutional Trader Mode",
    label: "Institutional Trader Mode",
    description: "Market logic through liquidity, order flow, sessions, and institutional participation.",
    focus: "institutional orders, liquidity sweeps, order flow, sessions, and execution discipline"
  },
  {
    mode: "Civic Leadership Mode",
    label: "Civic Leadership Mode",
    description: "Leadership coaching for ethics, civic literacy, service, and moral responsibility.",
    focus: "civic literacy, moral responsibility, constitutional studies, ethics, and service leadership"
  },
  {
    mode: "Career Coach Mode",
    label: "Career Coach Mode",
    description: "Professional coaching for career readiness, credentials, interviews, and placement.",
    focus: "career readiness, resumes, certification proof, mentorship, and professional communication"
  }
];

function modeFallback(question: string, mode: VoiceCoachMode, progressContext?: string): CoachAnswer {
  const progress = progressContext ? `\n\nProgress-aware guidance: ${progressContext}` : "";

  if (mode === "Civic Leadership Mode") {
    return {
      topic: "Civic Leadership",
      answer: `Civic leadership begins with responsibility, ethical judgment, service, and respect for institutions. For your question, focus on how knowledge becomes responsible action in the community.${progress}`,
      recommendations: []
    };
  }

  if (mode === "Career Coach Mode") {
    return {
      topic: "Career Coaching",
      answer: `Career growth at AFF connects certification, disciplined study, communication, and verifiable professional records. For your question, prepare a clear next step you can document in your student profile or portfolio.${progress}`,
      recommendations: []
    };
  }

  return answerForexCoachQuestion(question, progressContext);
}

export function answerVoiceCoachQuestion(question: string, mode: VoiceCoachMode, progressContext?: string, extraKnowledge: string[] = [], verifiedRecommendations?: CoachAnswer["recommendations"]) {
  const forexAnswer = mode === "Civic Leadership Mode" || mode === "Career Coach Mode"
    ? modeFallback(question, mode, progressContext)
    : answerForexCoachQuestion(question, progressContext, extraKnowledge, verifiedRecommendations);

  return {
    ...forexAnswer,
    recommendations: verifiedRecommendations ?? forexAnswer.recommendations,
    mode,
    answer: forexAnswer.answer
  };
}
