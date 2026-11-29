import { NextResponse } from "next/server";
import { getAffAdminStatus } from "@/lib/admin-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getAffAdminStatus();
  const reason = status.authorized ? "Admin dashboard ready." : "Administrator authorization required.";

  const payload: Record<string, unknown> = {
    isAdmin: status.authorized,
    authorized: status.authorized,
    email: status.email,
    userId: status.userId,
    role: status.role,
    reason,
    error: status.authorized ? "" : "Administrator authorization required."
  };


  return NextResponse.json(payload, { status: status.userId ? 200 : 401 });
}
