-- REVIEW ONLY: not an applied migration. Validate in isolated staging first.
begin;
create table public.academic_entitlements (
  student_id uuid not null references auth.users(id) on delete cascade,
  course_id bigint not null references public.courses(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null default auth.uid(),
  expires_at timestamptz,
  revoked_at timestamptz,
  primary key (student_id, course_id),
  check (expires_at is null or expires_at > granted_at),
  check (revoked_at is null or revoked_at >= granted_at)
);
alter table public.academic_entitlements enable row level security;
revoke all on public.academic_entitlements from public, anon, authenticated;
grant select, insert, update on public.academic_entitlements to authenticated;
create policy "Students read own academic grants"
  on public.academic_entitlements for select to authenticated
  using (student_id = (select auth.uid()));
create policy "AFF admins read academic grants"
  on public.academic_entitlements for select to authenticated
  using (public.is_aff_admin());
create policy "AFF admins issue academic grants"
  on public.academic_entitlements for insert to authenticated
  with check (public.is_aff_admin() and granted_by = (select auth.uid()));
create policy "AFF admins manage academic grants"
  on public.academic_entitlements for update to authenticated
  using (public.is_aff_admin()) with check (public.is_aff_admin());
-- No automatic grants, membership edits, or changes to existing course policies.
-- Before integration: verify admin predicate, role grants, assignment insert policy,
-- active enrollment and publication checks, and negative cross-student tests.
commit;
