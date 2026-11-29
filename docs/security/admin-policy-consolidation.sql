-- REVIEW ONLY: isolated staging, after database-mfa-repair.sql helper is installed.
-- Never execute in production without separate approval.
begin;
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
rollback;
