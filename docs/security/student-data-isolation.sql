-- REVIEW ONLY. Requires hardened is_aff_admin and isolated staging.
begin;
alter policy "AFF admin can manage dashboard homework" on public.homework_submissions using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "AFF admin can approve enrollment applications" on public.student_applications using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "AFF admin can manage dashboard applications" on public.student_applications using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "Students can read own dashboard application" on public.student_applications using (auth.uid() = auth_user_id or (select public.is_aff_admin()));
alter policy "Students can read own enrollment application" on public.student_applications using (auth.uid() = auth_user_id or (select public.is_aff_admin()));
alter policy "Students can read own student account" on public.students using (auth.uid() = auth_user_id or (select public.is_aff_admin()));
-- Containment: requires trusted registration endpoint before deployment.
drop policy "Public can create student registrations" on public.students;
drop policy "Authenticated users can create student registrations" on public.students;
-- Remaining release gates: separate profile photo writes from account status writes;
-- server-controlled grades, approvals, application status and completion evidence.
-- Audit legacy unlinked accounts before removing email fallback; no automatic relinking.
-- Verify service-role endpoints, enrollment eligibility and all alternate policies.
-- Test two isolated student identities, anonymous denial, AAL1 admin denial,
-- AAL2 admin access, registration, profile update, assignments and progress.
-- Capture original policies and grants before approved deployment.
rollback;
