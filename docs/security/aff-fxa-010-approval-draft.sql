-- REVIEW ONLY. Requires trusted grading provenance, review workflow and integration tests.
-- Apply after access draft; existing issuance RPC must remain inaccessible to students.
begin;
create or replace function public.aff_admin_approve_certificate(p_attempt_id bigint)
returns setof public.digital_certificates
language plpgsql security definer set search_path=pg_catalog as $$
declare a public.certification_exam_attempts%rowtype;
begin
 if auth.uid() is null or not coalesce(public.is_aff_admin(),false) then
   raise exception 'Academic administrator required' using errcode='42501';
 end if;
 select * into strict a from public.certification_exam_attempts where id=p_attempt_id for update;
 if a.status <> 'Certification Approved' or a.reviewed_at is null or nullif(trim(a.reviewed_by),'') is null then
   raise exception 'Explicit academic approval required';
 end if;
 if exists(select 1 from public.certification_review_queue q where q.attempt_id=a.id and q.review_status <> 'Reviewed') then
   raise exception 'Outstanding academic review';
 end if;
 -- Existing issuance routine retains course completion and assignment checks.
 return query select * from public.issue_aff_certificate(p_attempt_id);
end; $$;
revoke all on function public.aff_admin_approve_certificate(bigint) from public,anon,authenticated;
revoke execute on function public.issue_aff_certificate(bigint) from public,anon,authenticated;
-- No EXECUTE grant until verified provenance of grades, legacy attempt review,
-- manual grading correctness and explicit approval UI are implemented.
commit;
