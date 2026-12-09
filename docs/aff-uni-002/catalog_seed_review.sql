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
