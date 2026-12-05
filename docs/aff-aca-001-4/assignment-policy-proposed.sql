-- REVIEW ONLY. Do not apply until paid access predicate is implemented and verified.
-- Requires academic-entitlements-proposed.sql.
-- The placeholder paid predicate intentionally prevents accidental deployment.
begin;
alter policy "Students can create own assignment submissions"
on public.assignments
with check (
  student_id = (select auth.uid())
  and status = 'Submitted'
  and grade is null and instructor_feedback is null
  and reviewed_by is null and reviewed_at is null
  and grading_history = '[]'::jsonb
  and instructions is null and due_date is null
  and exists (
    select 1 from public.students s
    join public.enrollments e on e.student_id = s.id
    join public.courses c on c.id = e.course_id
    join public.lessons l on l.course_id = c.id
    where s.auth_user_id = (select auth.uid())
      and e.course_id = assignments.course_id
      and l.id::text = assignments.lesson_id
      and lower(e.enrollment_status) in ('active','approved','enrolled','in progress')
      and lower(c.publication_status) = 'published'
      and lower(l.publication_status) = 'published'
  )
  and (
    exists (
      select 1 from public.academic_entitlements a
      where a.student_id = (select auth.uid())
        and a.course_id = assignments.course_id
        and a.revoked_at is null
        and (a.expires_at is null or a.expires_at > now())
    )
    or public.aff_verified_paid_assignment_access_pending_implementation()
  )
);
-- Admin policy remains unchanged. Verify account suspension, membership integrity,
-- storage ownership, other permissive policies and all grants before deployment.
rollback;
