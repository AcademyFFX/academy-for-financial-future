import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { validateStudentProfilePatch } from "@/lib/student-profile-validation";
import { verifyStudentPhoto, STUDENT_PHOTO_BUCKET } from "@/lib/student-photo-validation";

export const dynamic = "force-dynamic";
const countries = new Set("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" "));
const reply = (status: number, body: object) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function PATCH(request: Request) {
  try {
    // Explicit opt-in only after isolated database and application tests.
    if (process.env.AFF_TRUSTED_PROFILE_ENABLED !== "true") return reply(503, { error: "Profile updates unavailable." });
    const origin = request.headers.get("origin");
    const configuredOrigin = process.env.AFF_TRUSTED_PROFILE_ORIGIN;
    if (!configuredOrigin || origin !== configuredOrigin) return reply(403, { error: "Request not permitted." });
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply(400, { error: "Invalid request." });
    const auth = createSupabaseServerClient();
    const { data: { user }, error } = await auth.auth.getUser();
    if (error || !user || user.is_anonymous) return reply(401, { error: "Authentication required." });
    const reader = request.body?.getReader();
    if (!reader) return reply(400, { error: "Invalid request." });
    let size = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let raw = "";
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 4096) { await reader.cancel(); return reply(413, { error: "Request too large." }); }
        raw += decoder.decode(chunk.value, { stream: true });
      }
      raw += decoder.decode();
    } catch { return reply(400, { error: "Invalid request." }); }
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return reply(400, { error: "Invalid request." }); }
    const validated = validateStudentProfilePatch(input, user.id, countries);
    if (validated.ok === false) return reply(validated.status, { error: validated.error });
    const admin = createSupabaseAdminClient();
    const { data: rows, error: lookupError } = await admin.from("students").select("id").eq("auth_user_id", user.id).limit(2);
    if (lookupError) return reply(500, { error: "Profile update unavailable." });
    if (!rows?.length) return reply(404, { error: "Linked profile not found." });
    if (rows.length !== 1) return reply(409, { error: "Profile requires review." });
    const patch: Record<string, string> = {};
    if (validated.value.phone !== undefined) patch.phone = validated.value.phone;
    if (validated.value.country !== undefined) patch.country = validated.value.country;
    const path = validated.value.photo_path;
    if (path !== undefined) {
      const verified = await verifyStudentPhoto(user.id, path, async (bucket, objectPath) => {
        // Pending migration: service-role-only metadata RPC, never exposed to students.
        const { data, error: rpcError } = await admin.rpc("aff_student_photo_metadata", { p_bucket: bucket, p_path: objectPath, p_user_id: user.id });
        if (rpcError) throw new Error("Storage verification unavailable.");
        return data ?? null;
      });
      if (!verified) return reply(422, { error: "Photograph verification failed." });
      patch.profile_photo_url = admin.storage.from(STUDENT_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    }
    // Pending migration: atomic service-role-only update with ownership and photo recheck.
    const { data, error: updateError } = await admin.rpc("aff_update_student_profile", { p_user_id: user.id, p_patch: patch, p_photo_path: path ?? null });
    if (updateError || !data) return reply(500, { error: "Profile update unavailable." });
    return reply(200, { profile: { phone: data.phone, country: data.country, profile_photo_url: data.profile_photo_url } });
  } catch { return reply(500, { error: "Profile update unavailable." }); }
}
