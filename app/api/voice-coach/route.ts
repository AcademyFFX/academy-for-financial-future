import { NextResponse } from "next/server";
import { completedLessonCount } from "@/lib/coach-relevance";
import { constructPracticeExchange, parsePracticeSelection } from "@/lib/socratic-practice";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { answerVoiceCoachQuestion, voiceCoachModes, type VoiceCoachMode } from "@/lib/voice-coach";

type ProgressRow = {
  course_id?: string | number | null;
  lesson_id?: string | number | null;
  completed_at?: string | null;
};

type KnowledgeRow = {
  title?: string | null;
  content?: string | null;
};

function buildProgressContext(progressRows: ProgressRow[]) {
  const count = completedLessonCount(progressRows);
  return count === 0
    ? "No completed lessons were found in your tracked progress. Check your enrolled courses for the next lesson."
    : `You have ${count} tracked completed lesson${count === 1 ? "" : "s"}. Check your enrolled courses for your next lesson.`;
}

function isVoiceCoachMode(value: string): value is VoiceCoachMode {
  return voiceCoachModes.some((item) => item.mode === value);
}

export async function POST(request: Request) {
  try {
    const { transcript, mode, durationSeconds, source, practice } = await request.json();
    const prompt = typeof transcript === "string" ? transcript.trim() : "";
    const selection = practice === undefined ? null : parsePracticeSelection(practice);
    if (practice !== undefined && !selection) return NextResponse.json({ error: "Invalid guided practice selection." }, { status: 400 });
    const practiceExchange = selection ? constructPracticeExchange(selection, prompt) : null;
    if (selection && !practiceExchange) return NextResponse.json({ error: "Enter a guided reflection of up to 3,400 characters." }, { status: 400 });
    const selectedMode = typeof mode === "string" && isVoiceCoachMode(mode) ? mode : "Forex Instructor Mode";

    if (!prompt || prompt.length > 4000) {
      return NextResponse.json({ error: "Speak or type a question (up to 4,000 characters)." }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // Guided practice uses fixed, original educational scenarios without retrieving unrelated context.
    const coachAnswer = practiceExchange ? { ...practiceExchange, mode: selectedMode } : await (async () => {
    const [progressResult, knowledgeResult] = await Promise.all([
      supabase.from("lesson_progress").select("course_id, lesson_id, completed_at").eq("student_id", user.id),
      supabase.from("ai_coach_knowledge").select("title, content").eq("active", true).order("created_at", { ascending: false }).limit(6)
    ]);

    const progressContext = progressResult.error ? "" : buildProgressContext((progressResult.data ?? []) as ProgressRow[]);
    const extraKnowledge = knowledgeResult.error
      ? []
      : ((knowledgeResult.data ?? []) as KnowledgeRow[]).map((row) => `${row.title ?? "Instructor Upload"}: ${row.content ?? ""}`).filter(Boolean);
    return answerVoiceCoachQuestion(prompt, selectedMode, progressContext, extraKnowledge);
    })();
    const responseText = coachAnswer.answer;
    const savedPrompt = practiceExchange?.savedPrompt ?? prompt;

    const selectedSource = source === "microphone" ? "microphone" : "typed";
    const seconds = selectedSource === "microphone" ? Math.min(900, Math.max(0, Math.round(Number(durationSeconds) || 0))) : 0;
    const server = createSupabaseAdminClient();
    const { error: saveError } = await server.rpc("aff_int_save_voice_exchange", {
      p_student: user.id, p_mode: selectedMode, p_prompt: savedPrompt, p_answer: responseText,
      p_topic: coachAnswer.topic, p_recommendations: coachAnswer.recommendations,
      p_source: selectedSource, p_seconds: seconds
    });
    if (saveError) return NextResponse.json({ error: "Voice exchange could not be saved. Please try again when service is available." }, { status: 503 });

    return NextResponse.json(coachAnswer);
  } catch {
    return NextResponse.json({ error: "Unable to answer AFF AI Voice Coach prompt." }, { status: 500 });
  }
}
