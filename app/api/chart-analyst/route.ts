import { NextResponse } from "next/server";
import { analyzeChartSubmission, chartEvidenceMime, validateChartEvidence } from "@/lib/chart-analyst";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const { fileName, fileType, fileSize, storagePath, platform, studentNotes, drMoricetteReviewMode, evidence } = await request.json();
    const safeFileName = typeof fileName === "string" ? fileName.trim() : "";
    const path = typeof storagePath === "string" ? storagePath : "";
    const size = Number(fileSize);
    const safePlatform = typeof platform === "string" ? platform.trim() : "TradingView";
    const notes = typeof studentNotes === "string" ? studentNotes.trim() : "";
    if (!safeFileName || safeFileName.length > 255 || !/\.(png|jpe?g|pdf)$/i.test(safeFileName)
      || !path.startsWith(user.id + "/") || !/^[a-zA-Z0-9._-]+$/.test(path.slice(user.id.length + 1))
      || !Number.isSafeInteger(size) || size < 1 || size > 20 * 1024 * 1024 || notes.length > 8000
      || !["TradingView", "MT4", "MT5", "PNG/JPG Chart", "PDF Chart Packet"].includes(safePlatform)) {
      return NextResponse.json({ error: "Invalid chart submission." }, { status: 400 });
    }

    const expectedMime=chartEvidenceMime(safeFileName);
    if(!expectedMime||chartEvidenceMime(path)!==expectedMime||(typeof fileType==="string"&&fileType.includes("/")&&fileType!==expectedMime))return NextResponse.json({error:"Chart file type does not match the filename."},{status:400});
    const validatedEvidence=validateChartEvidence(evidence,safeFileName);
    if(!validatedEvidence.ok)return NextResponse.json({error:validatedEvidence.error},{status:400});

    // Confirm the authenticated student can access their uploaded private file.
    const { data: asset, error: assetError } = await supabase.storage.from("chart-analyst-uploads").createSignedUrl(path, 60);
    if (assetError || !asset?.signedUrl) return NextResponse.json({ error: "Private chart upload could not be verified." }, { status: 400 });

    const reviewRequested = drMoricetteReviewMode === true;
    const analysis = analyzeChartSubmission({ fileName: safeFileName, platform: safePlatform, studentNotes: notes, drMoricetteReviewMode: reviewRequested, evidence: validatedEvidence.evidence });
    const server = createSupabaseAdminClient();
    const { data, error } = await server.rpc("aff_int_save_chart_checklist", {
      p_student: user.id, p_file_name: safeFileName, p_file_type: expectedMime,
      p_file_size: size, p_path: path, p_platform: safePlatform, p_notes: notes || null,
      p_review_requested: reviewRequested, p_summary: analysis.summary, p_sections: analysis.sections
    });
    if (error || !data) return NextResponse.json({ error: "Checklist could not be saved. No successful assessment was recorded." }, { status: 503 });
    const report = Array.isArray(data) ? data[0] : data;
    if (!report) return NextResponse.json({ error: "Checklist receipt is unavailable." }, { status: 503 });
    return NextResponse.json({ report, analysis });
  } catch {
    return NextResponse.json({ error: "Unable to save chart checklist." }, { status: 500 });
  }
}
