-- REVIEW ONLY. Isolated staging, never production without approval.
begin;
revoke update on table public.students from public, anon, authenticated;
revoke update (id,full_name,email,enrollment_date,certification_level,status,phone,country,created_at,auth_user_id,student_id,membership_plan,profile_photo_url) on public.students from public, anon, authenticated;
-- Keep existing photo workflow; other personal fields require validated server endpoint.
grant update (profile_photo_url) on public.students to authenticated;
-- Verify existing owner-only UPDATE policy and SELECT policy; no email ownership fallback.
-- Validate photo URL ownership and allowed storage path before release.
-- Admin writes must move to independently authorized server endpoints before deployment.
-- Check effective grants inherited through other roles and all triggers/RPCs.
select column_name, has_column_privilege('authenticated','public.students',column_name,'UPDATE') as can_update
from information_schema.columns where table_schema='public' and table_name='students';
rollback;
