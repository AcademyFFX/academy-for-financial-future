#!/usr/bin/env bash
set -euo pipefail
# Run only against a disposable local PostgreSQL instance.
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGPASSWORD=aff_test_only PGDATABASE=aff_test
psql -X -v ON_ERROR_STOP=1 <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION public.is_aff_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(auth.uid()='00000000-0000-0000-0000-000000000001'::uuid,false) $$;
GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE TABLE public.courses(id bigint PRIMARY KEY, academic_division text, department_name text, publication_status text);
INSERT INTO public.courses VALUES (1,'College of Human Consciousness and Philosophy','The Anatomy of a Free Mind — Volume I','published'),(2,'College of Critical Thinking, Independent Judgment & Applied Reasoning','AFF University Critical Thinking Certificate Program','published'),(3,'AFF School of Governance, Public Leadership & Nation Building','Civic','published'),(4,'Forex Training Division','Academy for Financial Future','published');
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
SQL
d=docs/aff-uni-002
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
sed '/^ROLLBACK; -- deliberate dry-run default$/d' "$d/restore_dry_run.sql" > "$tmp"
cat "$d/catalog_seed_review.sql" >> "$tmp"
cat >> "$tmp" <<'SQL'
DO $$ BEGIN
IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND policyname='aff_admin_manage') <> 17 THEN RAISE EXCEPTION 'Admin policy count'; END IF;
IF (SELECT count(*) FROM public.university_colleges) <> 14 THEN RAISE EXCEPTION 'College count'; END IF;
IF (SELECT count(*) FROM public.university_departments) <> 18 THEN RAISE EXCEPTION 'Department count'; END IF;
IF EXISTS (SELECT 1 FROM pg_policies p JOIN pg_class c ON c.relname=p.tablename JOIN pg_namespace n ON n.oid=c.relnamespace AND n.nspname=p.schemaname WHERE p.policyname='aff_admin_manage' AND (NOT c.relrowsecurity OR has_table_privilege('anon',c.oid,'SELECT'))) THEN RAISE EXCEPTION 'Unsafe access'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
INSERT INTO public.university_transcripts(student_id,program_name,course_title) VALUES ('00000000-0000-0000-0000-000000000001','Test','Test');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
IF (SELECT count(*) FROM public.university_transcripts) <> 0 THEN RAISE EXCEPTION 'Cross-student leak'; END IF;
IF (SELECT count(*) FROM public.university_colleges) <> 14 THEN RAISE EXCEPTION 'Catalog unavailable'; END IF;
BEGIN
INSERT INTO public.university_transcripts(student_id,program_name,course_title) VALUES ('00000000-0000-0000-0000-000000000002','Test','Test');
RAISE EXCEPTION 'Student insert allowed';
EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
DO $$ BEGIN IF to_regclass('public.university_colleges') IS NOT NULL OR (SELECT count(*) FROM public.courses) <> 4 THEN RAISE EXCEPTION 'Rollback failed'; END IF; END $$;
SQL
psql -X -v ON_ERROR_STOP=1 -f "$tmp"
echo 'Restoration dry run passed'
