import { NextResponse } from "next/server";
import { getAffAdminStatusFromSupabase } from "@/lib/admin-status";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

type DbRow = Record<string, unknown>;
const directoryColumns = "id, student_id, full_name, email, enrollment_date, certification_level, status, auth_user_id, membership_plan, profile_photo_url";

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" } });
}

function value(row: DbRow, key: string, fallback = "") {
  const current = row[key];
  return current === null || current === undefined ? fallback : String(current);
}

function nullableValue(row: DbRow, keys: string[]) {
  for (const key of keys) {
    const current = row[key];
    if (current !== null && current !== undefined && String(current).trim().length > 0) return String(current);
  }
  return null;
}

export async function GET() {
  const serverSupabase = createSupabaseServerClient();
  const {
    data: { user }, error: userError
  } = await serverSupabase.auth.getUser();

  if (userError || !user) {
    return privateJson({ error: "Authentication required." }, 401);
  }

  const adminStatus = await getAffAdminStatusFromSupabase(serverSupabase);
  if (adminStatus.authorized !== true || adminStatus.mfaVerified !== true || adminStatus.userId !== user.id) {
    return privateJson({ error: "AFF administrator access required." }, 403);
  }

  const adminSupabase = createSupabaseAdminClient();
  const { data: students, error: studentsError } = await adminSupabase
    .from("students")
    .select(directoryColumns)
    .ilike("status", "Active")
    .order("full_name", { ascending: true });

  if (studentsError) {
    return privateJson({ error: "Request could not be completed." }, 500);
  }


  const authIds = ((students ?? []) as DbRow[])
    .map((student) => value(student, "auth_user_id"))
    .filter(Boolean);

  const { data: memberships, error: membershipsError } = authIds.length
    ? await adminSupabase
        .from("student_memberships")
        .select("student_id, active_membership_plan, membership_status, payment_status, account_status")
        .in("student_id", authIds)
    : { data: [], error: null };

  if (membershipsError) {
    return privateJson({ error: "Request could not be completed." }, 500);
  }

  const membershipByAuthId = new Map(((memberships ?? []) as DbRow[]).map((membership) => [value(membership, "student_id"), membership]));
  const directory = ((students ?? []) as DbRow[]).map((student) => {
    const authUserId = value(student, "auth_user_id");
    const membership = membershipByAuthId.get(authUserId) ?? {};
    const profilePhotoUrl = nullableValue(student, ["profile_photo_url"]);

    return {
      id: value(student, "id"),
      student_id: value(student, "student_id", "Pending"),
      full_name: value(student, "full_name", "AFF Student"),
      email: value(student, "email"),
      enrollment_date: value(student, "enrollment_date", "Not recorded"),
      certification_level: value(student, "certification_level", "Academy for Financial Future"),
      enrollment_status: value(student, "status", "Active"),
      active_membership_plan: value(membership, "active_membership_plan", value(student, "membership_plan", "Free Trial")),
      membership_status: value(membership, "membership_status", "Pending Payment"),
      payment_status: value(membership, "payment_status"),
      account_status: value(membership, "account_status"),
      profile_photo_url: profilePhotoUrl
    };
  });

  return privateJson({ students: directory });
}
