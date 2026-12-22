-- AFF-INT-005B candidate only; never applied automatically.
-- Requires the existing AFF admin helper and separate production authorization.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $$ begin
  if to_regprocedure('public.is_aff_admin()') is null then raise exception 'AFF admin helper missing'; end if;
end $$;

create table public.aff_int_evidence_submissions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  track text not null check (track in ('market-structure','liquidity-sweep','risk-mathematics')),
  stage text not null check (stage in ('voice','chart','floor')),
  title text not null check (char_length(btrim(title,E' \t\n\r')) between 3 and 120),
  observation text not null check (char_length(btrim(observation,E' \t\n\r')) between 12 and 2000),
  reasoning text not null check (char_length(btrim(reasoning,E' \t\n\r')) between 12 and 2000),
  reconsideration text not null check (char_length(btrim(reconsideration,E' \t\n\r')) between 12 and 2000),
  created_at timestamptz not null default now(),
  check (char_length(title)<=120 and char_length(observation)<=2000 and char_length(reasoning)<=2000 and char_length(reconsideration)<=2000)
);
create index aff_int_evidence_owner_recent on public.aff_int_evidence_submissions(student_id,created_at desc,id desc);
create index aff_int_evidence_recent on public.aff_int_evidence_submissions(created_at desc,id desc);

-- Immutable one-review-per-submission. Revise by submitting new evidence; never
-- overwrite feedback. This does not write grades, certificates or completion.
create table public.aff_int_evidence_reviews (
  evidence_id uuid primary key references public.aff_int_evidence_submissions(id) on delete cascade,
  reviewer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  outcome text not null check (outcome in ('developing','revise','demonstrated')),
  feedback text not null check (char_length(btrim(feedback,E' \t\n\r')) between 12 and 2000 and char_length(feedback)<=2000),
  reviewed_at timestamptz not null default now()
);
create index aff_int_evidence_reviewer on public.aff_int_evidence_reviews(reviewer_id);
alter table public.aff_int_evidence_submissions enable row level security;
alter table public.aff_int_evidence_reviews enable row level security;
-- Production default privileges can include all table operations, including MAINTAIN.
revoke all on public.aff_int_evidence_submissions,public.aff_int_evidence_reviews from public,anon,authenticated,service_role;
grant select on public.aff_int_evidence_submissions,public.aff_int_evidence_reviews to authenticated;
grant insert(track,stage,title,observation,reasoning,reconsideration) on public.aff_int_evidence_submissions to authenticated;
grant insert(evidence_id,outcome,feedback) on public.aff_int_evidence_reviews to authenticated;
create policy int_evidence_read on public.aff_int_evidence_submissions for select to authenticated
using ((select auth.uid()) is not null and (student_id=(select auth.uid()) or (select public.is_aff_admin())));
create policy int_evidence_add on public.aff_int_evidence_submissions for insert to authenticated
with check ((select auth.uid()) is not null and student_id=(select auth.uid()));
create policy int_evidence_review_read on public.aff_int_evidence_reviews for select to authenticated
using ((select auth.uid()) is not null and exists (
  select 1 from public.aff_int_evidence_submissions s where s.id=evidence_id
  and (s.student_id=(select auth.uid()) or (select public.is_aff_admin()))
));
create policy int_evidence_review_add on public.aff_int_evidence_reviews for insert to authenticated
with check ((select auth.uid()) is not null and reviewer_id=(select auth.uid())
  and (select public.is_aff_admin()) and exists (
  select 1 from public.aff_int_evidence_submissions s where s.id=evidence_id and s.student_id<>(select auth.uid())
));
commit;
