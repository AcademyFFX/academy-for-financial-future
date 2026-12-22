"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Bot, Download, FileImage, FileText, RefreshCw, Send, ShieldCheck, Upload, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { IntelligencePathwayRibbon } from "@/components/intelligence-pathway-ribbon";
import { Section, SectionInner } from "@/components/section";
import { chartAnalysisSections, chartEvidenceMime, validateChartEvidence, type ChartEvidencePacket } from "@/lib/chart-analyst";
import { CandleIntelligenceLab } from "@/components/candle-intelligence-lab";
import { ChartEvidenceEditor, EvidenceImage, EvidenceLocationText } from "@/components/chart-evidence-editor";
import { buildChartReportPdf } from "@/lib/chart-report-pdf";
import { getClientAdminStatus } from "@/lib/admin-client";
import { getChartAssetPresentation, normalizeChartReport, type ChartReport } from "@/lib/chart-report";
import { createClient } from "@/lib/supabase";

const acceptedTypes = ".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf";
const platforms = ["TradingView", "MT4", "MT5", "PNG/JPG Chart", "PDF Chart Packet"];

export default function ChartAnalystPage() {
  const router = useRouter();
  const [studentId, setStudentId] = useState("");
  const [reports, setReports] = useState<ChartReport[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileVersion,setFileVersion]=useState(0);
  const [editorVersion,setEditorVersion]=useState(0);
  const [evidence,setEvidence]=useState<ChartEvidencePacket>({instrument:"",timeframe:"",entries:[]});
  const [platform, setPlatform] = useState("TradingView");
  const [studentNotes, setStudentNotes] = useState("");
  const [reviewMode, setReviewMode] = useState(false);
  const [activeReport, setActiveReport] = useState<ChartReport | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [status, setStatus] = useState("Loading AFF AI Chart Analyst history...");

  const analytics = useMemo(() => {

    return {
      reports: reports.length,
      legacy: reports.filter((report) => report.analysis_status === "legacy_unverified").length,
      reviewMode: reports.filter((report) => report.dr_moricette_review_mode).length,
      checklists: reports.filter((report) => report.analysis_status === "checklist_only").length
    };
  }, [reports]);
  const activeAsset = useMemo(() => activeReport ? getChartAssetPresentation(activeReport) : null, [activeReport]);

  const savedMarkers=useMemo(()=>activeReport?.sections.flatMap(section=>(section.evidence??[]).flatMap(item=>item.location.kind==="image"&&item.pointNumber!==undefined?[{x:item.location.x,y:item.location.y,label:item.pointNumber}]:[]))??[],[activeReport]);

  function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error) return error.message;
    if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
    return fallback;
  }

  const loadReports = useCallback(async (signal?:AbortSignal) => {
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

      setStudentId(user.id);
      const admin = await getClientAdminStatus();
      if(signal?.aborted)return;
      setIsAdmin(admin);
      let query = supabase
        .from("chart_analyst_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(admin ? 200 : 50);
      if (!admin) query = query.eq("student_id", user.id);

      const { data, error } = await (signal?query.abortSignal(signal):query);
      if(signal?.aborted)return;

      if (error) throw error;
      const rows = (await Promise.all((data ?? []).map(async (row) => {
        const storagePath = typeof row.storage_path === "string" ? row.storage_path : "";
        const { data: signedAsset } = storagePath
          ? await supabase.storage.from("chart-analyst-uploads").createSignedUrl(storagePath, 60 * 60)
          : { data: null };
        return normalizeChartReport(row, signedAsset?.signedUrl ?? null);
      }))).filter((report): report is ChartReport => report !== null);
      if(signal?.aborted)return;
      setReports(rows);
      setActiveReport(rows[0] ?? null);
      setLoadError("");
      setStatus(admin ? "AFF AI Chart Analyst ready in administrator view." : "AFF AI Chart Analyst ready.");
    } catch (error) {
      if(signal?.aborted)return;
      const message = getErrorMessage(error, "Run the Chart Analyst migration to enable report history.");
      setLoadError(message);
      setStatus(message);
    } finally {
      if(!signal?.aborted)setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Schedule one cancelable initial network load after mount, rather than
    // reset loading synchronously or start a discarded StrictMode request.
    const controller=new AbortController();
    const timer=setTimeout(()=>{void loadReports(controller.signal);},0);
    return ()=>{clearTimeout(timer);controller.abort();};
  }, [loadReports]);

  async function submitAnalysis(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setStatus("Upload a TradingView, MT4, MT5, PNG, JPG, or PDF chart file first.");
      return;
    }

    if (!studentId||analyzing) return;
    if (selectedFile.size < 1 || selectedFile.size > 20 * 1024 * 1024) { setStatus("Chart files must be nonempty and 20 MB or smaller."); return; }
    const mime=chartEvidenceMime(selectedFile.name);
    if(!mime||(selectedFile.type&&selectedFile.type!==mime)){setStatus("Choose a PNG, JPEG or PDF with a matching file type.");return;}
    const validated=validateChartEvidence(evidence,selectedFile.name);
    if(!validated.ok){setStatus(validated.error);return;}
    setAnalyzing(true);
    setStatus("Uploading chart and preparing an educational review checklist...");

    try {
      const supabase = createClient();
      const storagePath = `${studentId}/${Date.now()}-${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: uploadError } = await supabase.storage
        .from("chart-analyst-uploads")
        .upload(storagePath, selectedFile, {
          cacheControl: "3600",
          contentType: mime
        });

      if (uploadError) throw uploadError;

      const response = await fetch("/api/chart-analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: selectedFile.name,
          fileType: mime,
          fileSize: selectedFile.size,
          storagePath,
          platform,
          studentNotes,
          evidence: validated.evidence,
          drMoricetteReviewMode: reviewMode
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to analyze chart.");

      const { data: signedAsset, error: signedAssetError } = await supabase.storage
        .from("chart-analyst-uploads")
        .createSignedUrl(storagePath, 60 * 60);
      const report = normalizeChartReport(payload.report, signedAsset?.signedUrl ?? null);
      if (!report) throw new Error("The saved chart report returned an invalid response.");
      setReports((current) => [report, ...current]);
      setActiveReport(report);
      setSelectedFile(null);
      setEvidence({instrument:"",timeframe:"",entries:[]});
      setFileVersion(version=>version+1);
      setStudentNotes("");
      setStatus(signedAssetError
        ? "Checklist saved. The private chart preview is temporarily unavailable."
        : "Checklist saved. Visual assessment has not been performed.");
    } catch (error) {
      setStatus(getErrorMessage(error, "Unable to upload or analyze chart."));
    } finally {
      setAnalyzing(false);
    }
  }

  function downloadReport(report: ChartReport) {
    const pdf = buildChartReportPdf(report);
    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `AFF-chart-analysis-${report.id}.pdf`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        eyebrow="AFF AI Chart Analyst"
        title="Chart evidence and educational review checklist."
        text="Mark evidence on a chart image or cite a PDF page, explain your reasoning and save a structured review checklist. Automated image interpretation and verified grading are not enabled."
      />

      <Section>
        <SectionInner className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
          <IntelligencePathwayRibbon stage="chart" />
          <section className="grid gap-6">
            <div className="terminal-panel p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[.22em] text-gold-300">Chart Intelligence</p>
                  <p className="mt-2 text-sm leading-6 text-ink/70" role="status">{status}</p>
                </div>
                <Link className="inline-flex items-center justify-center gap-2 border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-300" href="/ai-coach">
                  <Bot size={16} /> Connect AI Coach
                </Link>
              </div>
            </div>

            <CandleIntelligenceLab />

            <form id="chart-evidence-intake" className="terminal-panel grid gap-5 p-5 scroll-mt-24" onSubmit={submitAnalysis}>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2 text-sm font-semibold text-ink/72">
                  Chart platform
                  <select className="border border-gold-500/24 bg-navy-950 px-3 py-3 text-white outline-none focus:border-gold-400" value={platform} disabled={analyzing} onChange={(event) => setPlatform(event.target.value)}>
                    {platforms.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-ink/72">
                  Upload chart file
                  <input className="border border-gold-500/24 bg-navy-950 px-3 py-3 text-white outline-none file:mr-3 file:border-0 file:bg-gold-500 file:px-3 file:py-2 file:font-bold file:text-navy-950" key={fileVersion} type="file" accept={acceptedTypes} disabled={analyzing} onChange={(event) => {setSelectedFile(event.target.files?.[0] ?? null);setEvidence({instrument:"",timeframe:"",entries:[]});setEditorVersion(version=>version+1);}} />
                </label>
              </div>

              {selectedFile&&selectedFile.size<=20*1024*1024&&chartEvidenceMime(selectedFile.name)?<ChartEvidenceEditor key={editorVersion} file={selectedFile} value={evidence} onChange={setEvidence} disabled={analyzing}/>:null}

              <label className="grid gap-2 text-sm font-semibold text-ink/72">
                Student chart notes
                <textarea className="min-h-28 border border-gold-500/24 bg-navy-950 px-3 py-3 text-white outline-none focus:border-gold-400" value={studentNotes} maxLength={8000} disabled={analyzing} onChange={(event) => setStudentNotes(event.target.value)} placeholder="Instrument and timeframe; observed swing points or liquidity levels; proposed invalidation; evidence supporting or contradicting your interpretation; what you want the instructor to review." />
              </label>

              <label className="flex items-center gap-3 border border-gold-500/20 bg-navy-950 p-4 text-sm font-semibold text-ink/78">
                <input className="h-4 w-4 accent-gold-500" type="checkbox" checked={reviewMode} disabled={analyzing} onChange={(event) => setReviewMode(event.target.checked)} />
                Request instructor review (not yet completed)
              </label>

              <button className="inline-flex items-center justify-center gap-2 bg-gold-500 px-5 py-3 font-bold text-navy-950 disabled:opacity-60" type="submit" disabled={analyzing||!selectedFile||!studentId}>
                <Send size={18} /> Save Chart & Checklist
              </button>
            </form>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Metric icon={<FileText size={20} />} label="Reports" value={String(analytics.reports)} />
              <Metric icon={<BarChart3 size={20} />} label="Verified Grade" value="Not assessed" />
              <Metric icon={<ShieldCheck size={20} />} label="Review Requests" value={String(analytics.reviewMode)} />
              <Metric icon={<Wand2 size={20} />} label="Legacy Unverified" value={String(analytics.legacy)} />
            </section>

            <section className="terminal-panel overflow-hidden">
              <div className="border-b border-gold-500/20 p-5">
                <div className="flex items-center gap-3">
                  <FileImage className="text-gold-300" size={22} />
                  <h2 className="text-xl font-semibold text-white">Analysis Engine Sections</h2>
                </div>
              </div>
              <div className="grid gap-px bg-gold-500/14 md:grid-cols-2">
                {chartAnalysisSections.map((section, index) => (
                  <div key={section} className="bg-navy-950 p-4">
                    <p className="text-xs uppercase tracking-[.18em] text-gold-300">{String(index + 1).padStart(2, "0")}</p>
                    <p className="mt-2 font-semibold text-white">{section}</p>
                  </div>
                ))}
              </div>
            </section>
          </section>

          <aside className="grid h-fit gap-6">
            <section className="terminal-panel p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-white">Report History</h2>
                <button className="text-gold-300" type="button" onClick={()=>{setLoading(true);void loadReports();}} disabled={loading} aria-label="Refresh chart reports">
                  <RefreshCw size={18} />
                </button>
              </div>
              <div className="mt-4 grid gap-2">
                {loading ? <p className="text-sm text-ink/68">Loading reports...</p> : null}
                {!loading && loadError ? <p className="text-sm text-red-300">Report history could not be loaded: {loadError}</p> : null}
                {!loading && !loadError && reports.length === 0 ? <p className="text-sm text-ink/68">No chart analysis reports yet.</p> : null}
                {reports.map((report) => (
                  <button key={report.id} className={`border px-4 py-3 text-left ${activeReport?.id === report.id ? "border-gold-400 bg-gold-500 text-navy-950" : "border-gold-500/24 bg-navy-950 text-ink/76"}`} type="button" onClick={() => setActiveReport(report)}>
                    <span className="block font-semibold">{report.file_name}</span>
                    <span className={`mt-1 block text-xs ${activeReport?.id === report.id ? "text-navy-900" : "text-ink/54"}`}>{report.platform} | {report.analysis_status === "legacy_unverified" ? "Legacy, unverified" : "Checklist only"}</span>
                    {isAdmin ? <span className={`mt-1 block text-[11px] ${activeReport?.id === report.id ? "text-navy-800" : "text-ink/46"}`}>Student: {report.student_id || "not recorded"}</span> : null}
                  </button>
                ))}
              </div>
            </section>

            {activeReport ? (
              <section className="terminal-panel overflow-hidden">
                <div className="border-b border-gold-500/20 p-5">
                  <h2 className="text-xl font-semibold text-white">Chart Review Checklist</h2>
                  <p className="mt-2 text-sm text-ink/64">{activeReport.analysis_status === "legacy_unverified" ? "Legacy template report: the uploaded chart was not visually examined. Historical grades are withheld as unverified." : activeReport.summary}</p>
                  <button className="mt-4 inline-flex items-center justify-center gap-2 border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300" type="button" onClick={() => downloadReport(activeReport)}>
                    <Download size={16} /> Download PDF
                  </button>
                </div>
                <div className="border-b border-gold-500/20 bg-navy-950 p-4">
                  <p className="mb-3 text-xs uppercase tracking-[.18em] text-gold-300">Submitted Chart</p>
                  {activeAsset?.kind === "image" ? (
                    <a href={activeAsset.url} target="_blank" rel="noreferrer">
                      {/* A dynamic Supabase Storage host cannot be declared in Next image config. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {savedMarkers.length?<EvidenceImage src={activeAsset.url} alt={`Submitted chart: ${activeAsset.label}`} markers={savedMarkers}/>:<img className="max-h-[520px] w-full object-contain" src={activeAsset.url} alt={`Submitted chart: ${activeAsset.label}`} />}
                    </a>
                  ) : activeAsset?.kind === "document" ? (
                    <a className="inline-flex items-center gap-2 border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300" href={activeAsset.url} target="_blank" rel="noreferrer">
                      <FileText size={16} /> Open submitted chart document
                    </a>
                  ) : (
                    <p className="text-sm text-ink/64">The report exists, but no recoverable chart asset URL was recorded.</p>
                  )}
                </div>
                <div className="grid gap-px bg-gold-500/14">
                  {activeReport.sections.length === 0 ? <p className="bg-navy-950 p-4 text-sm text-ink/64">No valid analysis sections were stored for this report.</p> : null}
                  {activeReport.sections.map((section) => (
                    <div key={section.title} className="bg-navy-950 p-4">
                      <p className="text-xs uppercase tracking-[.18em] text-gold-300">{section.title}</p>
                      <p className="mt-2 text-sm leading-6 text-ink/72">{section.finding}</p>
                      <p className="mt-2 text-sm text-gold-300">Evidence exercise: {section.action}</p>
                      <p className="mt-2 text-sm font-semibold text-white">Not assessed</p>
                      {section.evidence?.map((item,index)=><div className="mt-3 grid gap-2 border border-gold-500/20 bg-navy-900 p-3" key={index}>
                        <p className="font-semibold text-gold-300">Student evidence point {item.pointNumber??index+1} — unverified</p>
                        <p className="text-xs text-ink/65"><EvidenceLocationText location={item.location}/></p>
                        <p className="break-words text-sm text-ink/78"><strong>Observation:</strong> {item.observation}</p>
                        <p className="break-words text-sm text-ink/78"><strong>Interpretation:</strong> {item.interpretation}</p>
                        <p className="break-words text-sm text-ink/78"><strong>Counter-evidence:</strong> {item.counterEvidence}</p>
                      </div>)}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="terminal-panel p-5">
              <div className="flex items-center gap-3">
                <Upload className="text-gold-300" size={20} />
                <h2 className="text-xl font-semibold text-white">Vision Architecture</h2>
              </div>
              <p className="mt-3 text-sm leading-7 text-ink/70">
                Uploads remain private. Numbered image markers and PDF page references are student-supplied. Evidence claims have not been independently verified, and no visual assessment, scoring or instructor approval is generated.
              </p>
            </section>
          </aside>
        </SectionInner>
      </Section>
    </>
  );
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <article className="terminal-panel p-5">
      <div className="text-gold-300">{icon}</div>
      <p className="mt-4 text-sm uppercase tracking-[.18em] text-ink/54">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </article>
  );
}
