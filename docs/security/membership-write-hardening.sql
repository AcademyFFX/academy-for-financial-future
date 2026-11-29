-- REVIEW ONLY; do not deploy. Requires coordinated server checkout changes and AAL2 helper.
begin;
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
rollback;
