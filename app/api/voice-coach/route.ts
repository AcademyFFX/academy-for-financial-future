import { NextResponse } from "next/server";
import { courseCatalog } from "@/lib/course-catalog";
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
  if (!progressRows.length) {
    return "You have not completed any tracked lessons yet. Start with Forex Anatomy: The Skeleton: Market Structure.";
  }

  const completed = new Set(progressRows.map((row) => String(row.lesson_id)));
  const forexAnatomy = courseCatalog.find((course) => course.id === "forex-anatomy");
  const nextLesson = forexAnatomy?.lessons.find((lesson) => !completed.has(lesson.id) && !completed.has(String(lesson.dbId)));
  const count = completed.size;

  return nextLesson
    ? `You have ${count} tracked completed lesson${count === 1 ? "" : "s"}. Your next recommended Forex Anatomy lesson is ${nextLesson.title}.`
    : `You have ${count} tracked completed lesson${count === 1 ? "" : "s"}. Continue reviewing certification materials and leadership practice.`;
}

function isVoiceCoachMode(value: string): value is VoiceCoachMode {
  return voiceCoachModes.some((item) => item.mode === value);
}

export async function POST(request: Request) {
  try {
    const { transcript, mode, durationSeconds, source } = await request.json();
    const prompt = String(transcript ?? "").trim();
    const selectedMode = isVoiceCoachMode(String(mode ?? "")) ? mode as VoiceCoachMode : "Forex Instructor Mode";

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

    const [progressResult, knowledgeResult] = await Promise.all([
      supabase.from("lesson_progress").select("course_id, lesson_id, completed_at").eq("student_id", user.id),
      supabase.from("ai_coach_knowledge").select("title, content").eq("active", true).order("created_at", { ascending: false }).limit(6)
    ]);

    const progressContext = progressResult.error ? "" : buildProgressContext((progressResult.data ?? []) as ProgressRow[]);
    const extraKnowledge = knowledgeResult.error
      ? []
      : ((knowledgeResult.data ?? []) as KnowledgeRow[]).map((row) => `${row.title ?? "Instructor Upload"}: ${row.content ?? ""}`).filter(Boolean);
    const coachAnswer = answerVoiceCoachQuestion(prompt, selectedMode, progressContext, extraKnowledge);
    const responseText = coachAnswer.answer;

    const selectedSource = source === "microphone" ? "microphone" : "typed";
    const seconds = selectedSource === "microphone" ? Math.min(900, Math.max(0, Math.round(Number(durationSeconds) || 0))) : 0;
    const server = createSupabaseAdminClient();
    const { error: saveError } = await server.rpc("aff_int_save_voice_exchange", {
      p_student: user.id, p_mode: selectedMode, p_prompt: prompt, p_answer: responseText,
      p_topic: coachAnswer.topic, p_recommendations: coachAnswer.recommendations,
      p_source: selectedSource, p_seconds: seconds
    });
    if (saveError) return NextResponse.json({ error: "Voice exchange could not be saved. Please try again when service is available." }, { status: 503 });

    return NextResponse.json(coachAnswer);
  } catch {
    return NextResponse.json({ error: "Unable to answer AFF AI Voice Coach prompt." }, { status: 500 });
  }
}
