import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(status === 429 ? { "Retry-After": "60" } : {}) }
  });
}

export async function POST(request: Request) {
  // Keep the endpoint closed until deployment and abuse controls are reviewed.
  if (process.env.AFF_CERTIFICATE_VERIFICATION_ENABLED !== "true") {
    return reply({ error: "Verification service unavailable." }, 503);
  }
  try {
    // Only enable after confirming Vercel overwrites this header at the trusted edge.
    const ip = request.headers.get("x-vercel-forwarded-for")?.trim() ?? "";
    const secret = process.env.AFF_CERTIFICATE_RATE_LIMIT_SECRET ?? "";
    if (process.env.VERCEL !== "1" || !isIP(ip) || secret.length < 32) {
      return reply({ error: "Verification service unavailable." }, 503);
    }
    const clientKey = createHmac("sha256", secret).update(ip.toLowerCase()).digest("hex");
    const supabase = createSupabaseAdminClient();
    const limit = await supabase.rpc("aff_consume_certificate_verification", { p_client_key: clientKey });
    if (limit.error || typeof limit.data !== "boolean") {
      return reply({ error: "Verification service unavailable." }, 503);
    }
    if (!limit.data) return reply({ error: "Too many verification requests. Try again shortly." }, 429);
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
