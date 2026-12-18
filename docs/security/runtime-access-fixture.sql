\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create function public.is_aff_admin() returns boolean language sql stable as $$ select auth.uid()='00000000-0000-0000-0000-000000000001'::uuid $$;
grant usage on schema auth to authenticated;
create table public.certification_exam_questions(id bigint,exam_id bigint,question_type text,prompt text,options jsonb,points int,sort_order int,requires_manual_review bool,created_at timestamptz,correct_answer text);
create table public.lessons(id bigint,course_id bigint,lesson_title text,title text,slug text,description text,lesson_order int,created_at timestamptz,video_url text,pdf_notes_url text,updated_at timestamptz,video_provider text,video_title text,video_duration_seconds int,video_thumbnail_url text,transcript_text text,learning_objectives text,chapter_markers text,video_type text,module_id bigint,lesson_summary text,full_content text,transcript text,estimated_duration text,publication_status text,free_preview bool,required_completion bool,canonical_quiz_group_id bigint,instructor_notes text);
create table public.certification_exam_attempts(id bigint,student_id uuid);
create table public.certification_exam_responses(id bigint,attempt_id bigint);
alter table public.certification_exam_attempts enable row level security;
alter table public.certification_exam_responses enable row level security;
grant select,insert,update,delete on all tables in schema public to authenticated;
create function public.issue_aff_certificate(bigint) returns bigint language sql as $$ select $1 $$;
insert into public.lessons(id,title,instructor_notes) values(1,'Synthetic lesson','Private notes');
insert into public.certification_exam_questions(id,exam_id,prompt,correct_answer) values(1,1,'Synthetic question','Private answer');
\ir aff-fxa-010-access-draft.sql
\ir aff-fxa-012-admin-lessons-draft.sql
set role authenticated;
select set_config('test.uid','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if has_column_privilege(current_user,'public.lessons','instructor_notes','SELECT') then raise exception 'Notes exposed'; end if;
 if has_column_privilege(current_user,'public.certification_exam_questions','correct_answer','SELECT') then raise exception 'Answers exposed'; end if;
 if has_function_privilege(current_user,'public.issue_aff_certificate(bigint)','EXECUTE') then raise exception 'Issuance exposed'; end if;
 perform title from public.lessons;
 perform prompt from public.certification_exam_questions;
 begin perform public.aff_admin_lesson_notes(1); raise exception 'Student RPC allowed'; exception when insufficient_privilege then null; end;
 begin perform public.aff_admin_exam_questions(1); raise exception 'Student exam RPC allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.certification_exam_attempts values(1,auth.uid()); raise exception 'Student insert allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('test.uid','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if public.aff_admin_lesson_notes(1) is distinct from 'Private notes' then raise exception 'Admin notes unavailable'; end if;
 if not exists(select 1 from public.aff_admin_exam_questions(1) where correct_answer='Private answer') then raise exception 'Admin answers unavailable'; end if;
end $$;
reset role;
select 'Synthetic confidentiality checks passed' as result;
