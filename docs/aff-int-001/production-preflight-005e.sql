-- AFF-INT-005E release preflight: SELECT only, no user data returned.
-- Run ONLY against the explicitly selected AFF production project or an
-- isolated fixture, before either candidate migration. All checks must pass.
-- This is a schema compatibility gate, NOT backup, authorization, or deployment.
with reserved_relation(name) as (values
    ('aff_int_evidence_owner_recent'),
    ('aff_int_evidence_recent'),
    ('aff_int_evidence_reviewer'),
    ('aff_int_evidence_reviews'),
    ('aff_int_evidence_reviews_pkey'),
    ('aff_int_evidence_submissions'),
    ('aff_int_evidence_submissions_pkey'),
    ('ai_coach_knowledge'),
    ('ai_coach_knowledge_id_seq'),
    ('ai_coach_knowledge_pkey'),
    ('daily_bias_reports'),
    ('daily_bias_reports_id_seq'),
    ('daily_bias_reports_pkey'),
    ('int_bias_time'),
    ('int_commentary_time'),
    ('int_ideas_student'),
    ('int_ideas_time'),
    ('int_knowledge_active_time'),
    ('int_leaderboard_score'),
    ('int_leaderboard_student'),
    ('int_messages_student'),
    ('int_messages_time'),
    ('int_sessions_time'),
    ('int_voice_student_time'),
    ('int_voice_usage_student_time'),
    ('leaderboard_scores'),
    ('leaderboard_scores_id_seq'),
    ('leaderboard_scores_pkey'),
    ('market_commentary'),
    ('market_commentary_id_seq'),
    ('market_commentary_pkey'),
    ('student_watchlists'),
    ('student_watchlists_id_seq'),
    ('student_watchlists_pkey'),
    ('student_watchlists_student_id_key'),
    ('trade_ideas'),
    ('trade_ideas_id_seq'),
    ('trade_ideas_pkey'),
    ('trading_floor_messages'),
    ('trading_floor_messages_id_seq'),
    ('trading_floor_messages_pkey'),
    ('trading_floor_sessions'),
    ('trading_floor_sessions_id_seq'),
    ('trading_floor_sessions_pkey'),
    ('voice_coach_conversations'),
    ('voice_coach_conversations_id_seq'),
    ('voice_coach_conversations_pkey'),
    ('voice_coach_usage_events'),
    ('voice_coach_usage_events_id_seq'),
    ('voice_coach_usage_events_pkey')
), expected_columns(table_name,column_name,data_type) as (values
    ('chart_analyst_reports','id','bigint'),('chart_analyst_reports','student_id','uuid'),
    ('chart_analyst_reports','file_name','text'),('chart_analyst_reports','file_type','text'),
    ('chart_analyst_reports','file_size','bigint'),('chart_analyst_reports','storage_path','text'),
    ('chart_analyst_reports','platform','text'),('chart_analyst_reports','student_notes','text'),
    ('chart_analyst_reports','dr_moricette_review_mode','boolean'),('chart_analyst_reports','summary','text'),
    ('chart_analyst_reports','overall_grade','numeric'),('chart_analyst_reports','risk_rating','text'),
    ('chart_analyst_reports','sections','jsonb'),('chart_analyst_reports','created_at','timestamp with time zone'),
    ('chart_analyst_usage_events','id','bigint'),('chart_analyst_usage_events','student_id','uuid'),
    ('chart_analyst_usage_events','report_id','bigint'),('chart_analyst_usage_events','platform','text'),
    ('chart_analyst_usage_events','file_type','text'),('chart_analyst_usage_events','review_mode','boolean'),
    ('chart_analyst_usage_events','created_at','timestamp with time zone')
), expected_policies(tablename,policyname,cmd) as (values
    ('chart_analyst_reports','Students can read own chart analyst reports','SELECT'),
    ('chart_analyst_reports','Students can insert own chart analyst reports','INSERT'),
    ('chart_analyst_reports','Admin can manage chart analyst reports','ALL'),
    ('chart_analyst_usage_events','Students can read own chart analyst usage','SELECT'),
    ('chart_analyst_usage_events','Students can insert own chart analyst usage','INSERT'),
    ('chart_analyst_usage_events','Admin can manage chart analyst usage','ALL')
), reserved_functions(signature) as (values
    ('public.aff_int_save_voice_exchange(uuid,text,text,text,text,jsonb,text,integer)'),
    ('public.aff_int_save_chart_checklist(uuid,text,text,bigint,text,text,text,boolean,text,jsonb)'),
    ('public.aff_int_publish_floor(text,text,text,text,text,text)')
), checks(check_name,passed) as (
    select '01 PostgreSQL current candidate engine',current_setting('server_version_num')::int>=170000
    union all select '02 required roles',count(*)=3 from pg_roles where rolname in ('anon','authenticated','service_role')
    union all select '03 required Auth identity',exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='id' and data_type='uuid') and to_regprocedure('auth.uid()') is not null
    union all select '04 administrator helper boolean and callable',exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.is_aff_admin()') and p.prorettype='boolean'::regtype and has_function_privilege('authenticated',p.oid,'EXECUTE'))
    union all select '05 service role bypass for server-only transactions',exists(select 1 from pg_roles where rolname='service_role' and rolbypassrls)
    union all select '06 no candidate relation name collisions',not exists(select 1 from reserved_relation where to_regclass('public.'||quote_ident(name)) is not null)
    union all select '07 no candidate RPC signature collisions',not exists(select 1 from reserved_functions where to_regprocedure(signature) is not null)
    union all select '08 legacy chart columns and types match',not exists(select 1 from expected_columns e left join information_schema.columns c on c.table_schema='public' and c.table_name=e.table_name and c.column_name=e.column_name and c.data_type=e.data_type where c.column_name is null)
    union all select '09 no chart analysis status or constraint conflict',not exists(select 1 from information_schema.columns where table_schema='public' and table_name='chart_analyst_reports' and column_name='analysis_status') and not exists(select 1 from pg_constraint where conrelid=to_regclass('public.chart_analyst_reports') and conname='int_chart_checklist_integrity')
    union all select '10 existing chart and usage sequences',count(*)=2 from information_schema.sequences where sequence_schema='public' and sequence_name in ('chart_analyst_reports_id_seq','chart_analyst_usage_events_id_seq') and data_type='bigint'
    union all select '11 existing chart table RLS enabled',count(*)=2 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('chart_analyst_reports','chart_analyst_usage_events') and c.relrowsecurity
    union all select '12 expected exact legacy chart policies present',not exists(select 1 from expected_policies e left join pg_policies p on p.schemaname='public' and p.tablename=e.tablename and p.policyname=e.policyname and p.cmd=e.cmd and p.roles=array['authenticated']::name[] where p.policyname is null)
    union all select '13 preserved chart SELECT policies owner or administrator',count(*)=2 from pg_policies where schemaname='public' and tablename in ('chart_analyst_reports','chart_analyst_usage_events') and cmd='SELECT' and roles=array['authenticated']::name[] and replace(qual,'public.','')='((auth.uid() = student_id) OR is_aff_admin())'
    union all select '14 private chart bucket',count(*)=1 from storage.buckets where id='chart-analyst-uploads' and public is false
    union all select '15 chart storage object RLS enabled',exists(select 1 from pg_class where oid=to_regclass('storage.objects') and relrowsecurity)
    union all select '16 chart read policy restricts bucket and identity',count(*)=1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='Students can read chart analyst files' and cmd='SELECT' and roles=array['authenticated']::name[] and replace(qual,'public.','')='((bucket_id = ''chart-analyst-uploads''::text) AND (((auth.uid())::text = (storage.foldername(name))[1]) OR is_aff_admin()))'
)
select check_name,coalesce(passed,false) as passed from checks order by check_name;
