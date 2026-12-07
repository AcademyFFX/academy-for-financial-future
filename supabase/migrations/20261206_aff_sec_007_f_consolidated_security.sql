begin;

-- AFF-SEC-007-F consolidates existing enrollment, examination, storage, and
-- certification controls. It does not seed or remove academic records.

create or replace function public.aff_has_active_course_enrollment(p_course_id bigint, p_user_id uuid default auth.uid())
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if p_user_id is null then
    return false;
  end if;
  if p_user_id <> auth.uid() and not public.is_aff_admin() then
    raise exception using errcode = '42501', message = 'Course access may only be checked for the authenticated user.';
  end if;
  return exists (
    select 1
    from public.students student
    join public.enrollments enrollment on enrollment.student_id = student.id
    where student.auth_user_id = p_user_id
      and enrollment.course_id = p_course_id
      and lower(trim(coalesce(enrollment.enrollment_status, ''))) in ('active', 'approved', 'enrolled', 'in progress')
  );
end;
$$;

revoke all on function public.aff_has_active_course_enrollment(bigint, uuid) from public, anon;
grant execute on function public.aff_has_active_course_enrollment(bigint, uuid) to authenticated;

-- Published lessons/resources require enrollment. Course thumbnails remain
-- visible for the authenticated course catalog. Instructor resources remain
-- administrator-only.
drop policy if exists "Authenticated users can read lessons" on public.lessons;
create policy "Enrolled students can read published lessons"
on public.lessons for select to authenticated
using (
  public.is_aff_admin()
  or (
    lower(trim(coalesce(publication_status, ''))) in ('published', 'active', 'available')
    and (coalesce(free_preview, false) or public.aff_has_active_course_enrollment(course_id, auth.uid()))
  )
);

-- Instructor notes share the legacy lessons row, so row-level policies alone
-- cannot protect that column. Authenticated clients receive only student-safe
-- columns; administrators retrieve full rows through the checked RPC below.
revoke select on public.lessons from authenticated;
grant select (
  id, course_id, lesson_title, title, slug, description, lesson_order, created_at,
  module_id, video_url, pdf_notes_url, lesson_summary, full_content, video_type,
  transcript, estimated_duration, publication_status, free_preview,
  required_completion, updated_at, video_provider, video_title,
  video_duration_seconds, video_thumbnail_url, transcript_text,
  learning_objectives, chapter_markers, canonical_quiz_group_id
) on public.lessons to authenticated;

create or replace function public.get_aff_admin_lessons()
returns setof public.lessons
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_aff_admin() then
    raise exception using errcode = '42501', message = 'Active AFF administrator authorization is required.';
  end if;
  return query select * from public.lessons order by course_id, lesson_order, id;
end;
$$;

revoke all on function public.get_aff_admin_lessons() from public, anon;
grant execute on function public.get_aff_admin_lessons() to authenticated;

drop policy if exists "Authenticated users can read published course assets" on public.course_assets;
create policy "Enrolled students can read published course assets"
on public.course_assets for select to authenticated
using (
  public.is_aff_admin()
  or (
    lower(trim(coalesce(asset_status, ''))) = 'published'
    and lower(trim(coalesce(visibility, 'Authenticated Students'))) not in ('instructor', 'instructors', 'instructor only', 'administrator', 'administrators', 'admin only')
    and (
      lower(trim(coalesce(asset_type, ''))) = 'course thumbnail'
      or public.aff_has_active_course_enrollment(course_id, auth.uid())
    )
  )
);

update public.course_assets
set visibility = 'Instructor Only', updated_at = now()
where (lower(trim(coalesce(asset_type, ''))) like '%instructor%'
       or lower(trim(coalesce(asset_title, ''))) like '%instructor%')
  and lower(trim(coalesce(visibility, ''))) not in ('instructor', 'instructors', 'instructor only', 'administrator', 'administrators', 'admin only');

-- Assignment definitions remain separate from student submissions. Students
-- can insert/read only their own submission for an actively enrolled course.
alter table public.assignments enable row level security;
revoke delete on public.assignments from authenticated;
grant select, insert, update on public.assignments to authenticated;

drop policy if exists "Students can read own assignments" on public.assignments;
drop policy if exists "Students can create own assignment submissions" on public.assignments;
drop policy if exists "Admins can read assignment submissions" on public.assignments;
drop policy if exists "Admins can review assignment submissions" on public.assignments;
drop policy if exists "AFF admins can manage assignments" on public.assignments;

create policy "Students can read own assignment submissions"
on public.assignments for select to authenticated
using (student_id = auth.uid() or public.is_aff_admin());

create policy "Students can create enrolled assignment submissions"
on public.assignments for insert to authenticated
with check (
  student_id = auth.uid()
  and course_id is not null
  and public.aff_has_active_course_enrollment(course_id, auth.uid())
  and lower(trim(coalesce(status, 'Submitted'))) in ('submitted', 'draft')
  and grade is null
  and instructor_feedback is null
  and reviewed_by is null
  and reviewed_at is null
);

create policy "AFF admins can manage assignment submissions"
on public.assignments for all to authenticated
using (public.is_aff_admin())
with check (public.is_aff_admin());

-- Student assignment uploads are private. Access is issued with short-lived
-- signed URLs after Storage RLS confirms ownership or administrator status.
update storage.buckets
set public = false
where id = 'assignment-submissions';

drop policy if exists "Students can upload own assignment files" on storage.objects;
drop policy if exists "Students can read own assignment files" on storage.objects;
drop policy if exists "Admins can read assignment files" on storage.objects;
drop policy if exists "AFF students upload private assignment files" on storage.objects;
drop policy if exists "AFF students read private assignment files" on storage.objects;

create policy "AFF students upload private assignment files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'assignment-submissions'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "AFF students read private assignment files"
on storage.objects for select to authenticated
using (
  bucket_id = 'assignment-submissions'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_aff_admin())
);

-- Students receive prompts/options only. Correct answers never leave the
-- trusted grading boundary.
drop policy if exists "Authenticated students can read certification questions" on public.certification_exam_questions;
drop policy if exists "AFF students read available exam questions" on public.certification_exam_questions;
drop policy if exists "AFF admin can manage certification questions" on public.certification_exam_questions;
create policy "AFF admins manage certification questions"
on public.certification_exam_questions for all to authenticated
using (public.is_aff_admin()) with check (public.is_aff_admin());

create or replace function public.get_aff_certification_exam_questions(p_exam_id bigint)
returns table (
  id bigint,
  exam_id bigint,
  question_type text,
  prompt text,
  options jsonb,
  points integer,
  sort_order integer,
  requires_manual_review boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_course_id bigint;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select catalog.course_id into v_course_id
  from public.certification_exams exam
  join public.certification_catalog catalog on catalog.id = exam.certification_id
  where exam.id = p_exam_id
    and (public.is_aff_admin() or lower(trim(exam.status)) in ('available', 'scheduled'));

  if v_course_id is null or (not public.is_aff_admin() and not public.aff_has_active_course_enrollment(v_course_id, auth.uid())) then
    raise exception using errcode = '42501', message = 'Active course enrollment is required for this examination.';
  end if;

  return query
  select question.id, question.exam_id, question.question_type, question.prompt,
         question.options, question.points, question.sort_order, question.requires_manual_review
  from public.certification_exam_questions question
  where question.exam_id = p_exam_id
  order by question.sort_order, question.id;
end;
$$;

revoke all on function public.get_aff_certification_exam_questions(bigint) from public, anon;
grant execute on function public.get_aff_certification_exam_questions(bigint) to authenticated;

-- Direct writes are removed. This function owns attempt numbering, answer-key
-- comparison, scores, and review-queue creation in one transaction.
revoke insert, update, delete on public.certification_exam_attempts from authenticated;
revoke insert, update, delete on public.certification_exam_responses from authenticated;
revoke insert, update, delete on public.certification_review_queue from authenticated;

drop policy if exists "Students can create own certification attempts" on public.certification_exam_attempts;
drop policy if exists "AFF students manage own certification attempts" on public.certification_exam_attempts;
drop policy if exists "Students can create own certification responses" on public.certification_exam_responses;
drop policy if exists "AFF students manage own certification responses" on public.certification_exam_responses;

create policy "Students read own certification attempts"
on public.certification_exam_attempts for select to authenticated
using (student_id = auth.uid() or public.is_aff_admin());

create policy "Students read own certification responses"
on public.certification_exam_responses for select to authenticated
using (exists (
  select 1 from public.certification_exam_attempts attempt
  where attempt.id = attempt_id
    and (attempt.student_id = auth.uid() or public.is_aff_admin())
));

create or replace function public.submit_aff_certification_exam(p_exam_id bigint, p_answers jsonb)
returns setof public.certification_exam_attempts
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_exam public.certification_exams%rowtype;
  v_catalog public.certification_catalog%rowtype;
  v_student public.students%rowtype;
  v_attempt public.certification_exam_attempts%rowtype;
  v_question public.certification_exam_questions%rowtype;
  v_response text;
  v_attempt_number integer;
  v_total_points numeric := 0;
  v_earned_points numeric := 0;
  v_has_manual boolean := false;
  v_score numeric(5,2) := 0;
  v_result text;
  v_response_id bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  if public.is_aff_admin() then
    raise exception using errcode = '42501', message = 'Administrators may preview exams but may not create student attempts.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception using errcode = '22023', message = 'Exam answers must be submitted as a question-keyed object.';
  end if;

  select * into v_exam from public.certification_exams where id = p_exam_id;
  if not found or lower(trim(v_exam.status)) not in ('available', 'scheduled') then
    raise exception using errcode = 'P0002', message = 'This certification examination is not available.';
  end if;
  select * into v_catalog from public.certification_catalog where id = v_exam.certification_id and status = 'Active';
  if not found or v_catalog.course_id is null or not public.aff_has_active_course_enrollment(v_catalog.course_id, v_user_id) then
    raise exception using errcode = '42501', message = 'Active enrollment in the certification course is required.';
  end if;
  select * into v_student from public.students where auth_user_id = v_user_id order by id limit 1;
  if not found then
    raise exception using errcode = 'P0002', message = 'An Academy student record is required.';
  end if;

  select count(*) + 1 into v_attempt_number
  from public.certification_exam_attempts
  where student_id = v_user_id and exam_id = p_exam_id;
  if v_attempt_number > v_exam.max_attempts then
    raise exception using errcode = '23514', message = 'Maximum certification examination attempts reached.';
  end if;

  for v_question in
    select * from public.certification_exam_questions where exam_id = p_exam_id order by sort_order, id
  loop
    v_response := trim(coalesce(p_answers ->> v_question.id::text, ''));
    if v_response = '' then
      raise exception using errcode = '23514', message = format('A response is required for question %s.', v_question.id);
    end if;
    v_total_points := v_total_points + v_question.points;
    if v_question.requires_manual_review or lower(v_question.question_type) in ('short answer', 'chart analysis', 'essay response') then
      v_has_manual := true;
    elsif lower(v_response) = lower(trim(coalesce(v_question.correct_answer, ''))) then
      v_earned_points := v_earned_points + v_question.points;
    end if;
  end loop;

  v_score := case when v_total_points > 0 then round((v_earned_points / v_total_points) * 100, 2) else 0 end;
  v_result := case when v_has_manual then 'Pending Review' when v_score >= v_catalog.passing_score then 'Pass' else 'Fail' end;

  insert into public.certification_exam_attempts (
    student_id, student_name, student_email, aff_student_id, exam_id, certification_id,
    score, automatic_score, manual_score, attempt_number, result, pass_fail, status, submitted_at
  ) values (
    v_user_id, coalesce(nullif(trim(v_student.full_name), ''), 'Student'), v_student.email, v_student.student_id,
    p_exam_id, v_catalog.id, v_score, v_score, 0, v_attempt_number, v_result, v_result,
    case when v_has_manual then 'Pending Review' else 'Completed' end, now()
  ) returning * into v_attempt;

  for v_question in
    select * from public.certification_exam_questions where exam_id = p_exam_id order by sort_order, id
  loop
    v_response := trim(p_answers ->> v_question.id::text);
    insert into public.certification_exam_responses (
      attempt_id, question_id, question_type, response, auto_correct, auto_points, manual_points
    ) values (
      v_attempt.id, v_question.id, v_question.question_type, v_response,
      case when v_question.requires_manual_review then null else lower(v_response) = lower(trim(coalesce(v_question.correct_answer, ''))) end,
      case when not v_question.requires_manual_review and lower(v_response) = lower(trim(coalesce(v_question.correct_answer, ''))) then v_question.points else 0 end,
      case when v_question.requires_manual_review then null else 0 end
    ) returning id into v_response_id;

    if v_question.requires_manual_review or lower(v_question.question_type) in ('short answer', 'chart analysis', 'essay response') then
      insert into public.certification_review_queue (
        attempt_id, response_id, student_id, student_name, certification_name, exam_title,
        question_type, prompt, response, review_status
      ) values (
        v_attempt.id, v_response_id, v_user_id, v_attempt.student_name, v_catalog.certificate_name,
        v_exam.exam_title, v_question.question_type, v_question.prompt, v_response, 'Pending Review'
      );
    end if;
  end loop;

  return next v_attempt;
end;
$$;

revoke all on function public.submit_aff_certification_exam(bigint, jsonb) from public, anon;
grant execute on function public.submit_aff_certification_exam(bigint, jsonb) to authenticated;

-- Manual grading is administrator-only and never issues a certificate.
create or replace function public.review_aff_certification_response(
  p_review_id bigint,
  p_manual_points numeric,
  p_comments text,
  p_status text default 'Reviewed'
)
returns setof public.certification_exam_attempts
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_review public.certification_review_queue%rowtype;
  v_attempt public.certification_exam_attempts%rowtype;
  v_total numeric;
  v_earned numeric;
  v_pending integer;
  v_passing integer;
  v_max_points numeric;
begin
  if auth.uid() is null or not public.is_aff_admin() then
    raise exception using errcode = '42501', message = 'Active AFF administrator authorization is required.';
  end if;
  select * into v_review from public.certification_review_queue where id = p_review_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'Review item not found.'; end if;

  select question.points into v_max_points
  from public.certification_exam_responses response
  join public.certification_exam_questions question on question.id = response.question_id
  where response.id = v_review.response_id;
  if p_manual_points < 0 or p_manual_points > coalesce(v_max_points, 0) then
    raise exception using errcode = '23514', message = format('Manual points must be between 0 and %s.', coalesce(v_max_points, 0));
  end if;

  update public.certification_exam_responses
  set manual_points = p_manual_points, instructor_comments = nullif(trim(p_comments), '')
  where id = v_review.response_id;
  update public.certification_review_queue
  set manual_score = p_manual_points, instructor_comments = nullif(trim(p_comments), ''),
      review_status = p_status, reviewed_by = coalesce(auth.jwt() ->> 'email', auth.uid()::text), reviewed_at = now()
  where id = p_review_id;

  select count(*) into v_pending from public.certification_review_queue
  where attempt_id = v_review.attempt_id and lower(review_status) = 'pending review';

  select coalesce(sum(question.points), 0), coalesce(sum(response.auto_points + coalesce(response.manual_points, 0)), 0)
  into v_total, v_earned
  from public.certification_exam_responses response
  join public.certification_exam_questions question on question.id = response.question_id
  where response.attempt_id = v_review.attempt_id;

  select catalog.passing_score into v_passing
  from public.certification_exam_attempts attempt
  join public.certification_catalog catalog on catalog.id = attempt.certification_id
  where attempt.id = v_review.attempt_id;

  update public.certification_exam_attempts
  set manual_score = case when v_total > 0 then round((v_earned / v_total) * 100, 2) else 0 end,
      score = case when v_total > 0 then round((v_earned / v_total) * 100, 2) else 0 end,
      result = case when v_pending > 0 then 'Pending Review' when v_total > 0 and (v_earned / v_total) * 100 >= v_passing then 'Pass' else 'Fail' end,
      pass_fail = case when v_pending > 0 then 'Pending Review' when v_total > 0 and (v_earned / v_total) * 100 >= v_passing then 'Pass' else 'Fail' end,
      status = case when v_pending > 0 then 'Pending Review' else 'Completed' end,
      reviewed_by = coalesce(auth.jwt() ->> 'email', auth.uid()::text),
      reviewed_at = case when v_pending = 0 then now() else reviewed_at end
  where id = v_review.attempt_id
  returning * into v_attempt;

  return next v_attempt;
end;
$$;

revoke all on function public.review_aff_certification_response(bigint, numeric, text, text) from public, anon;
grant execute on function public.review_aff_certification_response(bigint, numeric, text, text) to authenticated;

-- Certificate issuance remains guarded by the existing requirements, but only
-- an active AFF administrator may invoke it. No automatic issuance is enabled.
revoke insert, update, delete on public.digital_certificates from authenticated;
create or replace function public.aff_assert_certificate_issuer_is_admin()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_aff_admin() then
    raise exception using errcode = '42501', message = 'Certificate issuance requires an active AFF administrator.';
  end if;
end;
$$;

revoke all on function public.aff_assert_certificate_issuer_is_admin() from public, anon;
grant execute on function public.aff_assert_certificate_issuer_is_admin() to authenticated;

-- Wrap the existing guarded issuer with an administrator-only public entry.
-- The conditional rename makes this safe when a partially applied migration
-- is retried after the internal function has already been created.
do $$
begin
  if to_regprocedure('public.issue_aff_certificate_guarded_internal(bigint)') is null then
    alter function public.issue_aff_certificate(bigint) rename to issue_aff_certificate_guarded_internal;
  end if;
end;
$$;
revoke all on function public.issue_aff_certificate_guarded_internal(bigint) from public, anon, authenticated;

create or replace function public.issue_aff_certificate(p_attempt_id bigint)
returns setof public.digital_certificates
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public.aff_assert_certificate_issuer_is_admin();
  return query select * from public.issue_aff_certificate_guarded_internal(p_attempt_id);
end;
$$;

revoke all on function public.issue_aff_certificate(bigint) from public, anon;
grant execute on function public.issue_aff_certificate(bigint) to authenticated;

notify pgrst, 'reload schema';
commit;
