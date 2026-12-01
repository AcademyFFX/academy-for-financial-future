// AFF-SEC-412-C6-B: strict request validation; authorization is separate.
export type StudentProfilePatch = { phone?: string; country?: string; photo_path?: string };
export type ValidationResult = { ok: true; value: StudentProfilePatch } | { ok: false; status: 400 | 403 | 422; error: string };
const allowed = new Set(["phone", "country", "photo_path"]);
export function validateStudentProfilePatch(input: unknown, userId: string, countryCodes: ReadonlySet<string>): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, status: 400, error: "Invalid request." };
  const entries = Object.entries(input);
  if (!entries.length) return { ok: false, status: 400, error: "Empty update." };
  if (entries.some(([key]) => !allowed.has(key))) return { ok: false, status: 403, error: "Field not permitted." };
  const value: StudentProfilePatch = {};
  for (const [key, raw] of entries) {
    if (typeof raw !== "string") return { ok: false, status: 422, error: "Invalid field value." };
    const normalized = raw.trim();
    if (key === "phone") {
      if (!/^\+[1-9][0-9]{6,14}$/.test(normalized)) return { ok: false, status: 422, error: "Invalid phone number." };
      value.phone = normalized;
    } else if (key === "country") {
      const code = normalized.toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || !countryCodes.has(code)) return { ok: false, status: 422, error: "Invalid country." };
      value.country = code;
    } else {
      const parts = raw.split("/");
      if (parts.length !== 2 || parts[0] !== userId || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}\.(?:png|jpe?g|webp)$/i.test(parts[1])) return { ok: false, status: 422, error: "Invalid photograph path." };
      value.photo_path = raw;
    }
  }
  return { ok: true, value };
}
