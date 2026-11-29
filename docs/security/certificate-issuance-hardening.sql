-- REVIEW ONLY. Emergency containment candidate, not an approved migration.
begin;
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
rollback;
