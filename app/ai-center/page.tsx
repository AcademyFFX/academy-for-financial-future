"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Bot, Brain, FileQuestion, GraduationCap, Lightbulb, Mic, Search, ShieldCheck, Sparkles, Upload, Wand2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { IntelligencePathwayHub } from "@/components/intelligence-pathway-hub";
import { Section, SectionInner } from "@/components/section";
import { getClientAdminStatus } from "@/lib/admin-client";
import { createClient } from "@/lib/supabase";

type DbRow = Record<string, unknown>;

const modules = [
  {
    title: "AI Forex Coach",
    href: "/ai-coach",
    icon: Bot,
    body: "Ask trading questions, explain market structure, liquidity, risk management, and economic data.",
    actions: ["Ask trading questions", "Explain market structure", "Explain liquidity", "Explain risk management", "Explain economic data"]
  },
  {
    title: "AI Chart Analyst",
    href: "/chart-analyst",
    icon: BarChart3,
    body: "Upload private chart evidence and receive a structured educational checklist; verified image analysis is not yet enabled.",
    actions: ["Private evidence checklist", "Quantitative candle laboratory", "Formative questions"]
  },
  {
    title: "AI Voice Coach",
    href: "/voice-coach",
    icon: Mic,
    body: "Practice structured Socratic explanations and find relevant published lessons from enrolled courses.",
    actions: ["Observe, reason, reconsider", "Voice or text", "Published lesson suggestions"]
  },
  {
    title: "Virtual Trading Floor",
    href: "/trading-floor",
    icon: BarChart3,
    body: "Explore synthetic candle replay and fictional capital preservation exercises. No live execution.",
    actions: ["Synthetic replay", "Hypothetical risk worksheet", "Practice ideas"]
  },
  {
    title: "AI Study Assistant",
    href: "/courses",
    icon: FileQuestion,
    body: "Summarize lessons, generate flashcards, create quizzes, and recommend study plans.",
    actions: ["Summarize lessons", "Generate flashcards", "Create quizzes", "Recommend study plans"]
  },
  {
    title: "AI Academic Advisor",
    href: "/degrees",
    icon: GraduationCap,
    body: "Suggest certifications, degree pathways, course recommendations, and a graduation roadmap.",
    actions: ["Suggest certifications", "Map degree pathways", "Recommend courses", "Create graduation roadmap"]
  }
];

const flashcards = [
  { front: "Market Structure", back: "The sequence of higher highs, higher lows, lower highs, and lower lows that reveals trend direction." },
  { front: "Liquidity Sweep", back: "A wick beyond a reference followed by a close back within it can be consistent with a sweep; it does not prove actual orders or intent." },
  { front: "NFP", back: "Non-Farm Payroll measures U.S. employment growth and can create major USD volatility." }
];

function value(row: DbRow, keys: string[], fallback = "") {
  for (const key of keys) {
    const current = row[key];
    if (current !== null && current !== undefined && String(current).trim().length > 0) return String(current);
  }
  return fallback;
}

async function safeSelect(supabase: ReturnType<typeof createClient>, table: string, query: (tableName: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  try {
    const { data, error } = await query(table);
    if (error || !Array.isArray(data)) return {rows: [] as DbRow[], available: false};
    return {rows: data as DbRow[], available: true};
  } catch {
    return {rows: [] as DbRow[], available: false};
  }
}

export default function AICenterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [unavailableSources,setUnavailableSources]=useState<string[]>([]);
  const [message, setMessage] = useState("Loading AFF AI Institutional Intelligence Center...");
  const [isAdmin, setIsAdmin] = useState(false);
  const [studentName, setStudentName] = useState("Student");
  const [recommendations, setRecommendations] = useState<DbRow[]>([]);
  const [studyPlans, setStudyPlans] = useState<DbRow[]>([]);
  const [coachMessages, setCoachMessages] = useState<DbRow[]>([]);
  const [chartReports, setChartReports] = useState<DbRow[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<DbRow[]>([]);
  const [attempts, setAttempts] = useState<DbRow[]>([]);
  const [attendance, setAttendance] = useState<DbRow[]>([]);
  const [students, setStudents] = useState<DbRow[]>([]);
  const [adminAttempts, setAdminAttempts] = useState<DbRow[]>([]);
  const [adminAttendance, setAdminAttendance] = useState<DbRow[]>([]);
  const [adminAiEvents, setAdminAiEvents] = useState<DbRow[]>([]);

  const loadCenter = useCallback(async (signal?:AbortSignal) => {
    if(signal?.aborted)return;
    try {
      const supabase = createClient();
      const {
        data: { user }
      } = await supabase.auth.getUser();
      if(signal?.aborted)return;
      if (!user) {
        router.replace("/login");
        return;
      }

      const admin = await getClientAdminStatus();
      if(signal?.aborted)return;
      setIsAdmin(admin);
      const profile = await safeSelect(supabase, "students", (table) =>
        supabase.from(table).select("full_name, auth_user_id").eq("auth_user_id", user.id).limit(2)
      );
      if(signal?.aborted)return;
      setStudentName(value(profile.rows.length===1?profile.rows[0]:{}, ["full_name"], user.user_metadata?.full_name ?? user.email ?? "Student"));

      const [
        recRows,
        studyRows,
        coachRows,
        chartRows,
        voiceRows,
        attemptRows,
        attendanceRows,
        studentRows,
        adminAttemptRows,
        adminAttendanceRows,
        adminEventRows
      ] = await Promise.all([
        safeSelect(supabase, "ai_center_recommendations", (table) => supabase.from(table).select("*").or(`student_id.eq.${user.id},student_id.is.null`).eq("status", "Active").order("created_at", { ascending: false })),
        safeSelect(supabase, "ai_center_study_plans", (table) => supabase.from(table).select("*").eq("student_id", user.id).order("created_at", { ascending: false })),
        safeSelect(supabase, "ai_coach_chat_messages", (table) => supabase.from(table).select("*").eq("student_id", user.id).order("created_at", { ascending: false }).limit(80)),
        safeSelect(supabase, "chart_analyst_reports", (table) => admin
          ? supabase.from(table).select("*").order("created_at", { ascending: false }).limit(500)
          : supabase.from(table).select("*").eq("student_id", user.id).order("created_at", { ascending: false }).limit(40)),
        safeSelect(supabase, "voice_coach_conversations", (table) => supabase.from(table).select("*").eq("student_id", user.id).order("created_at", { ascending: false }).limit(80)),
        safeSelect(supabase, "certification_exam_attempts", (table) => supabase.from(table).select("*").eq("student_id", user.id).order("submitted_at", { ascending: false })),
        safeSelect(supabase, "class_attendance", (table) => supabase.from(table).select("*").eq("student_id", user.id).order("created_at", { ascending: false })),
        admin ? safeSelect(supabase, "students", (table) => supabase.from(table).select("*").limit(500)) : Promise.resolve({rows:[] as DbRow[],available:true}),
        admin ? safeSelect(supabase, "certification_exam_attempts", (table) => supabase.from(table).select("*").limit(500)) : Promise.resolve({rows:[] as DbRow[],available:true}),
        admin ? safeSelect(supabase, "class_attendance", (table) => supabase.from(table).select("*").limit(500)) : Promise.resolve({rows:[] as DbRow[],available:true}),
        admin ? safeSelect(supabase, "ai_center_usage_events", (table) => supabase.from(table).select("*").order("created_at", { ascending: false }).limit(500)) : Promise.resolve({rows:[] as DbRow[],available:true})
      ]);

      if(signal?.aborted)return;
      const sources={recommendations:recRows,studyPlans:studyRows,coach:coachRows,chart:chartRows,voice:voiceRows,attempts:attemptRows,attendance:attendanceRows,students:studentRows,adminAttempts:adminAttemptRows,adminAttendance:adminAttendanceRows,adminAiEvents:adminEventRows};
      const missing=Object.entries(sources).filter(([,result])=>!result.available).map(([key])=>key);
      setUnavailableSources(missing);
      setRecommendations(recRows.rows);
      setStudyPlans(studyRows.rows);
      setCoachMessages(coachRows.rows);
      setChartReports(chartRows.rows);
      setVoiceMessages(voiceRows.rows);
      setAttempts(attemptRows.rows);
      setAttendance(attendanceRows.rows);
      setStudents(studentRows.rows);
      setAdminAttempts(adminAttemptRows.rows);
      setAdminAttendance(adminAttendanceRows.rows);
      setAdminAiEvents(adminEventRows.rows);
      setMessage(missing.length?"Some record sources are unavailable; missing records are not counted as zero.":"Available record sources synchronized.");
    } catch {
      if(signal?.aborted)return;
      setUnavailableSources(["recommendations","studyPlans","coach","chart","voice","attempts","attendance","students","adminAttempts","adminAttendance","adminAiEvents"]);
      setRecommendations([]);setStudyPlans([]);
      setMessage("Unable to load AI Center records.");
    } finally {
      if(!signal?.aborted)setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Schedule one cancelable initial network load after mount, rather than
    // reset loading synchronously or start a discarded StrictMode request.
    const controller=new AbortController();
    const timer=setTimeout(()=>{void loadCenter(controller.signal);},0);
    return ()=>{clearTimeout(timer);controller.abort();};
  }, [loadCenter]);

  const loadedCount=(source:string,rows:DbRow[])=>loading?"Loading…":unavailableSources.includes(source)?"Unavailable":String(rows.length);

  return (
    <>
      <PageHeader
        eyebrow="AFF AI Institutional Intelligence Center"
        title="AFF Intelligent Learning and Trading Laboratory"
        text="Connect guided reasoning, evidence and simulation with published lessons and clearly labeled academic records."
      />
      <Section>
        <SectionInner className="grid gap-8">
          <section className="terminal-panel flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm text-ink/72">{message}</p>
              <p className="mt-2 text-xs uppercase tracking-[.18em] text-gold-300">{studentName} · Institutional AI Workspace</p>
            </div>
            <button className="inline-flex items-center justify-center gap-2 border border-gold-500/45 px-4 py-3 text-sm font-semibold text-gold-300" type="button" onClick={()=>{setLoading(true);void loadCenter();}} disabled={loading}>
              <Sparkles size={18} /> Refresh Intelligence
            </button>
          </section>

          <IntelligencePathwayHub />

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Metric icon={<Brain size={22} />} label="Forex coach rows loaded" value={loadedCount("coach",coachMessages)} />
            <Metric icon={<Mic size={22} />} label="Voice coach rows loaded" value={loadedCount("voice",voiceMessages)} />
            <Metric icon={<ShieldCheck size={22} />} label="Exam attempt rows loaded" value={loadedCount("attempts",attempts)} />
            <Metric icon={<Lightbulb size={22} />} label="Attendance rows loaded" value={loadedCount("attendance",attendance)} />
          </section>
          <p className="text-xs text-ink/70">Loaded row counts are limited by query and access scope; they do not demonstrate academic mastery.</p>

          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {modules.map((module) => (
              <Link key={module.title} href={module.href} className="terminal-panel p-5 transition hover:border-gold-400/60">
                <module.icon className="text-gold-300" size={26} />
                <h2 className="mt-4 text-xl font-semibold text-white">{module.title}</h2>
                <p className="mt-3 text-sm leading-6 text-ink/68">{module.body}</p>
                <div className="mt-4 grid gap-2">
                  {module.actions.map((action) => (
                    <span key={action} className="border border-gold-500/16 bg-navy-950 px-3 py-2 text-xs text-ink/70">{action}</span>
                  ))}
                </div>
              </Link>
            ))}
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_420px]">
            <div className="terminal-panel p-5">
              <div className="flex items-center gap-3">
                <Wand2 className="text-gold-300" size={22} />
                <h2 className="text-xl font-semibold text-white">AI Study Assistant</h2>
              </div>
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                <Insight title="Lesson Summary" body="Forex Anatomy frames the market as a living system: structure, institutional orders, order flow, economic data, liquidity, sessions, broker interface, and central banks." />
                <Insight title="Quiz Generator" body="Try: define market structure, identify liquidity zones, explain NFP, calculate risk percentage, and describe broker execution." />
                <Insight title="Study Plan" body={loading?"Loading study plans…":unavailableSources.includes("studyPlans")?"Study plan records unavailable.":studyPlans[0] ? value(studyPlans[0], ["recommended_action"]) : "Choose a pathway above for formative practice."} />
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                {flashcards.map((card) => (
                  <div key={card.front} className="border border-gold-500/20 bg-navy-950 p-4">
                    <p className="text-xs uppercase tracking-[.18em] text-gold-300">Flashcard</p>
                    <h3 className="mt-2 font-semibold text-white">{card.front}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink/68">{card.back}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6">
              <Panel title="AI Recommendations" icon={<Sparkles size={22} />}>
                {loading?<p className="text-sm text-ink/68">Loading recommendation records…</p>:unavailableSources.includes("recommendations")?<p className="text-sm text-ink/68">Recommendation records unavailable.</p>:recommendations.length===0?<p className="text-sm text-ink/68">No active recommendation records found.</p>:null}
                {(!loading&&!unavailableSources.includes("recommendations")?recommendations.slice(0,5):[]).map((row) => (
                  <Link key={value(row, ["id", "title"])} href={value(row, ["target_href"], "/ai-center")} className="border border-gold-500/20 bg-navy-950 p-4">
                    <p className="text-xs uppercase tracking-[.18em] text-gold-300">{value(row, ["recommendation_type"])} · {value(row, ["priority"])}</p>
                    <h3 className="mt-2 font-semibold text-white">{value(row, ["title"])}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink/68">{value(row, ["body"])}</p>
                  </Link>
                ))}
              </Panel>
              <Panel title="Academic guidance" icon={<Search size={22} />}>
                <Mini label="Record status" value={loading?"Loading…":unavailableSources.length?"Some sources unavailable":"Available sources loaded"} />
                <Mini label="Instructor oversight" value="Activity does not establish a grade, mastery or certification readiness." />
                <Mini label="Next action" value="Choose a topic and check your enrolled published lessons." />
              </Panel>
            </div>
          </section>

          <section className="terminal-panel p-5">
            <div className="flex items-center gap-3">
              <Upload className="text-gold-300" size={22} />
              <h2 className="text-xl font-semibold text-white">AI Chart Analyst Intake</h2>
            </div>
            <p className="mt-3 leading-7 text-ink/70">Upload TradingView, MT4, MT5, PNG, JPG, or PDF screenshots inside the dedicated AI Chart Analyst. Saved reports are educational checklists or legacy unverified records; no verified visual grades or risk assessments are calculated.</p>
            <Link href="/chart-analyst" className="mt-5 inline-flex items-center justify-center gap-2 bg-gold-500 px-5 py-3 font-bold text-navy-950">
              <BarChart3 size={18} /> Open Chart Analyst
            </Link>
          </section>

          {isAdmin ? (
            <section className="terminal-panel p-5">
              <h2 className="text-2xl font-semibold text-white">Admin AI Analytics</h2>
              <p className="mt-2 text-sm text-ink/68">Loaded authorized record counts (up to 500 per listed admin source). No inferred pass, completion or attendance rates.</p>
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Metric icon={<Brain size={20} />} label="AI usage event rows loaded" value={loadedCount("adminAiEvents",adminAiEvents)} />
                <Metric icon={<ShieldCheck size={20} />} label="Exam attempt rows loaded" value={loadedCount("adminAttempts",adminAttempts)} />
                <Metric icon={<GraduationCap size={20} />} label="Student rows loaded" value={loadedCount("students",students)} />
                <Metric icon={<Lightbulb size={20} />} label="Attendance rows loaded" value={loadedCount("adminAttendance",adminAttendance)} />
              </div>
              <p className="mt-4 text-sm text-ink/70">Chart records loaded: {loadedCount("chart",chartReports)}. These include historical unverified records and checklist requests, not official grades.</p>
            </section>
          ) : null}
        </SectionInner>
      </Section>
    </>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <article className="terminal-panel p-5">
      <div className="text-gold-300">{icon}</div>
      <p className="mt-4 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-sm text-ink/66">{label}</p>
    </article>
  );
}

function Panel({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="terminal-panel p-5">
      <div className="mb-5 flex items-center gap-3">
        <span className="text-gold-300">{icon}</span>
        <h2 className="text-xl font-semibold text-white">{title}</h2>
      </div>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

function Insight({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-gold-500/20 bg-navy-950 p-4">
      <p className="text-xs uppercase tracking-[.18em] text-gold-300">{title}</p>
      <p className="mt-3 text-sm leading-6 text-ink/72">{body}</p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-gold-500/18 bg-navy-950 p-4">
      <p className="text-xs uppercase tracking-[.18em] text-gold-300">{label}</p>
      <p className="mt-2 text-sm font-semibold text-white">{value || "Not recorded"}</p>
    </div>
  );
}
