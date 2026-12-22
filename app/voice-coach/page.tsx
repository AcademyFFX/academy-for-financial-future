"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Mic, MicOff, Play, RefreshCw, Send, Sparkles, Square, User, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PageHeader } from "@/components/page-header";
import { IntelligencePathwayRibbon } from "@/components/intelligence-pathway-ribbon";
import { Section, SectionInner } from "@/components/section";
import { createClient } from "@/lib/supabase";
import { voiceCoachModes, type VoiceCoachMode } from "@/lib/voice-coach";
import type { CoachRecommendation } from "@/lib/ai-coach";
import { practiceExercises, practiceStages, practiceResponseLimit } from "@/lib/socratic-practice";
import { trackFromSearch } from "@/lib/intelligence-pathway";

type VoiceMessage = {
  id: string;
  coach_mode: VoiceCoachMode;
  role: "student" | "assistant";
  transcript: string;
  topic?: string | null;
  recommendations?: CoachRecommendation[] | null;
  audio_duration_seconds?: number | null;
  source?: string | null;
  created_at: string;
};

type SpeechRecognitionResult = {
  readonly isFinal: boolean;
  readonly 0: { transcript: string };
};

type SpeechRecognitionEvent = {
  readonly results: ArrayLike<SpeechRecognitionResult>;
};

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const promptStarters = [
  "What should I study next?",
  "Explain market structure in one minute.",
  "Coach me through a liquidity sweep.",
  "How should I prepare for NFP?",
  "Give me a civic leadership reflection prompt.",
  "How do I present my certification to an employer?"
];

// These browser capabilities are sampled after hydration. They are static for
// the lifespan of the current document; no listeners or permissions are needed.
const subscribeCapabilities=()=>()=>{};
const noBrowserCapability=()=>false;
const detectMicrophone=()=>Boolean(window.SpeechRecognition??window.webkitSpeechRecognition);
const detectSpeech=()=>"speechSynthesis" in window;
export default function VoiceCoachPage(){
  const search=useSearchParams();
  const initialPractice=trackFromSearch(search.toString())?.practiceId??"";
  return <VoiceWorkspace key={initialPractice} initialPractice={initialPractice}/>;
}
function VoiceWorkspace({initialPractice}:{initialPractice:string}){
  const router = useRouter();
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const transcriptBeforeCaptureRef = useRef("");
  const microphoneUsedRef = useRef(false);
  const recordingStartedAtRef = useRef<number | null>(null);
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [mode, setMode] = useState<VoiceCoachMode>("Forex Instructor Mode");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const micSupported=useSyncExternalStore(subscribeCapabilities,detectMicrophone,noBrowserCapability);
  const speechSupported=useSyncExternalStore(subscribeCapabilities,detectSpeech,noBrowserCapability);
  const [status, setStatus] = useState("Loading AFF AI Voice Coach history...");
  const [lastDuration, setLastDuration] = useState(0);
  const [practiceId, setPracticeId] = useState(()=>practiceExercises.some(item=>item.id===initialPractice)?initialPractice:"");
  const [practiceStep, setPracticeStep] = useState<0 | 1 | 2 | null>(0);
  const exercise = practiceExercises.find(item=>item.id===practiceId);
  const currentQuestion = exercise && practiceStep !== null ? exercise.questions[practiceStep] : null;

  const usage = useMemo(() => {
    const exchanges = messages.filter((message) => message.role === "student").length;
    const assistantResponses = messages.filter((message) => message.role === "assistant").length;
    const seconds = messages.reduce((total, message) => total + Number(message.audio_duration_seconds ?? 0), 0);
    return { exchanges, assistantResponses, seconds };
  }, [messages]);

  function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error) return error.message;
    if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
    return fallback;
  }

  const loadHistory = useCallback(async (signal?:AbortSignal) => {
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

      const { data, error } = await supabase
        .from("voice_coach_conversations")
        .select("*")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .limit(120);

      if(signal?.aborted)return;
      if (error) throw error;
      setMessages(((data ?? []) as VoiceMessage[]).slice().reverse());
      setStatus("AFF AI Voice Coach ready.");
    } catch (error) {
      if(signal?.aborted)return;
      setStatus(getErrorMessage(error, "Run the Voice Coach migration to enable conversation history."));
    } finally {
      if(!signal?.aborted)setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Schedule one cancelable initial network load after mount. This also
    // prevents the discarded StrictMode mount from starting a duplicate query.
    const controller=new AbortController();
    const timer=setTimeout(()=>{void loadHistory(controller.signal);},0);
    return () => {
      clearTimeout(timer);controller.abort();
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [loadHistory]);

  async function startRecording() {
    if (!micSupported) {
      setStatus("Browser speech recognition unavailable. Type your question instead.");
      return;
    }

    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) { setStatus("Browser transcription unavailable. Type your question instead."); return; }
    try {
      const recognition = new Recognition();
      transcriptBeforeCaptureRef.current = transcript.trim();
      microphoneUsedRef.current = false;
      setLastDuration(0);
      recordingStartedAtRef.current = Date.now();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        const finalParts: string[] = [];
        const interimParts: string[] = [];
        for (let index = 0; index < event.results.length; index += 1) {
          const result = event.results[index];
          (result.isFinal ? finalParts : interimParts).push(result[0].transcript.trim());
        }
        if (finalParts.length) {
          microphoneUsedRef.current = true;
          setTranscript([transcriptBeforeCaptureRef.current, ...finalParts].filter(Boolean).join(" "));
        }
        setInterimTranscript(interimParts.join(" "));
      };
      recognition.onend = () => {
        const startedAt = recordingStartedAtRef.current;
        setLastDuration(microphoneUsedRef.current && startedAt ? Math.min(900, Math.round((Date.now() - startedAt) / 1000)) : 0);
        recordingStartedAtRef.current = null;
        setRecording(false);
        setInterimTranscript("");
        setStatus("Transcription ended. Review your text before sending.");
      };
      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
      setStatus("Browser speech recognition active. Your browser may process speech via its provider; AFF saves text only.");
    } catch (error) {
      recordingStartedAtRef.current = null;
      setRecording(false);
      setStatus(getErrorMessage(error, "Unable to start speech recognition. Type your question instead."));
    }
  }

  function stopRecording() {
    recognitionRef.current?.stop();
    setStatus("Finishing transcription...");
  }

  function speak(text: string) {
    if (!speechSupported) {
      setStatus("Text-to-speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 0.9;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  }

  async function sendPrompt(event?: React.FormEvent<HTMLFormElement>, override?: string) {
    event?.preventDefault();
    const prompt = (override ?? transcript).trim();
    if (recording || sending || (exercise && (override || practiceStep === null))) return;
    if (exercise && prompt.length > practiceResponseLimit) {
      setStatus("Enter a guided reflection of up to 3,400 characters."); return;
    }
    if (!prompt || prompt.length > 4000) {
      setStatus("Speak or type a question of up to 4,000 characters.");
      return;
    }

    const selectedSource = !override && microphoneUsedRef.current ? "microphone" : "typed";
    const duration = selectedSource === "microphone" ? lastDuration : 0;
    setSending(true);
    setStatus(exercise ? "Saving guided reflection..." : "AFF AI Voice Coach is preparing a spoken response...");
    setTranscript("");
    setInterimTranscript("");

    const studentMessage: VoiceMessage = {
      id: `student-${Date.now()}`,
      coach_mode: mode,
      role: "student",
      transcript: prompt,
      audio_duration_seconds: duration,
      source: selectedSource,
      created_at: new Date().toISOString()
    };

    try {
      const response = await fetch("/api/voice-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: prompt,
          mode,
          durationSeconds: duration,
          source: selectedSource,
          ...(exercise && practiceStep !== null ? {practice:{exerciseId:exercise.id,step:practiceStep}} : {})
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to answer Voice Coach prompt.");

      const assistantMessage: VoiceMessage = {
        id: `assistant-${Date.now()}`,
        coach_mode: mode,
        role: "assistant",
        transcript: payload.answer,
        topic: payload.topic,
        recommendations: payload.recommendations,
        source: "tts",
        created_at: new Date().toISOString()
      };
      if (exercise) {
        if (typeof payload.savedPrompt === "string") studentMessage.transcript = payload.savedPrompt;
        if (payload.practiceNextStep === 1 || payload.practiceNextStep === 2 || payload.practiceNextStep === null) {
          setPracticeStep(payload.practiceNextStep);
        }
      }
      setMessages((current) => [...current, studentMessage, assistantMessage]);
      setStatus(exercise ? "Guided reflection saved. No grade awarded." : "Voice response generated and saved.");
      speak(payload.answer);
    } catch (error) {
      setTranscript(prompt);
      setStatus(getErrorMessage(error, "Unable to answer Voice Coach prompt."));
    } finally {
      setSending(false);
      setLastDuration(0);
      microphoneUsedRef.current = false;
    }
  }

  const activeMode = voiceCoachModes.find((item) => item.mode === mode) ?? voiceCoachModes[1];

  return (
    <>
      <PageHeader
        eyebrow="AFF AI Voice Coach"
        title="Speak with the Academy coaching system."
        text="Practice Forex Anatomy, institutional trading logic, civic leadership, career readiness, and certification preparation using browser transcription, spoken responses and saved text history. Responses use educational rules and curriculum context; audio is not stored by AFF."
      />

      <Section>
        <SectionInner className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
          <IntelligencePathwayRibbon stage="voice" />
          <section className="terminal-panel overflow-hidden">
            <div className="border-b border-gold-500/20 p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-3">
                  <Bot className="mt-1 text-gold-300" size={26} />
                  <div>
                    <h2 className="text-2xl font-semibold text-white">Voice Conversation</h2>
                    <p className="mt-2 text-sm leading-6 text-ink/64" role="status">{status}</p>
                  </div>
                </div>
                <Link className="inline-flex items-center justify-center gap-2 border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-300" href="/ai-coach">
                  <Sparkles size={16} /> Open AI Coach
                </Link>
              </div>
            </div>

            <div className="grid max-h-[620px] min-h-[430px] gap-4 overflow-y-auto p-5">
              {loading ? <p className="text-ink/70">Loading voice history...</p> : null}
              {!loading && messages.length === 0 ? (
                <div className="border border-gold-500/20 bg-navy-950 p-5">
                  <p className="text-lg font-semibold text-white">Start a voice coaching session.</p>
                  <p className="mt-2 leading-7 text-ink/70">Choose a coach mode, record or type a prompt, then play the spoken response.</p>
                </div>
              ) : null}
              {messages.map((message) => (
                <article key={message.id} className={`border p-4 ${message.role === "assistant" ? "border-gold-500/24 bg-navy-950" : "border-gold-500/14 bg-navy-900"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {message.role === "assistant" ? <Bot className="text-gold-300" size={17} /> : <User className="text-gold-300" size={17} />}
                      <p className="text-xs uppercase tracking-[.18em] text-gold-300">{message.role === "assistant" ? message.topic ?? message.coach_mode : "Student"}</p>
                    </div>
                    {message.role === "assistant" ? (
                      <button className="inline-flex items-center gap-2 border border-gold-500/30 px-3 py-1 text-xs font-semibold text-gold-300" type="button" onClick={() => speak(message.transcript)}>
                        <Volume2 size={14} /> Play
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-3 whitespace-pre-line leading-7 text-ink/78">{message.transcript}</p>
                  {message.recommendations?.length ? (
                    <div className="mt-4 grid gap-2">
                      <p className="text-xs uppercase tracking-[.18em] text-gold-300">Lesson suggestions</p>
                      <p className="text-xs leading-5 text-ink/60">Recorded with this response; publication and access may change. New suggestions require verified active enrollment.</p>
                      {message.recommendations.map((recommendation) => (
                        <Link key={`${message.id}-${recommendation.href}`} className="border border-gold-500/16 bg-navy-900 px-3 py-2 text-sm text-ink/74 hover:border-gold-400/60" href={recommendation.href}>
                          <span className="font-semibold text-white">{recommendation.lessonTitle}</span>
                          <span className="block text-xs text-ink/54">{recommendation.courseTitle}</span>
                          <span className="mt-1 block text-xs leading-5 text-ink/68">{recommendation.reason}</span>
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            <section className="grid gap-4 border-t border-gold-500/20 bg-navy-950 p-5" aria-labelledby="guided-practice-title">
              <div>
                <h2 id="guided-practice-title" className="text-xl font-semibold text-white">Socratic guided practice</h2>
                <p className="mt-2 text-sm leading-6 text-ink/70">Choose a scenario and explain your own reasoning in three stages. Reference feedback is prepared in advance, not automated grading. Reflections are saved with your authorized conversation history; this page does not resume an unfinished sequence after refresh.</p>
              </div>
              <label className="grid gap-2 text-sm font-semibold text-ink/76">
                Learning activity
                <select className="border border-gold-500/24 bg-navy-900 p-3 text-white" value={practiceId} disabled={recording || sending || Boolean(transcript.trim())} onChange={event=>{setPracticeId(event.target.value);setPracticeStep(0);}}>
                  <option value="">Open coaching conversation</option>
                  {practiceExercises.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
              {exercise ? (
                <div className="grid gap-3 border border-gold-500/24 bg-navy-900 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-300">Hypothetical learning scenario</p>
                  <p className="leading-7 text-ink/78">{exercise.scenario}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {practiceStages.map((stage,index)=><div key={stage} className={practiceStep===index?"border border-gold-400 bg-gold-500 p-2 text-center text-xs font-bold text-navy-950":"border border-gold-500/24 p-2 text-center text-xs text-ink/70"} aria-current={practiceStep===index?"step":undefined}>{index+1}. {stage}</div>)}
                  </div>
                  {currentQuestion ? (
                    <>
                      <p className="text-base font-semibold leading-7 text-white">{currentQuestion}</p>
                      <button className="w-fit border border-gold-500/30 px-3 py-2 text-sm font-semibold text-gold-300 disabled:opacity-60" type="button" disabled={!speechSupported||recording||sending} onClick={()=>speak(exercise.scenario+" "+currentQuestion)}><Volume2 size={16} className="inline" /> Listen to scenario and question</button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm leading-6 text-ink/76">Review the reference discussion in your conversation and identify what you would improve. No grade or certification was assigned.</p>
                      <button type="button" className="w-fit border border-gold-500/30 px-3 py-2 text-sm font-semibold text-gold-300" onClick={()=>setPracticeStep(0)} disabled={recording||sending}>Restart this practice</button>
                    </>
                  )}
                </div>
              ) : null}
            </section>

            <form className="grid gap-4 border-t border-gold-500/20 p-5" onSubmit={(event) => sendPrompt(event)}>
              <textarea
                className="min-h-28 border border-gold-500/24 bg-navy-950 px-4 py-3 text-white outline-none focus:border-gold-400"
                placeholder={exercise ? "Speak or type your reasoning for the current question..." : "Record with the microphone or type your question..."}
                aria-label={exercise ? "Your guided reflection" : "Your coaching question"}
                maxLength={exercise ? practiceResponseLimit : 4000}
                value={`${transcript}${interimTranscript ? ` ${interimTranscript}` : ""}`}
                onChange={(event) => {
                  setTranscript(event.target.value);
                  setInterimTranscript("");
                }}
                disabled={sending || recording || Boolean(exercise && practiceStep===null)}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                {!recording ? (
                  <button className="inline-flex items-center justify-center gap-2 border border-gold-500/45 px-4 py-3 font-bold text-gold-300 disabled:opacity-60" type="button" onClick={startRecording} disabled={!micSupported || sending || Boolean(exercise && practiceStep===null)}>
                    <Mic size={18} /> Record
                  </button>
                ) : (
                  <button className="inline-flex items-center justify-center gap-2 border border-red-400/50 px-4 py-3 font-bold text-red-200" type="button" onClick={stopRecording}>
                    <Square size={18} /> Stop
                  </button>
                )}
                <button className="inline-flex items-center justify-center gap-2 border border-gold-500/45 px-4 py-3 font-bold text-gold-300" type="button" onClick={() => window.speechSynthesis?.cancel()}>
                  <MicOff size={18} /> Mute
                </button>
                <button className="inline-flex items-center justify-center gap-2 bg-gold-500 px-4 py-3 font-bold text-navy-950 disabled:opacity-60" type="submit" disabled={sending || recording || Boolean(exercise && practiceStep===null)}>
                  <Send size={18} /> {exercise ? "Save reflection" : "Send"}
                </button>
              </div>
            </form>
          </section>

          <aside className="grid h-fit gap-6">
            <section className="terminal-panel p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-white">Coach Modes</h2>
                <button className="text-gold-300" type="button" onClick={()=>{setLoading(true);void loadHistory();}} disabled={loading} aria-label="Refresh voice coach history">
                  <RefreshCw size={18} />
                </button>
              </div>
              <div className="mt-4 grid gap-2">
                {voiceCoachModes.map((item) => (
                  <button key={item.mode} className={`border px-4 py-3 text-left ${mode === item.mode ? "border-gold-400 bg-gold-500 text-navy-950" : "border-gold-500/24 bg-navy-950 text-ink/76"}`} type="button" disabled={sending||recording} onClick={() => setMode(item.mode)}>
                    <span className="block font-semibold">{item.label}</span>
                    <span className={`mt-1 block text-xs leading-5 ${mode === item.mode ? "text-navy-900" : "text-ink/54"}`}>{item.description}</span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-sm leading-6 text-ink/68">{activeMode.focus}</p>
            </section>

            {!exercise ? <section className="terminal-panel p-5">
              <h2 className="text-xl font-semibold text-white">Prompt Starters</h2>
              <div className="mt-4 grid gap-2">
                {promptStarters.map((prompt) => (
                  <button key={prompt} className="border border-gold-500/24 bg-navy-950 px-4 py-3 text-left text-sm text-ink/76 hover:border-gold-400/60" type="button" onClick={() => sendPrompt(undefined, prompt)} disabled={sending || recording}>
                    {prompt}
                  </button>
                ))}
              </div>
            </section> : null}

            <section className="grid gap-px overflow-hidden border border-gold-500/20 bg-gold-500/14">
              <Metric label="Voice Exchanges" value={String(usage.exchanges)} />
              <Metric label="Spoken Responses" value={String(usage.assistantResponses)} />
              <Metric label="Recorded Seconds" value={String(usage.seconds)} />
              <Metric label="Response engine" value="Rules-based" />
            </section>

            <section className="terminal-panel p-5">
              <div className="flex items-center gap-3">
                <Play className="text-gold-300" size={20} />
                <h2 className="text-xl font-semibold text-white">Voice Architecture</h2>
              </div>
              <p className="mt-3 text-sm leading-7 text-ink/70">
                The current build uses browser microphone capture, Web Speech transcription when available, and browser text-to-speech. It uses topic matching and curriculum references; a generative AI or external voice model is not connected.
              </p>
            </section>
          </aside>
        </SectionInner>
      </Section>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-navy-950 p-4">
      <p className="text-xs uppercase tracking-[.18em] text-ink/54">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}
