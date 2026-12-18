-- REVIEW ONLY. Apply only with coordinated client changes and tested grading RPC.
begin;
-- Explicit column grants; table-level SELECT would override column restrictions.
revoke select on public.certification_exam_questions, public.lessons from public, anon, authenticated;
revoke select (correct_answer) on public.certification_exam_questions from public, anon, authenticated;
revoke select (instructor_notes) on public.lessons from public, anon, authenticated;
grant select (id,exam_id,question_type,prompt,options,points,sort_order,requires_manual_review,created_at)
on public.certification_exam_questions to authenticated;
grant select (id,course_id,lesson_title,title,slug,description,lesson_order,created_at,video_url,pdf_notes_url,updated_at,video_provider,video_title,video_duration_seconds,video_thumbnail_url,transcript_text,learning_objectives,chapter_markers,video_type,module_id,lesson_summary,full_content,transcript,estimated_duration,publication_status,free_preview,required_completion,canonical_quiz_group_id)
on public.lessons to authenticated;
-- Admin-only retrieval, no trust in client-provided role.
create or replace function public.aff_admin_exam_questions(p_exam_id bigint)
returns setof public.certification_exam_questions
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not coalesce(public.is_aff_admin(),false) then raise exception 'Administrator required' using errcode='42501'; end if;
 return query select q.* from public.certification_exam_questions q where q.exam_id=p_exam_id order by q.sort_order,q.id;
end; $$;
create or replace function public.aff_admin_lesson_notes(p_lesson_id bigint)
returns text language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not coalesce(public.is_aff_admin(),false) then raise exception 'Administrator required' using errcode='42501'; end if;
 return (select l.instructor_notes from public.lessons l where l.id=p_lesson_id);
end; $$;
revoke all on function public.aff_admin_exam_questions(bigint), public.aff_admin_lesson_notes(bigint) from public,anon,authenticated;
grant execute on function public.aff_admin_exam_questions(bigint), public.aff_admin_lesson_notes(bigint) to authenticated;
-- Split existing permissive ALL policies into read-own and admin-only writes.
drop policy if exists "AFF students manage own certification attempts" on public.certification_exam_attempts;
create policy "AFF read own certification attempts" on public.certification_exam_attempts for select to authenticated using (student_id=auth.uid() or public.is_aff_admin());
create policy "AFF admins manage certification attempts" on public.certification_exam_attempts for all to authenticated using (public.is_aff_admin()) with check (public.is_aff_admin());
drop policy if exists "AFF students manage own certification responses" on public.certification_exam_responses;
create policy "AFF read own certification responses" on public.certification_exam_responses for select to authenticated using (exists(select 1 from public.certification_exam_attempts a where a.id=attempt_id and (a.student_id=auth.uid() or public.is_aff_admin())));
create policy "AFF admins manage certification responses" on public.certification_exam_responses for all to authenticated using (public.is_aff_admin()) with check (public.is_aff_admin());
-- Disable existing authenticated issuance entry point pending reviewed replacement.
revoke execute on function public.issue_aff_certificate(bigint) from public,anon,authenticated;
-- Verify inherited grants, other policies, views, RPCs, lesson ID type,
-- instructor editing RETURNING projections, asset visibility, enrollment checks,
-- and all legacy certificate paths before promotion. Do not grant submit RPC yet.
commit;
