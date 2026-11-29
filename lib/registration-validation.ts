// Pure validation boundary for future trusted registration endpoint.
// No database writes or authorization decisions based on user metadata.
export const registrationPlans = ["Free Trial","Monthly Membership","Annual Membership","Premium Mentorship","Certification Fee"] as const;
export function validateRegistration(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const row = input as Record<string, unknown>;
  const keys = ["first_name","last_name","phone","country","membership_plan"];
  if (Object.keys(row).some(k => !keys.includes(k))) return null;
  const clean = (k: string, max: number) => {
    const v = row[k];
    return typeof v === "string" && v.trim().length > 0 && v.trim().length <= max && !/[\x00-\x1f\x7f]/.test(v) ? v.trim() : null;
  };
  const first_name = clean("first_name",100), last_name = clean("last_name",100), phone = clean("phone",40), country = clean("country",100);
  const membership_plan = registrationPlans.find(p => p === row.membership_plan);
  if (!first_name || !last_name || !phone || !country || !membership_plan) return null;
  return {first_name,last_name,phone,country,membership_plan};
}
