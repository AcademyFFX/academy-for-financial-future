-- REVIEW ONLY; requires trusted attempt provenance and immutable question weights.
create or replace function public.aff_review_exam_response(p_review_id bigint,p_percent numeric,p_comments text,p_status text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare
 a public.certification_exam_attempts%rowtype;
 r public.certification_review_queue%rowtype;
 weight numeric; total numeric; auto_earned numeric; manual_earned numeric;
 grade numeric; threshold numeric; pending boolean;
begin
 if auth.uid() is null or not coalesce(public.is_aff_admin(),false) then raise exception 'Administrator required'; end if;
 if p_percent is null or p_percent<0 or p_percent>100 or p_status is null or p_status not in ('Reviewed','Returned','Pending Review') then raise exception 'Invalid review'; end if;
 select * into strict r from public.certification_review_queue where id=p_review_id;
 select * into strict a from public.certification_exam_attempts where id=r.attempt_id for update;
 if a.status='Certification Approved' then raise exception 'Approved attempt cannot be changed'; end if;
 select q.points into strict weight from public.certification_exam_responses x join public.certification_exam_questions q on q.id=x.question_id where x.id=r.response_id and x.attempt_id=a.id and q.exam_id=a.exam_id;
 update public.certification_exam_responses set manual_points=case when p_status='Reviewed' then weight*p_percent/100 else null end,instructor_comments=p_comments where id=r.response_id;
 update public.certification_review_queue set manual_score=p_percent,review_status=p_status,instructor_comments=p_comments,reviewed_by=auth.uid()::text,reviewed_at=now() where id=r.id;
 select coalesce(sum(q.points),0),coalesce(sum(x.auto_points),0),coalesce(sum(x.manual_points),0) into total,auto_earned,manual_earned from public.certification_exam_responses x join public.certification_exam_questions q on q.id=x.question_id and q.exam_id=a.exam_id where x.attempt_id=a.id;
 if total<=0 or auto_earned+manual_earned>total then raise exception 'Invalid grading totals'; end if;
 select passing_score into strict threshold from public.certification_catalog where id=a.certification_id;
 select exists(select 1 from public.certification_review_queue where attempt_id=a.id and review_status<>'Reviewed') into pending;
 grade:=round(100*(auto_earned+manual_earned)/total);
 update public.certification_exam_attempts set score=grade,automatic_score=round(100*auto_earned/total),manual_score=round(100*manual_earned/total),result=case when pending then 'Pending Review' when grade>=threshold then 'Pass' else 'Fail' end,pass_fail=case when pending then 'Pending Review' when grade>=threshold then 'Pass' else 'Fail' end,status=case when pending then 'Pending Review' else 'Completed' end,reviewed_by=auth.uid()::text,reviewed_at=now() where id=a.id;
end; $$;
revoke all on function public.aff_review_exam_response(bigint,numeric,text,text) from public,anon,authenticated;
-- Do not enable until historical attempts and response uniqueness are verified.
