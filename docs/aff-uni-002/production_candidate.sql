-- PRODUCTION CANDIDATE: explicit approval required; do not run automatically.
-- REVIEW ONLY: not a deployment migration. Run in isolated staging first.
BEGIN;
DO $$ BEGIN IF to_regprocedure('public.is_aff_admin()') IS NULL THEN RAISE EXCEPTION 'Missing admin helper'; END IF; IF to_regclass('public.university_colleges') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_colleges'; END IF;
IF to_regclass('public.university_programs') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_programs'; END IF;
IF to_regclass('public.university_degrees') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_degrees'; END IF;
IF to_regclass('public.university_transcripts') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_transcripts'; END IF;
IF to_regclass('public.student_degree_progress') IS NOT NULL THEN RAISE EXCEPTION 'Existing table student_degree_progress'; END IF;
IF to_regclass('public.university_honors') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_honors'; END IF;
IF to_regclass('public.university_departments') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_departments'; END IF;
IF to_regclass('public.university_faculty') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_faculty'; END IF;
IF to_regclass('public.university_research_centers') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_research_centers'; END IF;
IF to_regclass('public.university_academic_calendar') IS NOT NULL THEN RAISE EXCEPTION 'Existing table university_academic_calendar'; END IF;
IF to_regclass('public.student_academic_affiliations') IS NOT NULL THEN RAISE EXCEPTION 'Existing table student_academic_affiliations'; END IF;
IF to_regclass('public.academic_degree_programs') IS NOT NULL THEN RAISE EXCEPTION 'Existing table academic_degree_programs'; END IF;
IF to_regclass('public.course_credits') IS NOT NULL THEN RAISE EXCEPTION 'Existing table course_credits'; END IF;
IF to_regclass('public.student_credits') IS NOT NULL THEN RAISE EXCEPTION 'Existing table student_credits'; END IF;
IF to_regclass('public.degree_requirements') IS NOT NULL THEN RAISE EXCEPTION 'Existing table degree_requirements'; END IF;
IF to_regclass('public.academic_transcript_records') IS NOT NULL THEN RAISE EXCEPTION 'Existing table academic_transcript_records'; END IF;
IF to_regclass('public.graduation_approvals') IS NOT NULL THEN RAISE EXCEPTION 'Existing table graduation_approvals'; END IF; END $$;
create table if not exists public.university_colleges (
  id bigserial primary key,
  college_name text not null unique,
  college_code text not null unique,
  description text,
  dean_name text not null default 'AFF Academic Council',
  display_order integer not null default 0,
  college_status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table if not exists public.university_programs (
  id bigserial primary key,
  college_id bigint references public.university_colleges(id) on delete set null,
  college_name text not null,
  program_name text not null,
  credential_type text not null,
  description text,
  credit_hours_required integer not null default 0,
  program_status text not null default 'Active',
  created_at timestamptz not null default now(),
  constraint university_programs_credential_type_check check (credential_type in ('Diploma', 'Advanced Diploma', 'Professional Certification'))
);

create table if not exists public.university_degrees (
  id bigserial primary key,
  program_id bigint references public.university_programs(id) on delete set null,
  degree_name text not null,
  degree_type text not null,
  college_name text not null,
  requirements text,
  credit_hours_required integer not null default 0,
  degree_status text not null default 'Active',
  created_at timestamptz not null default now(),
  constraint university_degrees_degree_type_check check (degree_type in ('Diploma', 'Advanced Diploma', 'Professional Certification'))
);

create table if not exists public.university_transcripts (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text,
  student_email text,
  program_name text not null,
  course_title text not null,
  grade text not null default 'In Review',
  credit_hours numeric(6,2) not null default 0,
  transcript_status text not null default 'Submitted',
  notes text,
  completed_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.student_degree_progress (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text,
  student_email text,
  degree_name text not null,
  degree_type text not null,
  college_name text not null,
  credits_completed numeric(6,2) not null default 0,
  credits_required numeric(6,2) not null default 0,
  completion_percentage numeric(5,2) not null default 0,
  progress_status text not null default 'In Progress',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.university_honors (
  id bigserial primary key,
  student_id uuid references auth.users(id) on delete cascade,
  student_name text not null,
  student_email text,
  honor_title text not null,
  honor_level text not null default 'University Honor',
  college_name text,
  awarded_by text not null default 'Dr. Jean Rene Moricette',
  awarded_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.university_departments (
  id bigserial primary key,
  college_id bigint references public.university_colleges(id) on delete set null,
  college_name text not null,
  department_name text not null,
  department_chair text not null default 'AFF Academic Council',
  department_status text not null default 'Active',
  created_at timestamptz not null default now(),
  unique (college_name, department_name)
);

create table if not exists public.university_faculty (
  id bigserial primary key,
  faculty_name text not null,
  title text not null,
  college_name text not null,
  department_name text,
  expertise text,
  faculty_status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table if not exists public.university_research_centers (
  id bigserial primary key,
  center_name text not null unique,
  college_name text not null,
  director_name text not null default 'AFF Research Council',
  research_focus text,
  center_status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table if not exists public.university_academic_calendar (
  id bigserial primary key,
  event_title text not null,
  event_type text not null default 'Academic Calendar',
  event_date date not null default current_date,
  event_location text,
  event_status text not null default 'Scheduled',
  created_at timestamptz not null default now()
);

create table if not exists public.student_academic_affiliations (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text,
  student_email text,
  college_affiliation text not null default 'College of Financial Markets',
  degree_affiliation text not null default 'Associate of Financial Markets',
  academic_standing text not null default 'Good Standing',
  advisor_name text not null default 'AFF Academic Advisor',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (student_id)
);

create table if not exists public.academic_degree_programs (
  id bigserial primary key,
  degree_id text not null unique,
  degree_name text not null unique,
  degree_level text not null,
  description text,
  credits_required numeric(6,2) not null default 0,
  program_status text not null default 'Active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.course_credits (
  id bigserial primary key,
  course_code text not null unique,
  course_title text not null,
  course_category text not null default 'Financial Markets',
  credits numeric(6,2) not null default 0,
  grade_scale text not null default 'A-F',
  created_at timestamptz not null default now()
);

create table if not exists public.student_credits (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text,
  aff_student_id text,
  course_credit_id bigint references public.course_credits(id) on delete set null,
  course_title text not null,
  credits_earned numeric(6,2) not null default 0,
  grade text not null default 'In Progress',
  completion_status text not null default 'In Progress',
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_credits_status_check check (completion_status in ('In Progress', 'Completed', 'Transferred', 'Not Started'))
);

create table if not exists public.degree_requirements (
  id bigserial primary key,
  degree_program_id bigint not null references public.academic_degree_programs(id) on delete cascade,
  requirement_name text not null,
  requirement_category text not null default 'Core',
  credits_required numeric(6,2) not null default 0,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.academic_transcript_records (
  id bigserial primary key,
  transcript_id text not null unique,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  aff_student_id text,
  enrollment_date date,
  degree_id text,
  degree_name text,
  courses_completed integer not null default 0,
  certifications_earned integer not null default 0,
  exams_passed integer not null default 0,
  attendance_percentage numeric(5,2) not null default 0,
  gpa_equivalent numeric(4,2) not null default 0,
  credits_earned numeric(6,2) not null default 0,
  qr_verification_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  status text not null default 'Valid',
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint academic_transcript_status_check check (status in ('Valid', 'Revoked'))
);

create table if not exists public.graduation_approvals (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  aff_student_id text,
  degree_program_id bigint references public.academic_degree_programs(id) on delete set null,
  degree_name text not null,
  credits_required numeric(6,2) not null default 0,
  credits_completed numeric(6,2) not null default 0,
  approval_status text not null default 'Pending Review',
  approved_by text,
  approved_at timestamptz,
  comments text,
  created_at timestamptz not null default now(),
  constraint graduation_approvals_status_check check (approval_status in ('Pending Review', 'Approved', 'Rejected'))
);
create index if not exists student_credits_student_idx on public.student_credits (student_id, completed_at desc);
create index if not exists degree_requirements_degree_idx on public.degree_requirements (degree_program_id, display_order);
create index if not exists academic_transcript_student_idx on public.academic_transcript_records (student_id, issued_at desc);
create index if not exists academic_transcript_verify_idx on public.academic_transcript_records (transcript_id, degree_id);
create index if not exists graduation_approvals_student_idx on public.graduation_approvals (student_id, created_at desc);
ALTER TABLE public.university_colleges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_colleges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_colleges TO authenticated;
REVOKE ALL ON SEQUENCE public.university_colleges_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_colleges_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_colleges FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_colleges FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_programs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_programs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_programs TO authenticated;
REVOKE ALL ON SEQUENCE public.university_programs_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_programs_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_programs FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_programs FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_degrees ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_degrees FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_degrees TO authenticated;
REVOKE ALL ON SEQUENCE public.university_degrees_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_degrees_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_degrees FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_degrees FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_transcripts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_transcripts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_transcripts TO authenticated;
REVOKE ALL ON SEQUENCE public.university_transcripts_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_transcripts_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_transcripts FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_transcripts FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.student_degree_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_degree_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_degree_progress TO authenticated;
REVOKE ALL ON SEQUENCE public.student_degree_progress_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.student_degree_progress_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.student_degree_progress FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.student_degree_progress FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.university_honors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_honors FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_honors TO authenticated;
REVOKE ALL ON SEQUENCE public.university_honors_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_honors_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_honors FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_honors FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.university_departments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_departments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_departments TO authenticated;
REVOKE ALL ON SEQUENCE public.university_departments_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_departments_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_departments FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_departments FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_faculty ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_faculty FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_faculty TO authenticated;
REVOKE ALL ON SEQUENCE public.university_faculty_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_faculty_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_faculty FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_faculty FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_research_centers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_research_centers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_research_centers TO authenticated;
REVOKE ALL ON SEQUENCE public.university_research_centers_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_research_centers_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_research_centers FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_research_centers FOR SELECT TO authenticated USING (true);

ALTER TABLE public.university_academic_calendar ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.university_academic_calendar FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_academic_calendar TO authenticated;
REVOKE ALL ON SEQUENCE public.university_academic_calendar_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.university_academic_calendar_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.university_academic_calendar FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.university_academic_calendar FOR SELECT TO authenticated USING (true);

ALTER TABLE public.student_academic_affiliations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_academic_affiliations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_academic_affiliations TO authenticated;
REVOKE ALL ON SEQUENCE public.student_academic_affiliations_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.student_academic_affiliations_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.student_academic_affiliations FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.student_academic_affiliations FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.academic_degree_programs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.academic_degree_programs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academic_degree_programs TO authenticated;
REVOKE ALL ON SEQUENCE public.academic_degree_programs_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.academic_degree_programs_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.academic_degree_programs FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.academic_degree_programs FOR SELECT TO authenticated USING (true);

ALTER TABLE public.course_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_credits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_credits TO authenticated;
REVOKE ALL ON SEQUENCE public.course_credits_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.course_credits_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.course_credits FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.course_credits FOR SELECT TO authenticated USING (true);

ALTER TABLE public.student_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_credits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_credits TO authenticated;
REVOKE ALL ON SEQUENCE public.student_credits_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.student_credits_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.student_credits FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.student_credits FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.degree_requirements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.degree_requirements FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.degree_requirements TO authenticated;
REVOKE ALL ON SEQUENCE public.degree_requirements_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.degree_requirements_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.degree_requirements FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.degree_requirements FOR SELECT TO authenticated USING (true);

ALTER TABLE public.academic_transcript_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.academic_transcript_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academic_transcript_records TO authenticated;
REVOKE ALL ON SEQUENCE public.academic_transcript_records_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.academic_transcript_records_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.academic_transcript_records FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.academic_transcript_records FOR SELECT TO authenticated USING (student_id = (select auth.uid()));

ALTER TABLE public.graduation_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.graduation_approvals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.graduation_approvals TO authenticated;
REVOKE ALL ON SEQUENCE public.graduation_approvals_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.graduation_approvals_id_seq TO authenticated;
CREATE POLICY aff_admin_manage ON public.graduation_approvals FOR ALL TO authenticated USING ((select public.is_aff_admin())) WITH CHECK ((select public.is_aff_admin()));
CREATE POLICY aff_read ON public.graduation_approvals FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
NOTIFY pgrst, 'reload schema';

-- REVIEW ONLY. Append inside restore_dry_run.sql transaction before ROLLBACK.
-- Existing course records are read only. Proposed division codes require review.
-- Original faculty seeds are intentionally excluded pending confirmation; no calendar or credential issuance.
insert into public.university_colleges (college_name, college_code, description, dean_name, display_order)
values
  ('College of Financial Markets', 'CFM', 'Forex, risk, technical analysis, market structure, trading floors, and institutional execution education.', 'Dr. Jean Rene Moricette', 1),
  ('College of Economic Intelligence', 'CEI', 'Macroeconomic research, central bank intelligence, economic releases, and global currency forecasting.', 'AFF Economic Faculty', 2),
  ('College of Civic Leadership', 'CCL', 'Civic literacy, moral responsibility, constitutional studies, ethics, and community leadership.', 'AFF Civic Council', 3),
  ('College of Research & Innovation', 'CRI', 'Research publications, analyst development, AI education systems, and institutional innovation.', 'AFF Research Council', 4),
  ('College of Media & Broadcasting', 'CMB', 'AFF TV Studio, live broadcasts, educational media, masterclasses, and public communication.', 'AFF Media Faculty', 5),
  ('College of Professional Development', 'CPD', 'Career readiness, certifications, mentorship, internships, job placement, and executive professionalism.', 'AFF Career Faculty', 6)
on conflict (college_name) do update set
  college_code = excluded.college_code,
  description = excluded.description,
  dean_name = excluded.dean_name,
  display_order = excluded.display_order;

insert into public.university_colleges (college_name, college_code, description, dean_name, display_order)
values
  ('College of Financial Markets', 'CFM', 'Forex foundations, technical analysis, risk, market structure, and financial market literacy.', 'Dr. Jean Rene Moricette', 1),
  ('College of Institutional Trading', 'CIT', 'Institutional order flow, liquidity, smart money models, trading floor practice, and professional execution.', 'AFF Institutional Trading Faculty', 2),
  ('College of Economic Intelligence', 'CEI', 'Central banks, economic data, inflation, global risk, currency intelligence, and macro research.', 'AFF Economic Intelligence Faculty', 3),
  ('College of Media & Digital Broadcasting', 'CMDB', 'AFF TV Studio, digital broadcasting, podcasts, video libraries, livestreams, and educational media.', 'AFF Media Faculty', 4),
  ('College of Civic Leadership', 'CCL', 'Civic literacy, constitutional studies, moral responsibility, community leadership, and ethics.', 'AFF Civic Council', 5),
  ('College of Human Flourishing', 'CHF', 'Peace, prosperity, human development, service leadership, moral responsibility, and community well-being.', 'AFF Human Flourishing Faculty', 6),
  ('College of Artificial Intelligence', 'CAI', 'AI learning systems, AI Forex Coach, chart intelligence, voice coaching, academic advising, and analytics.', 'AFF AI Faculty', 7)
on conflict (college_name) do update set
  college_code = excluded.college_code,
  description = excluded.description,
  dean_name = excluded.dean_name,
  display_order = excluded.display_order;

insert into public.university_departments (college_id, college_name, department_name, department_chair)
select id, college_name, department_name, department_chair
from public.university_colleges
cross join lateral (
  values
    ('Academic Programs', 'AFF Academic Council'),
    ('Research and Applied Practice', 'AFF Research Council')
) as seed(department_name, department_chair)
where college_name in (
  'College of Financial Markets',
  'College of Institutional Trading',
  'College of Economic Intelligence',
  'College of Media & Digital Broadcasting',
  'College of Civic Leadership',
  'College of Human Flourishing',
  'College of Artificial Intelligence'
)
on conflict (college_name, department_name) do update set department_chair = excluded.department_chair;

insert into public.university_research_centers (center_name, college_name, director_name, research_focus)
values
  ('Financial Markets Research Center', 'College of Financial Markets', 'AFF Research Council', 'Forex foundations, risk, market structure, and technical analysis'),
  ('Institutional Trading Laboratory', 'College of Institutional Trading', 'AFF Institutional Desk', 'Liquidity, order flow, trade execution, and simulated trading'),
  ('Economic Intelligence Command Center', 'College of Economic Intelligence', 'AFF Economic Intelligence Faculty', 'Central banks, inflation, employment, rates, and currency reports'),
  ('Digital Broadcasting Studio Lab', 'College of Media & Digital Broadcasting', 'AFF Media Faculty', 'Educational media production and live academy broadcasts'),
  ('Civic and Moral Leadership Center', 'College of Civic Leadership', 'AFF Civic Council', 'Civic literacy, ethics, public leadership, and community service'),
  ('Human Flourishing Institute Lab', 'College of Human Flourishing', 'AFF Human Flourishing Faculty', 'Peace, prosperity, well-being, and global service'),
  ('AI Learning Intelligence Lab', 'College of Artificial Intelligence', 'AFF AI Faculty', 'AI Coach, Chart Analyst, Voice Coach, and institutional analytics')
on conflict (center_name) do update set
  college_name = excluded.college_name,
  director_name = excluded.director_name,
  research_focus = excluded.research_focus;
INSERT INTO public.university_colleges (college_name,college_code,display_order) VALUES
('College of Human Consciousness and Philosophy','CHCP',11),
('College of Critical Thinking, Independent Judgment & Applied Reasoning','CTI',12),
('AFF School of Governance, Public Leadership & Nation Building','GOV',13),
('Forex Training Division','FTD',14)
ON CONFLICT (college_name) DO NOTHING;
INSERT INTO public.university_departments (college_id,college_name,department_name)
SELECT DISTINCT u.id,u.college_name,c.department_name FROM public.courses c JOIN public.university_colleges u ON u.college_name=c.academic_division
WHERE c.academic_division IN ('College of Human Consciousness and Philosophy','College of Critical Thinking, Independent Judgment & Applied Reasoning','AFF School of Governance, Public Leadership & Nation Building','Forex Training Division') AND nullif(trim(c.department_name),'') IS NOT NULL AND lower(c.publication_status)='published'
ON CONFLICT (college_name,department_name) DO NOTHING;

DO $$ BEGIN IF (SELECT count(*) FROM public.university_colleges) <> 14 THEN RAISE EXCEPTION 'Unexpected college count'; END IF; IF (SELECT count(*) FROM public.university_departments) <> 18 THEN RAISE EXCEPTION 'Unexpected department count'; END IF; END $$;
COMMIT;
