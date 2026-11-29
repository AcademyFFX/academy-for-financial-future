type DbRow = Record<string, unknown>;

type SupabaseLike = {
  auth: {
    getSession?: () => Promise<{ data: { session: { access_token: string } | null }; error: unknown }>;
    getUser: (jwt?: string) => Promise<{
      data: { user: { id: string; email?: string | null } | null };
      error?: { message?: string } | null;
    }>;
  };
  from: (table: string) => any;
};

export type AffAdminStatus = {
  authorized: boolean;
  mfaEligible?: boolean;
  mfaVerified?: boolean;
  role: string;
  userId: string;
  email: string;
  reason: string;
  error: string;
  matchedBy: "user_id" | "email" | "none";
  adminRow: DbRow | null;
  matchedEmail: string;
  matchedUserId: string;
  matchedRole: string;
  matchedIsActive: string;
  lookupDiagnostics: {
    userIdLookup: string;
    emailLookup: string;
  };
};

const adminColumns = "id, user_id, email, role, is_active, created_at, updated_at";
const allowedAdminRoles = new Set(["administrator", "admin"]);

function normalizeEmail(email?: string | null) {
  return (email ?? "").trim().toLowerCase();
}

function normalizeRole(role: unknown) {
  return typeof role === "string" ? role.trim().toLowerCase() : "";
}

function safeAdminRow(row: DbRow | null) {
  if (!row) return null;
  return {
    id: row.id ?? null,
    user_id: row.user_id ?? null,
    email: row.email ?? null,
    role: row.role ?? null,
    is_active: row.is_active ?? null,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null
  };
}

function diagnosticsForRow(row: DbRow | null) {
  return {
    matchedEmail: row?.email === null || row?.email === undefined ? "" : String(row.email),
    matchedUserId: row?.user_id === null || row?.user_id === undefined ? "" : String(row.user_id),
    matchedRole: row?.role === null || row?.role === undefined ? "" : String(row.role),
    matchedIsActive: row?.is_active === null || row?.is_active === undefined ? "" : String(row.is_active)
  };
}

function statusFromRow(params: {
  row: DbRow | null;
  matchedBy: "user_id" | "email" | "none";
  userId: string;
  email: string;
  fallbackReason: string;
}): AffAdminStatus {
  const role = normalizeRole(params.row?.role);
  const isActive = params.row?.is_active === true;
  const emailMatches = !params.email || normalizeEmail(String(params.row?.email ?? "")) === params.email;
  const authorized = Boolean(params.row && params.matchedBy === "user_id" && params.row.user_id === params.userId && isActive && allowedAdminRoles.has(role) && emailMatches);
  const rowDiagnostics = diagnosticsForRow(params.row);

  let reason = params.fallbackReason;
  if (params.row && !isActive) reason = "Matched admin row is not active.";
  else if (params.row && !allowedAdminRoles.has(role)) reason = `Matched admin row role is '${role || "blank"}', not administrator/admin.`;
  else if (params.row && !emailMatches) reason = "Matched admin row email does not match authenticated email.";
  else if (authorized) reason = `Authorized by aff_admin_users.${params.matchedBy}.`;

  return {
    authorized,
    role: role || "not authorized",
    userId: params.userId,
    email: params.email,
    reason,
    error: "",
    matchedBy: params.row ? params.matchedBy : "none",
    adminRow: safeAdminRow(params.row),
    ...rowDiagnostics,
    lookupDiagnostics: {
      userIdLookup: params.matchedBy === "user_id" ? "Row returned from aff_admin_users by authenticated user_id." : "No row returned by authenticated user_id ; email fallback disabled.",
      emailLookup: params.matchedBy === "email" ? "Row returned from aff_admin_users by normalized authenticated email." : params.matchedBy === "user_id" ? "Email fallback disabled." : "No email lookup result."
    }
  };
}

async function getAffAdminIdentityFromSupabase(supabase: SupabaseLike): Promise<AffAdminStatus> {
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  const userId = user?.id ?? "";
  const email = normalizeEmail(user?.email);

  if (userError) {
    return {
      authorized: false,
      role: "not authorized",
      userId,
      email,
      reason: "Unable to read authenticated Supabase user.",
      error: userError.message ?? "Supabase auth.getUser failed.",
      matchedBy: "none",
      adminRow: null,
      ...diagnosticsForRow(null),
      lookupDiagnostics: {
        userIdLookup: "Not attempted because auth.getUser failed.",
        emailLookup: "Not attempted because auth.getUser failed."
      }
    };
  }

  if (!userId) {
    return {
      authorized: false,
      role: "anonymous",
      userId: "",
      email,
      reason: "No authenticated Supabase user session.",
      error: "",
      matchedBy: "none",
      adminRow: null,
      ...diagnosticsForRow(null),
      lookupDiagnostics: {
        userIdLookup: "Not attempted because no authenticated user id was available.",
        emailLookup: "Not attempted because no authenticated user id was available."
      }
    };
  }

  const byUserId = await supabase
    .from("aff_admin_users")
    .select(adminColumns)
    .eq("user_id", userId)
    .maybeSingle();

  if (byUserId.error) {
    return {
      authorized: false,
      role: "not authorized",
      userId,
      email,
      reason: "Admin lookup by user_id failed.",
      error: `${byUserId.error.code ? `${byUserId.error.code}: ` : ""}${byUserId.error.message ?? "Unknown Supabase error."}`,
      matchedBy: "none",
      adminRow: null,
      ...diagnosticsForRow(null),
      lookupDiagnostics: {
        userIdLookup: `Lookup failed for user_id ${userId}.`,
        emailLookup: "Not attempted because user_id lookup failed."
      }
    };
  }

  if (byUserId.data) {
    return statusFromRow({
      row: byUserId.data,
      matchedBy: "user_id",
      userId,
      email,
      fallbackReason: "Matched admin row by authenticated user_id."
    });
  }


  return {
    authorized: false,
    role: "not authorized",
    userId,
    email,
    reason: "No matching row found in public.aff_admin_users by authenticated user_id.",
    error: "",
    matchedBy: "none",
    adminRow: null,
    ...diagnosticsForRow(null),
    lookupDiagnostics: {
      userIdLookup: `No row returned from aff_admin_users for user_id ${userId}.`,
      emailLookup: "Email fallback disabled."
    }
  };
}

/** Privileged authorization requires the same validated access token and AAL2. */
export async function getAffAdminStatusFromSupabase(supabase: SupabaseLike): Promise<AffAdminStatus> {
  let identity: AffAdminStatus;
  try {
    identity = await getAffAdminIdentityFromSupabase(supabase);
  } catch {
    return {authorized:false, mfaEligible:false, mfaVerified:false, role:"not authorized", userId:"", email:"",
      reason:"Authorization unavailable.", error:"", matchedBy:"none", adminRow:null,
      ...diagnosticsForRow(null), lookupDiagnostics:{userIdLookup:"",emailLookup:""}};
  }
  if (!identity.authorized) return {...identity, role:"not authorized", adminRow:null,
    ...diagnosticsForRow(null), matchedBy:"none", reason:"Administrator access denied.", error:"",
    lookupDiagnostics:{userIdLookup:"",emailLookup:""}, mfaEligible:false, mfaVerified:false};
  let verified = false;
  try {
    const session = await supabase.auth.getSession?.();
    const token = session?.data.session?.access_token;
    if (!session?.error && token) {
      const validated = await supabase.auth.getUser(token);
      if (!validated.error && validated.data.user?.id === identity.userId) {
        const payload = token.split(".")[1];
        const claims = JSON.parse(atob(payload.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(payload.length/4)*4,"=")));
        verified = claims.sub === identity.userId && claims.aal === "aal2" &&
          typeof claims.exp === "number" && claims.exp > Date.now()/1000;
      }
    }
  } catch { verified = false; }
  return {...identity, authorized:verified, mfaEligible:true, mfaVerified:verified,
    role:verified ? identity.role : "not authorized",
    adminRow:verified ? identity.adminRow : null,
    ...(verified ? {} : {...diagnosticsForRow(null), matchedBy:"none" as const, lookupDiagnostics:{userIdLookup:"",emailLookup:""}}),
    reason:verified ? "Administrator MFA verified." : "Administrator MFA required."};
}
