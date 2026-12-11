import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export async function POST(request: Request) {
  // Keep the endpoint closed until deployment and abuse controls are reviewed.
  if (process.env.AFF_CERTIFICATE_VERIFICATION_ENABLED !== "true") {
    return reply({ error: "Verification service unavailable." }, 503);
  }
  try {
    const raw = await request.text();
    if (raw.length > 2048) return reply({ error: "Invalid verification request." }, 400);
    let body;
    try { body = JSON.parse(raw); } catch {
      return reply({ error: "Invalid verification request." }, 400);
    }
    if (!body || typeof body !== "object" ||
        !["legacy", "digital"].includes(body.registry) ||
        typeof body.certificateNumber !== "string") {
      return reply({ error: "Invalid verification request." }, 400);
    }
    const number = body.certificateNumber.trim();
    if (!number || number.length > 128) return reply({ error: "Invalid verification request." }, 400);
    const code = typeof body.verificationCode === "string" ? body.verificationCode.trim() : "";
    if (body.registry === "legacy" && (!code || code.length > 128)) {
      return reply({ error: "Invalid verification request." }, 400);
    }
    const supabase = createSupabaseAdminClient();
    const result = body.registry === "legacy"
      ? await supabase.from("certificates")
          .select("certificate_number,student_name,course_name,issue_date")
          .eq("certificate_number", number.toUpperCase())
          .eq("verification_code", code.toUpperCase()).maybeSingle()
      : await supabase.from("digital_certificates")
          .select("certificate_number,student_name,certificate_name,issue_date,status")
          .eq("certificate_number", number).eq("status", "Valid").maybeSingle();
    if (result.error) return reply({ error: "Verification service unavailable." }, 503);
    if (!result.data) return reply({ verified: false }, 404);
    return reply({ verified: true, certificate: result.data });
  } catch {
    return reply({ error: "Verification service unavailable." }, 503);
  }
}
