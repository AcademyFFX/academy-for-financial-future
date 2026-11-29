import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { validateRegistration } from "@/lib/registration-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {status, headers: {"Cache-Control":"private, no-store", "Vary":"Cookie"}});
}
export async function POST(request: Request) {
  // Explicit release gate; do not enable until isolated database validation.
  if (process.env.AFF_TRUSTED_REGISTRATION_ENABLED !== "true") return reply(503,{error:"Registration service unavailable."});
  try {
    const origin = process.env.AFF_REGISTRATION_ORIGIN;
    if (!origin || request.headers.get("origin") !== origin) return reply(403,{error:"Request not permitted."});
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415,{error:"JSON required."});
    const reader = request.body?.getReader();
    if (!reader) return reply(400,{error:"Invalid registration."});
    const decoder = new TextDecoder("utf-8",{fatal:true});
    let raw = "", size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 8192) { await reader.cancel(); return reply(413,{error:"Request too large."}); }
        raw += decoder.decode(chunk.value,{stream:true});
      }
      raw += decoder.decode();
    } catch { return reply(400,{error:"Invalid registration."}); }
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return reply(400,{error:"Invalid registration."}); }
    const fields = validateRegistration(input);
    if (!fields) return reply(400,{error:"Invalid registration."});
    const sessionClient = createSupabaseServerClient();
    const {data, error} = await sessionClient.auth.getUser();
    const user = data.user;
    if (error || !user?.id) return reply(401,{error:"Sign in required."});
    if (!user.email || !user.email_confirmed_at || user.is_anonymous !== false) return reply(403,{error:"Verified email required."});
    const admin = createSupabaseAdminClient();
    const result = await admin.rpc("aff_provision_student",{
      p_user:user.id,p_first:fields.first_name,p_last:fields.last_name,
      p_phone:fields.phone,p_country:fields.country,p_plan:fields.membership_plan
    });
    if (result.error || typeof result.data !== "string" || !result.data.startsWith("AFF-")) return reply(409,{error:"Registration could not be completed. Contact support if the issue persists."});
    return reply(201,{studentId:result.data});
  } catch {
    return reply(503,{error:"Registration service unavailable."});
  }
}
