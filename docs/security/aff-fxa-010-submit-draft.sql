-- REVIEW ONLY: not a deployment migration. Requires isolated integration tests.
create or replace function public.aff_submit_exam(p_exam_id bigint, p_answers jsonb)
returns bigint
language plpgsql security definer set search_path = pg_catalog
as $$
declare
  uid uuid := auth.uid();
  s public.students%rowtype;
  e public.certification_exams%rowtype;
  c public.certification_catalog%rowtype;
  q public.certification_exam_questions%rowtype;
  n integer; aid bigint; rid bigint;
  total numeric := 0; earned numeric := 0; pts numeric;
  manual boolean; needs_review boolean := false;
  response_text text; correct boolean; grade numeric; outcome text;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text)>200000 then raise exception 'Invalid responses'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || p_exam_id::text,0));
  select * into strict s from public.students where auth_user_id=uid;
  select * into strict e from public.certification_exams where id=p_exam_id and status='Available' and (scheduled_at is null or scheduled_at<=now());
  select * into strict c from public.certification_catalog where id=e.certification_id and status='Active';
  if c.course_id is null or not exists(select 1 from public.enrollments x where x.student_id=s.id and x.course_id=c.course_id and lower(x.enrollment_status) in ('active','approved','enrolled','in progress','completed')) then raise exception 'Enrollment required'; end if;
  if exists(select 1 from public.certification_required_courses rc where rc.certification_id=c.id and not exists(select 1 from public.enrollments x where x.student_id=s.id and x.course_id=rc.course_id and lower(x.enrollment_status) in ('active','approved','enrolled','in progress','completed'))) then raise exception 'Required enrollment missing'; end if;
  select count(*) into n from public.certification_exam_attempts where student_id=uid and exam_id=e.id;
  if n>=e.max_attempts then raise exception 'Attempt limit reached'; end if;
  if exists(select 1 from jsonb_each(p_answers) a where jsonb_typeof(a.value)<>'string' or not exists(select 1 from public.certification_exam_questions z where z.exam_id=e.id and z.id::text=a.key)) then raise exception 'Invalid question or response'; end if;
  insert into public.certification_exam_attempts(student_id,student_name,student_email,aff_student_id,exam_id,certification_id,attempt_number)
  values(uid,s.full_name,s.email,s.student_id,e.id,c.id,n+1) returning id into aid;
  for q in select * from public.certification_exam_questions where exam_id=e.id order by id loop
    if q.points<=0 then raise exception 'Invalid question configuration'; end if;
    manual := q.requires_manual_review or q.question_type not in ('Multiple Choice','True/False');
    response_text := trim(coalesce(p_answers->>q.id::text,''));
    if not manual and nullif(trim(q.correct_answer),'') is null then raise exception 'Missing grading configuration'; end if;
    correct := case when manual then null else response_text<>'' and lower(response_text)=lower(trim(q.correct_answer)) end;
    pts := case when correct then q.points else 0 end;
    total := total+q.points; earned := earned+pts; needs_review := needs_review or manual;
    insert into public.certification_exam_responses(attempt_id,question_id,question_type,response,auto_correct,auto_points,manual_points)
    values(aid,q.id,q.question_type,response_text,correct,pts,case when manual then null else 0 end) returning id into rid;
    if manual then
      insert into public.certification_review_queue(attempt_id,response_id,student_id,student_name,certification_name,exam_title,question_type,prompt,response)
      values(aid,rid,uid,s.full_name,c.certificate_name,e.exam_title,q.question_type,q.prompt,response_text);
    end if;
  end loop;
  if total=0 then raise exception 'No exam questions'; end if;
  grade := round(100*earned/total);
  outcome := case when needs_review then 'Pending Review' when grade>=c.passing_score then 'Pass' else 'Fail' end;
  update public.certification_exam_attempts set score=grade,automatic_score=grade,result=outcome,pass_fail=outcome,status=case when needs_review then 'Pending Review' else 'Completed' end where id=aid;
  return aid;
end;
$$;
-- Keep candidate inaccessible until coordinated grants and policies are tested.
revoke all on function public.aff_submit_exam(bigint,jsonb) from public, anon, authenticated;
-- Outstanding: trusted exam timing, idempotency, immutable exam versions, admin approval,
-- safe question projection, direct-write revocation, client integration, legacy path audit.
