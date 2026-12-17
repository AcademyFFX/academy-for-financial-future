-- AFF-INT-001 candidate; NOT automatically applied.
-- Execute only after approved isolated test, backup and separate production authorization.
begin;
-- Bound locks and execution; an error rolls back the restoration.
set local lock_timeout = '5s';
set local statement_timeout = '60s';
do $guard$
begin
  if not exists (select 1 from storage.buckets where id='chart-analyst-uploads' and not public) then
    raise exception 'Expected private chart bucket is missing or public';
  end if;
  if to_regprocedure('public.is_aff_admin()') is null then
    raise exception 'Expected AFF administrator helper is missing';
  end if;
end
$guard$;

create table public.ai_coach_knowledge (
  id bigserial primary key,
  title text not null,
  topic text not null,
  content text not null,
  active boolean not null default true,
  uploaded_by text not null default 'AFF administrator',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.voice_coach_conversations (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  coach_mode text not null default 'Forex Instructor Mode',
  role text not null check (role in ('student', 'assistant')),
  transcript text not null,
  topic text,
  recommendations jsonb,
  audio_url text,
  audio_duration_seconds integer,
  source text not null default 'microphone',
  created_at timestamptz not null default now()
);

create table public.voice_coach_usage_events (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  coach_mode text not null default 'Forex Instructor Mode',
  event_type text not null default 'voice_exchange',
  prompt_characters integer not null default 0,
  response_characters integer not null default 0,
  audio_duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.trading_floor_sessions (
  id bigserial primary key,
  title text not null,
  session_name text not null default 'London Session',
  lesson_announcement text,
  session_notes text,
  trade_setup text,
  published_by text not null default 'Dr. Jean Rene Moricette',
  created_at timestamptz not null default now()
);

create table public.trading_floor_messages (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  channel text not null default '#general',
  body text not null,
  created_at timestamptz not null default now()
);

create table public.trade_ideas (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  pair text not null,
  direction text not null,
  entry text not null,
  stop_loss text not null,
  take_profit text not null,
  analysis text not null,
  instructor_comment text,
  status text not null default 'Published',
  created_at timestamptz not null default now(),
  constraint trade_ideas_direction_check check (direction in ('Buy', 'Sell', 'Watchlist'))
);

create table public.market_commentary (
  id bigserial primary key,
  title text not null,
  body text not null,
  priority text not null default 'Medium',
  published_by text not null default 'Dr. Jean Rene Moricette',
  published_at timestamptz not null default now(),
  constraint market_commentary_priority_check check (priority in ('Low', 'Medium', 'High'))
);

create table public.student_watchlists (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text,
  student_email text,
  watchlist text not null default 'EURUSD, GOLD, DXY',
  notes text,
  daily_plan text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint student_watchlists_student_id_key unique (student_id)
);

create table public.daily_bias_reports (
  id bigserial primary key,
  session_name text not null default 'London Session',
  bias_title text not null,
  bias_body text,
  trade_setup text,
  published_by text not null default 'Dr. Jean Rene Moricette',
  created_at timestamptz not null default now()
);

create table public.leaderboard_scores (
  id bigserial primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  certification_points integer not null default 0,
  simulator_performance integer not null default 0,
  journal_completion integer not null default 0,
  community_contribution integer not null default 0,
  civic_leadership integer not null default 0,
  total_score integer generated always as (
    certification_points + simulator_performance + journal_completion + community_contribution + civic_leadership
  ) stored,
  updated_at timestamptz not null default now()
);

alter table public.ai_coach_knowledge enable row level security;
revoke all on public.ai_coach_knowledge from public, anon, authenticated;
revoke all on sequence public.ai_coach_knowledge_id_seq from public, anon, authenticated;
grant select on public.ai_coach_knowledge to authenticated;
grant select, insert, update, delete on public.ai_coach_knowledge to service_role;
grant usage, select on sequence public.ai_coach_knowledge_id_seq to service_role;

alter table public.voice_coach_conversations enable row level security;
revoke all on public.voice_coach_conversations from public, anon, authenticated;
revoke all on sequence public.voice_coach_conversations_id_seq from public, anon, authenticated;
grant select on public.voice_coach_conversations to authenticated;
grant select, insert, update, delete on public.voice_coach_conversations to service_role;
grant usage, select on sequence public.voice_coach_conversations_id_seq to service_role;

alter table public.voice_coach_usage_events enable row level security;
revoke all on public.voice_coach_usage_events from public, anon, authenticated;
revoke all on sequence public.voice_coach_usage_events_id_seq from public, anon, authenticated;
grant select on public.voice_coach_usage_events to authenticated;
grant select, insert, update, delete on public.voice_coach_usage_events to service_role;
grant usage, select on sequence public.voice_coach_usage_events_id_seq to service_role;

alter table public.trading_floor_sessions enable row level security;
revoke all on public.trading_floor_sessions from public, anon, authenticated;
revoke all on sequence public.trading_floor_sessions_id_seq from public, anon, authenticated;
grant select on public.trading_floor_sessions to authenticated;
grant select, insert, update, delete on public.trading_floor_sessions to service_role;
grant usage, select on sequence public.trading_floor_sessions_id_seq to service_role;

alter table public.trading_floor_messages enable row level security;
revoke all on public.trading_floor_messages from public, anon, authenticated;
revoke all on sequence public.trading_floor_messages_id_seq from public, anon, authenticated;
grant select on public.trading_floor_messages to authenticated;
grant select, insert, update, delete on public.trading_floor_messages to service_role;
grant usage, select on sequence public.trading_floor_messages_id_seq to service_role;

alter table public.trade_ideas enable row level security;
revoke all on public.trade_ideas from public, anon, authenticated;
revoke all on sequence public.trade_ideas_id_seq from public, anon, authenticated;
grant select on public.trade_ideas to authenticated;
grant select, insert, update, delete on public.trade_ideas to service_role;
grant usage, select on sequence public.trade_ideas_id_seq to service_role;

alter table public.market_commentary enable row level security;
revoke all on public.market_commentary from public, anon, authenticated;
revoke all on sequence public.market_commentary_id_seq from public, anon, authenticated;
grant select on public.market_commentary to authenticated;
grant select, insert, update, delete on public.market_commentary to service_role;
grant usage, select on sequence public.market_commentary_id_seq to service_role;

alter table public.student_watchlists enable row level security;
revoke all on public.student_watchlists from public, anon, authenticated;
revoke all on sequence public.student_watchlists_id_seq from public, anon, authenticated;
grant select on public.student_watchlists to authenticated;
grant select, insert, update, delete on public.student_watchlists to service_role;
grant usage, select on sequence public.student_watchlists_id_seq to service_role;

alter table public.daily_bias_reports enable row level security;
revoke all on public.daily_bias_reports from public, anon, authenticated;
revoke all on sequence public.daily_bias_reports_id_seq from public, anon, authenticated;
grant select on public.daily_bias_reports to authenticated;
grant select, insert, update, delete on public.daily_bias_reports to service_role;
grant usage, select on sequence public.daily_bias_reports_id_seq to service_role;

alter table public.leaderboard_scores enable row level security;
revoke all on public.leaderboard_scores from public, anon, authenticated;
revoke all on sequence public.leaderboard_scores_id_seq from public, anon, authenticated;
grant select on public.leaderboard_scores to authenticated;
grant select, insert, update, delete on public.leaderboard_scores to service_role;
grant usage, select on sequence public.leaderboard_scores_id_seq to service_role;

-- The existing application supports an authenticated educational community.
-- Private student history remains visible only to its owner and active AFF admins.
create policy int_knowledge_read on public.ai_coach_knowledge for select to authenticated
using (active or (select public.is_aff_admin()));
create policy int_knowledge_admin on public.ai_coach_knowledge for all to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert, update, delete on public.ai_coach_knowledge to authenticated;
grant usage on sequence public.ai_coach_knowledge_id_seq to authenticated;

create policy int_owner_read on public.voice_coach_conversations for select to authenticated
using ((select auth.uid()) = student_id or (select public.is_aff_admin()));
create policy int_owner_read on public.voice_coach_usage_events for select to authenticated
using ((select auth.uid()) = student_id or (select public.is_aff_admin()));
create policy int_owner_read on public.student_watchlists for select to authenticated
using ((select auth.uid()) = student_id or (select public.is_aff_admin()));
create policy int_community_read on public.trading_floor_sessions for select to authenticated
using ((select auth.uid()) is not null);
create policy int_admin_manage on public.trading_floor_sessions for all to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert, update, delete on public.trading_floor_sessions to authenticated;
grant usage on sequence public.trading_floor_sessions_id_seq to authenticated;

create policy int_community_read on public.market_commentary for select to authenticated
using ((select auth.uid()) is not null);
create policy int_admin_manage on public.market_commentary for all to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert, update, delete on public.market_commentary to authenticated;
grant usage on sequence public.market_commentary_id_seq to authenticated;

create policy int_community_read on public.daily_bias_reports for select to authenticated
using ((select auth.uid()) is not null);
create policy int_admin_manage on public.daily_bias_reports for all to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert, update, delete on public.daily_bias_reports to authenticated;
grant usage on sequence public.daily_bias_reports_id_seq to authenticated;

create policy int_community_read on public.leaderboard_scores for select to authenticated
using ((select auth.uid()) is not null);
create policy int_admin_manage on public.leaderboard_scores for all to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert, update, delete on public.leaderboard_scores to authenticated;
grant usage on sequence public.leaderboard_scores_id_seq to authenticated;

create policy int_community_read on public.trading_floor_messages for select to authenticated
using ((select auth.uid()) is not null);
create policy int_message_insert on public.trading_floor_messages for insert to authenticated
with check ((select auth.uid()) = student_id and length(trim(body)) between 1 and 4000
  and channel in ('#market-analysis','#forex-anatomy','#economic-data','#risk-management','#civic-leadership','#general'));
create policy int_message_delete on public.trading_floor_messages for delete to authenticated
using ((select auth.uid()) = student_id or (select public.is_aff_admin()));
grant insert (student_id,student_name,channel,body), delete on public.trading_floor_messages to authenticated;
grant usage on sequence public.trading_floor_messages_id_seq to authenticated;

create policy int_idea_read on public.trade_ideas for select to authenticated
using (status='Published' or (select auth.uid())=student_id or (select public.is_aff_admin()));
create policy int_idea_insert on public.trade_ideas for insert to authenticated
with check ((select auth.uid())=student_id and status='Published' and instructor_comment is null
  and length(trim(analysis)) between 1 and 8000);
create policy int_idea_admin_update on public.trade_ideas for update to authenticated
using ((select public.is_aff_admin())) with check ((select public.is_aff_admin()));
grant insert (student_id,student_name,pair,direction,entry,stop_loss,take_profit,analysis,status), update (instructor_comment,status) on public.trade_ideas to authenticated;
grant usage on sequence public.trade_ideas_id_seq to authenticated;

create policy int_watchlist_insert on public.student_watchlists for insert to authenticated
with check ((select auth.uid())=student_id);
create policy int_watchlist_update on public.student_watchlists for update to authenticated
using ((select auth.uid())=student_id) with check ((select auth.uid())=student_id);
grant insert (student_id,student_name,student_email,watchlist,notes,daily_plan,updated_at), 
update (student_id,student_name,student_email,watchlist,notes,daily_plan,updated_at) on public.student_watchlists to authenticated;
grant usage on sequence public.student_watchlists_id_seq to authenticated;

create index int_voice_student_time on public.voice_coach_conversations(student_id,created_at desc,id desc);
create index int_voice_usage_student_time on public.voice_coach_usage_events(student_id,created_at desc);
create index int_knowledge_active_time on public.ai_coach_knowledge(created_at desc) where active;
create index int_messages_time on public.trading_floor_messages(created_at desc);
create index int_messages_student on public.trading_floor_messages(student_id);
create index int_ideas_time on public.trade_ideas(created_at desc);
create index int_ideas_student on public.trade_ideas(student_id);
create index int_sessions_time on public.trading_floor_sessions(created_at desc);
create index int_bias_time on public.daily_bias_reports(created_at desc);
create index int_commentary_time on public.market_commentary(published_at desc);
create index int_leaderboard_score on public.leaderboard_scores(total_score desc);
create index int_leaderboard_student on public.leaderboard_scores(student_id);

-- Old records stay byte-for-byte unchanged for existing columns.
-- New records have no invented grade; instructor requests are not completed reviews.
alter table public.chart_analyst_reports
  add column analysis_status text not null default 'legacy_unverified'
    check (analysis_status in ('legacy_unverified','checklist_only')),
  alter column overall_grade drop not null,
  alter column overall_grade drop default,
  alter column risk_rating set default 'Not assessed';
alter table public.chart_analyst_reports add constraint int_chart_checklist_integrity
  check (analysis_status <> 'checklist_only' or (overall_grade is null and risk_rating='Not assessed'));

-- Contain broad observed production grants, including TRUNCATE, MAINTAIN
-- and sequence manipulation. Restore only authenticated RLS SELECT.
revoke all on public.chart_analyst_reports, public.chart_analyst_usage_events from public, anon, authenticated;
revoke all on sequence public.chart_analyst_reports_id_seq, public.chart_analyst_usage_events_id_seq from public, anon, authenticated;
grant select on public.chart_analyst_reports, public.chart_analyst_usage_events to authenticated;
grant select, insert on public.chart_analyst_reports, public.chart_analyst_usage_events to service_role;
grant usage on sequence public.chart_analyst_reports_id_seq, public.chart_analyst_usage_events_id_seq to service_role;

-- Preserve the established owner/admin SELECT policies; remove obsolete write policies.
drop policy "Students can insert own chart analyst reports" on public.chart_analyst_reports;
drop policy "Admin can manage chart analyst reports" on public.chart_analyst_reports;
drop policy "Students can insert own chart analyst usage" on public.chart_analyst_usage_events;
drop policy "Admin can manage chart analyst usage" on public.chart_analyst_usage_events;

-- Server-only invoker RPCs make each exchange/report and its usage row atomic.
create function public.aff_int_save_voice_exchange(p_student uuid,p_mode text,p_prompt text,p_answer text,p_topic text,p_recommendations jsonb,p_source text,p_seconds integer)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_student is null or p_source is null or p_source not in ('typed','microphone')
    or p_seconds is null or p_seconds not between 0 and 900 or (p_source='typed' and p_seconds<>0)
    or p_mode is null or p_prompt is null or p_answer is null
    or length(trim(p_prompt)) not between 1 and 4000 or length(trim(p_answer)) not between 1 and 50000 then
    raise exception 'Invalid voice exchange';
  end if;
  insert into public.voice_coach_conversations(student_id,coach_mode,role,transcript,audio_duration_seconds,source)
  values(p_student,p_mode,'student',p_prompt,p_seconds,p_source);
  insert into public.voice_coach_conversations(student_id,coach_mode,role,transcript,topic,recommendations,source)
  values(p_student,p_mode,'assistant',p_answer,p_topic,p_recommendations,'tts');
  insert into public.voice_coach_usage_events(student_id,coach_mode,prompt_characters,response_characters,audio_duration_seconds)
  values(p_student,p_mode,length(p_prompt),length(p_answer),p_seconds);
end;
$$;
revoke all on function public.aff_int_save_voice_exchange(uuid,text,text,text,text,jsonb,text,integer) from public,anon,authenticated;
grant execute on function public.aff_int_save_voice_exchange(uuid,text,text,text,text,jsonb,text,integer) to service_role;

create function public.aff_int_save_chart_checklist(p_student uuid,p_file_name text,p_file_type text,p_file_size bigint,p_path text,p_platform text,p_notes text,p_review_requested boolean,p_summary text,p_sections jsonb)
returns public.chart_analyst_reports language plpgsql security invoker set search_path = '' as $$
declare result public.chart_analyst_reports%rowtype;
begin
  if p_student is null or p_path is null or split_part(p_path,'/',1) <> p_student::text
    or p_file_name is null or length(trim(p_file_name)) not between 1 and 255
    or p_file_size is null or p_file_size not between 1 and 20971520
    or p_sections is null or jsonb_typeof(p_sections) <> 'array' then
    raise exception 'Invalid chart checklist';
  end if;
  insert into public.chart_analyst_reports(student_id,file_name,file_type,file_size,storage_path,platform,student_notes,
    dr_moricette_review_mode,summary,overall_grade,risk_rating,sections,analysis_status)
  values(p_student,p_file_name,p_file_type,p_file_size,p_path,p_platform,p_notes,p_review_requested,p_summary,null,'Not assessed',p_sections,'checklist_only')
  returning * into result;
  insert into public.chart_analyst_usage_events(student_id,report_id,platform,file_type,review_mode)
  values(p_student,result.id,p_platform,p_file_type,p_review_requested);
  return result;
end;
$$;
revoke all on function public.aff_int_save_chart_checklist(uuid,text,text,bigint,text,text,text,boolean,text,jsonb) from public,anon,authenticated;
grant execute on function public.aff_int_save_chart_checklist(uuid,text,text,bigint,text,text,text,boolean,text,jsonb) to service_role;

-- An instructor publication is now a single transaction, under the existing admin policy.
create function public.aff_int_publish_floor(p_title text,p_session text,p_lesson text,p_notes text,p_bias text,p_setup text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_aff_admin() then raise exception 'AFF administrator required' using errcode='42501'; end if;
  insert into public.trading_floor_sessions(title,session_name,lesson_announcement,session_notes,trade_setup)
  values(p_title,p_session,p_lesson,p_notes,p_setup);
  insert into public.daily_bias_reports(session_name,bias_title,bias_body,trade_setup)
  values(p_session,p_title,p_bias,p_setup);
  insert into public.market_commentary(title,body,priority)
  values(p_title,coalesce(nullif(p_notes,''),p_bias,''),'High');
end;
$$;
revoke all on function public.aff_int_publish_floor(text,text,text,text,text,text) from public,anon;
grant execute on function public.aff_int_publish_floor(text,text,text,text,text,text) to authenticated;

-- No seeds, no changes to chart Storage, certification, payments or unrelated tables.
notify pgrst, 'reload schema';
commit;
