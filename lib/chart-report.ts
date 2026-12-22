import type { ChartAnalystSection } from "@/lib/chart-analyst";

export type ChartReport = {
  id: string | number;
  student_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  public_url: string | null;
  platform: string;
  dr_moricette_review_mode: boolean;
  student_notes: string | null;
  summary: string;
  overall_grade: number | null;
  analysis_status: "legacy_unverified" | "checklist_only";
  risk_rating: string;
  sections: ChartAnalystSection[];
  created_at: string;
};



function text(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function safeWebUrl(value: unknown) {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseSections(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}


type StoredEvidenceEntry=NonNullable<ChartAnalystSection["evidence"]>[number];
function normalizeStoredEvidence(value:unknown,title:string):StoredEvidenceEntry[]{
  if(!Array.isArray(value))return [];
  return value.slice(0,8).flatMap<StoredEvidenceEntry>(raw=>{
    if(!raw||typeof raw!=="object")return [];
    const row=raw as Record<string,unknown>, loc=row.location;
    const observation=text(row.observation),interpretation=text(row.interpretation),counterEvidence=text(row.counterEvidence);
    if(row.section!==title||[observation,interpretation,counterEvidence].some(s=>!s||s.length>400)||!loc||typeof loc!=="object")return [];
    const location=loc as Record<string,unknown>;
    const pointNumber=typeof row.pointNumber==="number"&&Number.isInteger(row.pointNumber)&&row.pointNumber>=1&&row.pointNumber<=8?row.pointNumber:undefined;
    if(pointNumber===undefined)return [];
    if(location.kind==="image"&&typeof location.x==="number"&&typeof location.y==="number"&&Number.isInteger(location.x)&&Number.isInteger(location.y)&&location.x>=0&&location.x<=10000&&location.y>=0&&location.y<=10000)return [{section:title,pointNumber,location:{kind:"image" as const,x:location.x,y:location.y},observation,interpretation,counterEvidence}];
    if(location.kind==="pdf"&&typeof location.page==="number"&&Number.isInteger(location.page)&&location.page>=1&&location.page<=500)return [{section:title,pointNumber,location:{kind:"pdf" as const,page:location.page},observation,interpretation,counterEvidence}];
    return [];
  });
}

export function normalizeChartSections(value: unknown): ChartAnalystSection[] {
  return parseSections(value).flatMap((candidate) => {
    if (!candidate || typeof candidate !== "object") return [];
    const row = candidate as Record<string, unknown>;
    const title = text(row.title);
    if (!title) return [];


    return [{
      title,
      finding: text(row.finding, "No finding was recorded for this section."),
      grade: "Not assessed" as const,
      action: text(row.action, "Review this section with an AFF instructor."),
      evidence: normalizeStoredEvidence(row.evidence,title)
    }];
  });
}

export function normalizeChartReport(value: unknown, authorizedAssetUrl: string | null = null): ChartReport | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = typeof row.id === "number" || typeof row.id === "string" ? row.id : "";
  const fileName = text(row.file_name);
  if (id === "" || !fileName) return null;

  const parsedSize = Number(row.file_size ?? 0);
  return {
    id,
    student_id: text(row.student_id),
    file_name: fileName,
    file_type: text(row.file_type),
    file_size: Number.isFinite(parsedSize) ? parsedSize : 0,
    storage_path: text(row.storage_path),
    public_url: safeWebUrl(authorizedAssetUrl),
    platform: text(row.platform, "Chart"),
    dr_moricette_review_mode: row.dr_moricette_review_mode === true || row.dr_moricette_review_mode === "true",
    student_notes: text(row.student_notes) || null,
    summary: text(row.summary, "No analysis summary was recorded."),
    // Historical numbers are preserved in the database, not presented as validated grades.
    overall_grade: null,
    analysis_status: row.analysis_status === "checklist_only" ? "checklist_only" : "legacy_unverified",
    risk_rating: "Not assessed",
    sections: normalizeChartSections(row.sections).map(section => row.analysis_status === "checklist_only" ? section : {
      ...section,
      evidence: undefined,
      finding: "Historical template finding withheld: no visual evidence was verified.",
      action: "Use the uploaded chart to record observable evidence for instructor review."
    }),
    created_at: text(row.created_at)
  };
}

export function isImageChartReport(report: Pick<ChartReport, "file_name" | "file_type">) {
  return report.file_type.toLowerCase().startsWith("image/") || /\.(png|jpe?g)$/i.test(report.file_name);
}

export function getChartAssetPresentation(report: Pick<ChartReport, "file_name" | "file_type" | "public_url">) {
  if (!report.public_url) return { kind: "missing" as const, url: null, label: report.file_name };
  return {
    kind: isImageChartReport(report) ? "image" as const : "document" as const,
    url: report.public_url,
    label: report.file_name
  };
}
