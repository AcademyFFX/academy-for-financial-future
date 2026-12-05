-- REVIEW ONLY. Coordinate with student and instructor signed URL readers.
begin;
update storage.buckets set public = false where id = 'assignment-submissions';
-- Retain existing student folder ownership policies.
alter policy "Admins can read assignment files" on storage.objects
using (bucket_id = 'assignment-submissions' and public.is_aff_admin());
-- Verify all other storage policies, legacy file_path coverage, and signed URL
-- generation for both student and instructor before committing this change.
rollback;
