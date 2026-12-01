-- Candidate only. Never run against production without separate approval.
-- Disable trusted API and pause profile writes before rollback.
-- This intentionally retains hardened privileges and does NOT restore the
-- vulnerable legacy UPDATE policy. Full baseline restoration requires a
-- separately reviewed pre-migration ACL/policy snapshot and approval.
BEGIN;
DO $guard$
BEGIN
 IF current_setting('aff.rollback_approval',true) IS DISTINCT FROM 'APPROVED_ISOLATED_TEST_ONLY' THEN
  RAISE EXCEPTION 'Rollback not authorized';
 END IF;
 IF to_regprocedure('public.aff_update_student_profile(uuid,jsonb,text)') IS NULL
 OR to_regprocedure('public.aff_student_photo_metadata(text,text,uuid)') IS NULL THEN
  RAISE EXCEPTION 'Expected candidate functions absent';
 END IF;
END;
$guard$;
LOCK TABLE public.students IN SHARE ROW EXCLUSIVE MODE;
DROP FUNCTION public.aff_update_student_profile(uuid,jsonb,text) RESTRICT;
DROP FUNCTION public.aff_student_photo_metadata(text,text,uuid) RESTRICT;
-- Retain unique identity index: dropping it could allow duplicate links.
-- Retain revoked privileges and removed student UPDATE policy.
-- No student, course, certificate or storage data is deleted or rewritten.
COMMIT;
-- Expected consequence: student profile writes remain unavailable until a
-- compatible secure replacement is deployed. Admin compatibility must be tested.
-- Guard setting is an operator acknowledgement, NOT proof of environment identity.
-- Verify target independently; never set approval on production.
