-- REVIEW ONLY: destructive; use only before any academic data is written, with explicit approval.
BEGIN;
DROP TABLE public.graduation_approvals RESTRICT;
DROP TABLE public.academic_transcript_records RESTRICT;
DROP TABLE public.degree_requirements RESTRICT;
DROP TABLE public.student_credits RESTRICT;
DROP TABLE public.course_credits RESTRICT;
DROP TABLE public.academic_degree_programs RESTRICT;
DROP TABLE public.student_academic_affiliations RESTRICT;
DROP TABLE public.university_academic_calendar RESTRICT;
DROP TABLE public.university_research_centers RESTRICT;
DROP TABLE public.university_faculty RESTRICT;
DROP TABLE public.university_departments RESTRICT;
DROP TABLE public.university_honors RESTRICT;
DROP TABLE public.student_degree_progress RESTRICT;
DROP TABLE public.university_transcripts RESTRICT;
DROP TABLE public.university_degrees RESTRICT;
DROP TABLE public.university_programs RESTRICT;
DROP TABLE public.university_colleges RESTRICT;
ROLLBACK; -- deliberate dry-run default
