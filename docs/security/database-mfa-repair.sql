-- REVIEW ONLY. Not a migration. Never execute in production without separate approval.
-- Candidate for isolated disposable staging after schema and grants review.
begin;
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
rollback;
-- Required before release: audit all permissive policies, RPCs, grants, storage,
-- views, service-role routes, self-role mutations and session revocation.
-- Own-row SELECT may expose existing columns: review grants and use narrow eligibility RPC if needed.
-- Test AAL1 own eligibility, AAL1 cross-account denial, AAL2 admin access,
-- inactive/wrong role/duplicate identity denial, student access and recovery.
-- Rollback after an approved deployment requires restoring captured original
-- function definition and dropping the new policy; this weakens MFA and requires approval.
