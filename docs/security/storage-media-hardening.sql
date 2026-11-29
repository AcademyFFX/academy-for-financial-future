-- REVIEW ONLY. Requires hardened AAL2 helper and isolated staging.
begin;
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
rollback;
