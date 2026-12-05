import type { MembershipRowLike } from "./membership-state";

type PaidAcademicRow = MembershipRowLike & { current_period_end?: string | null };

// Requires a trusted billing record; never infer payment from plan selection.
export function hasVerifiedPaidAcademicAccess(row: PaidAcademicRow | null | undefined, now = Date.now()): boolean {
  if (!row || !Number.isFinite(now)) return false;
  const plan = row.active_membership_plan ?? row.membership_plan;
  if (!["Monthly Membership", "Annual Membership", "Premium Mentorship"].includes(plan ?? "")) return false;
  if (row.payment_status !== "Paid" || row.membership_status !== "Active Membership" || row.account_status !== "Active") return false;
  const expiry = Date.parse(row.current_period_end ?? "");
  return Number.isFinite(expiry) && expiry > now;
}
