-- INTEGRATED REVIEW CANDIDATE ONLY. NOT A MIGRATION. DO NOT RUN ON PRODUCTION.
-- Isolated staging only after application prerequisites and schema review.
-- Source blob manifest:
-- database-mfa-repair.sql 35ad505407ed848a4357ccddb6e6032fa6b06a13
-- admin-policy-consolidation.sql 650971159c2559f961fd8ad30f21065394d3f968
-- membership-write-hardening.sql fe6000f29a81af8781f3e712ba53409b22e65794
-- certificate-issuance-hardening.sql 67fd645ad91b27d84fcfe85c92d7f67298075e22
-- storage-media-hardening.sql c3567ffa5956943ac356b5ba3dbc74e3fce7e11c
-- student-data-isolation.sql 7f4512295321ea26aeb8a75cf3fad41645f5d423
-- All SQL changes in one transaction; default rollback.
begin;
-- REVIEW ONLY. Not a migration. Never execute in production without separate approval.
-- Candidate for isolated disposable staging after schema and grants review.
-- Preserve own-row eligibility at AAL1; no cross-account reads.
create policy "AFF administrators can read own eligibility"
on public.aff_admin_users for select to authenticated
using (user_id = (select auth.uid()));
-- Retain existing definer architecture for compatibility; review ownership and grants.
create or replace function public.is_aff_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
 select coalesce((select auth.jwt())->>'aal' = 'aal2', false)
 and (select auth.uid()) is not null
 and (select count(*) from public.aff_admin_users a
      where a.user_id = (select auth.uid())) = 1
 and exists (select 1 from public.aff_admin_users a
      where a.user_id = (select auth.uid()) and a.is_active is true
      and lower(btrim(a.role::text)) in ('admin','administrator'));
$$;
-- Default to rollback even in staging; commit only in separately reviewed migration.
-- Required before release: audit all permissive policies, RPCs, grants, storage,
-- views, service-role routes, self-role mutations and session revocation.
-- Own-row SELECT may expose existing columns: review grants and use narrow eligibility RPC if needed.
-- Test AAL1 own eligibility, AAL1 cross-account denial, AAL2 admin access,
-- inactive/wrong role/duplicate identity denial, student access and recovery.
-- Rollback after an approved deployment requires restoring captured original
-- function definition and dropping the new policy; this weakens MFA and requires approval.


-- REVIEW ONLY: isolated staging, after database-mfa-repair.sql helper is installed.
-- Never execute in production without separate approval.
alter policy "AFF admin can manage course assets" on public.course_assets using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "Authenticated users can read published course assets" on public.course_assets using (asset_status = 'Published' or (select public.is_aff_admin()));
alter policy "AFF admins can manage courses" on public.courses using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "Authenticated users can read courses" on public.courses using (publication_status = 'Published' or (select public.is_aff_admin()));
alter policy "AFF admins can manage lessons" on public.lessons using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
alter policy "Authenticated users can read lessons" on public.lessons using (publication_status = 'Published' or (select public.is_aff_admin()));
-- Preserve existing policy roles and commands. Verify against captured catalog before execution.
-- Test published reads for students, unpublished denial at AAL1, AAL2 CRUD,
-- inactive/duplicate/wrong-role denial, and no anonymous privilege expansion.
-- Capture original definitions for rollback before any approved migration.
-- Administrator role mutation governance and email-based exceptions are separate release gates.


-- REVIEW ONLY; do not deploy. Requires coordinated server checkout changes and AAL2 helper.
-- Remove direct student writes, including legacy email exception.
drop policy "Students can create their membership" on public.student_memberships;
drop policy "Students can update their membership checkout state" on public.student_memberships;
-- Existing admin ALL policy remains; requires hardened is_aff_admin() in same release.
-- Student SELECT ownership policy remains unchanged.
-- Trusted server must derive student identity from validated session, not request body.
-- Server must allowlist requested plans and never accept payment/active status from client.
-- Verified payment events must be signature checked, matched to customer, plan and amount,
-- deduplicated and processed with ordering protection. Never activate from redirect alone.
-- Existing normalization trigger is not payment verification.
-- Before deployment inspect other policies, grants, RPCs and service-role call sites.
-- Test checkout, free trial, paid activation, cancellation, suspension, replay,
-- cross-account denial and existing membership preservation in isolated staging.
-- Capture original policies before deployment; restoring them reopens write exposure.


-- REVIEW ONLY. Emergency containment candidate, not an approved migration.
drop policy "Students can create own certificates" on public.certificates;
drop policy "Students can create own dashboard certificates" on public.certificates;
-- Disable direct issuance RPC for browser roles until trusted grading and approval are implemented.
revoke execute on function public.issue_aff_certificate(bigint) from public, anon, authenticated;
-- Preserve existing certificates and read policies.
-- Before restoring issuance: require hardened AAL2 administrator helper, explicit
-- approved review with trusted reviewer identity, non-null passing score,
-- trusted completion and assignment evidence, and immutable grading fields.
-- Student-owned attempts/responses currently have ALL policies; split submission
-- from grading and approval. Review lesson progress and enrollment provenance.
-- Replace anonymous broad registry reads with minimal verification endpoint
-- after compatibility/privacy review. Audit service-role and legacy admin writes.
-- Test student denial, AAL1 denial, null score denial, forged review denial,
-- approved issuance, duplicate issuance, revocation and existing verification.
-- Capture original ACLs and policies before any separately approved deployment.


-- REVIEW ONLY. Requires hardened AAL2 helper and isolated staging.
alter policy "AFF admin can delete course storage" on storage.objects
using (bucket_id = 'aff-course-assets' and (select public.is_aff_admin()));
alter policy "AFF admin can update course storage" on storage.objects
using (bucket_id = 'aff-course-assets' and (select public.is_aff_admin()))
with check (bucket_id = 'aff-course-assets' and (select public.is_aff_admin()));
alter policy "AFF admin can upload course storage" on storage.objects
with check (bucket_id = 'aff-course-assets' and (select public.is_aff_admin()));
alter policy "Admins can read assignment files" on storage.objects
using (bucket_id = 'assignment-submissions' and (select public.is_aff_admin()));
-- Remove blanket course read only after signed URL endpoint is implemented and tested.
alter policy "Authenticated users can read AFF course storage" on storage.objects
using (bucket_id = 'aff-course-assets' and (select public.is_aff_admin()));
-- Bucket visibility changes must use supported Storage API/dashboard, not direct SQL.
-- Make assignment-submissions private first after URL compatibility review.
-- Make aff-course-assets private with server-side entitlement checks and short-lived URLs.
-- Profile photo privacy requires separate consent and rendering review.
-- Keep chart-analyst-uploads private and preserve owner policies.
-- No object deletion, relocation or URL rewriting in this draft.
-- Test anonymous URL denial, cross-student denial, authorized playback/download,
-- expired signed URLs, MFA admin uploads and legacy links. Capture original policies.


-- REVIEW ONLY. Requires hardened is_aff_admin and isolated staging.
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
