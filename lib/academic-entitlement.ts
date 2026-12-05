// Pure authorization predicate. Inputs must come from trusted, RLS-protected reads.
export type AcademicEntitlement = {
  student_id: string;
  course_id: number;
  revoked_at: string | null;
  expires_at: string | null;
};

export function hasAcademicEntitlement(
  grant: AcademicEntitlement | null | undefined,
  studentId: string,
  courseId: number,
  now = Date.now()
): boolean {
  if (!grant || !studentId || !Number.isSafeInteger(courseId) || courseId <= 0 ||
      !Number.isFinite(now) || grant.student_id !== studentId ||
      grant.course_id !== courseId || grant.revoked_at !== null) return false;
  if (grant.expires_at === null) return true;
  const expiry = Date.parse(grant.expires_at);
  return Number.isFinite(expiry) && expiry > now;
}
