\set ON_ERROR_STOP on
-- Synthetic local fixture only. Refuse to run on any differently named database.
do $$ begin
  if current_database() <> 'aff_int_sandbox' then raise exception 'Sandbox database required'; end if;
end $$;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
-- Mirror production default grants (including PostgreSQL 17 MAINTAIN).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as
  $$ select '{}'::jsonb $$;
grant usage on schema auth, storage to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.jwt() to anon,authenticated,service_role;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id bigserial primary key, bucket_id text references storage.buckets(id), name text);
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
alter table storage.objects enable row level security;
grant select, insert, update on storage.objects to authenticated;
grant usage on sequence storage.objects_id_seq to authenticated;
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000000001','student-a@example.invalid'),
('00000000-0000-4000-8000-000000000002','student-b@example.invalid'),
('00000000-0000-4000-8000-000000000003','active-admin@example.invalid'),
('00000000-0000-4000-8000-000000000004','inactive-admin@example.invalid');
-- Use repository migrations for the canonical admin helper and existing chart schema/storage policies.
\i supabase/migrations/20260715_fix_admin_role_separation.sql
-- Match production's later containment of anonymous administrator-helper execution.
revoke execute on function public.is_aff_admin() from anon;
insert into public.aff_admin_users(user_id,email,is_active) values
('00000000-0000-4000-8000-000000000003','active-admin@example.invalid',true),
('00000000-0000-4000-8000-000000000004','inactive-admin@example.invalid',false);
\i supabase/migrations/20260610_build_aff_ai_chart_analyst.sql
\i supabase/migrations/20261026_restore_aff_chart_visibility.sql
\i supabase/migrations/20261027_secure_aff_chart_storage.sql
insert into public.chart_analyst_reports(student_id,file_name,file_type,file_size,storage_path,summary,overall_grade,risk_rating,sections)
values('00000000-0000-4000-8000-000000000001','legacy.png','image/png',123,
'00000000-0000-4000-8000-000000000001/legacy.png','Historical synthetic report',84,'Moderate','[]');
insert into public.chart_analyst_usage_events(student_id,report_id,platform,file_type)
select student_id,id,platform,file_type from public.chart_analyst_reports;
insert into storage.objects(bucket_id,name) values
('chart-analyst-uploads','00000000-0000-4000-8000-000000000001/legacy.png'),
('chart-analyst-uploads','00000000-0000-4000-8000-000000000002/submission.png');
create schema aff_test;
create table aff_test.baseline as select to_jsonb(r) as record from public.chart_analyst_reports r;
create table aff_test.usage_baseline as select to_jsonb(r) as record from public.chart_analyst_usage_events r;
create table aff_test.objects_baseline as select to_jsonb(r) as record from storage.objects r;
\echo 'PASS fixture setup: synthetic users, private bucket, legacy report and usage'
