\set ON_ERROR_STOP on
do $$ begin
  if current_database() <> 'aff_int_sandbox' then raise exception 'Sandbox database required'; end if;
end $$;
create function aff_test.ok(assertion boolean,label text) returns void language plpgsql as $$
begin
  if assertion is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %',label;
end $$;
create function aff_test.refused(statement text,expected text,label text) returns void language plpgsql security invoker as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected then raise exception 'FAIL: % (unexpected SQLSTATE %: %)',label,sqlstate,sqlerrm; end if;
    raise notice 'PASS: %',label; return;
  end;
  raise exception 'FAIL: % (statement unexpectedly succeeded)',label;
end $$;
grant usage on schema aff_test to anon,authenticated,service_role;
grant execute on function aff_test.ok(boolean,text),aff_test.refused(text,text,text) to anon,authenticated,service_role;

select aff_test.ok((select count(*)=10 from pg_tables where schemaname='public' and rowsecurity and tablename in
('ai_coach_knowledge','voice_coach_conversations','voice_coach_usage_events','trading_floor_sessions','trading_floor_messages','trade_ideas','market_commentary','student_watchlists','daily_bias_reports','leaderboard_scores')), 'ten restored tables have RLS');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports where analysis_status='legacy_unverified' and overall_grade=84), 'legacy score retained and marked unverified');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports r join aff_test.baseline b on to_jsonb(r)-'analysis_status'=b.record), 'legacy report unchanged across all original columns');
select aff_test.ok((select count(*)=1 from public.chart_analyst_usage_events r join aff_test.usage_baseline b on to_jsonb(r)=b.record), 'legacy usage preserved');
select aff_test.ok((select count(*)=2 from storage.objects r join aff_test.objects_baseline b on to_jsonb(r)=b.record), 'all private object metadata preserved');
select aff_test.ok((select not public from storage.buckets where id='chart-analyst-uploads'),'chart bucket remains private');
select aff_test.ok((select count(*)=0 from public.leaderboard_scores),'no fabricated leaderboard');
select aff_test.ok((select count(*)=0 from public.trading_floor_sessions),'no fabricated session');
select aff_test.ok((select count(*)=0 from public.market_commentary),'no fabricated commentary');
select aff_test.ok(current_setting('server_version_num')::int between 170000 and 179999,'production PostgreSQL major-version parity');
select aff_test.ok(not exists (
  select 1 from unnest(array['anon','authenticated']) as r(role_name)
  cross join unnest(array['public.chart_analyst_reports','public.chart_analyst_usage_events']) as t(table_name)
  cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) as p(privilege)
  where has_table_privilege(r.role_name,t.table_name,p.privilege)
),'no browser-role chart mutation or maintenance privilege');
select aff_test.ok(not exists (
  select 1 from unnest(array['anon','authenticated']) as r(role_name)
  cross join unnest(array['public.chart_analyst_reports_id_seq','public.chart_analyst_usage_events_id_seq']) as s(sequence_name)
  cross join unnest(array['USAGE','SELECT','UPDATE']) as p(privilege)
  where has_sequence_privilege(r.role_name,s.sequence_name,p.privilege)
),'no browser-role chart sequence privileges');
select aff_test.ok(not exists (
  select 1 from pg_policies where schemaname='public'
  and tablename in ('chart_analyst_reports','chart_analyst_usage_events') and cmd <> 'SELECT'
),'legacy exposed chart write policies removed');
select aff_test.ok(not has_table_privilege('anon','public.chart_analyst_reports','SELECT')
  and has_table_privilege('authenticated','public.chart_analyst_reports','SELECT'),'anonymous denied and authenticated RLS read retained');
select aff_test.ok(not has_table_privilege('anon','public.ai_coach_knowledge','SELECT')
  and not has_table_privilege('authenticated','public.voice_coach_conversations','TRUNCATE'),'restored-table default grants contained');

set role anon;
select aff_test.refused('select * from public.voice_coach_conversations','42501','anonymous voice history denied');
select aff_test.refused('select * from public.student_watchlists','42501','anonymous watchlist denied');
select aff_test.refused('select * from public.trade_ideas','42501','anonymous trading floor denied');
select aff_test.refused('select * from public.chart_analyst_reports','42501','anonymous chart reports denied');
reset role;

-- Test the actual invoker RPC with server role and verify atomic counts.
set role service_role;
select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000001','Forex Instructor Mode','Explain structure','Educational response','structure','[]','typed',0);
select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000002','Forex Instructor Mode','Explain liquidity','Educational response','liquidity','[]','microphone',15);
select aff_test.ok((select count(*)=4 from public.voice_coach_conversations),'two exchanges save four messages');
select aff_test.ok((select count(*)=2 from public.voice_coach_usage_events),'two exchanges save two usage records');
select aff_test.refused($q$select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000001','Forex Instructor Mode','prompt','answer','topic','[]','typed',15)$q$,'P0001','typed exchanges cannot claim transcription duration');
select aff_test.refused($q$select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000001','Forex Instructor Mode','prompt','answer','topic','[]','microphone',null)$q$,'P0001','missing transcription duration rejected');
select public.aff_int_save_chart_checklist('00000000-0000-4000-8000-000000000002','submission.png','image/png',123,
'00000000-0000-4000-8000-000000000002/submission.png','TradingView',null,true,'Checklist only','[]');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports where analysis_status='checklist_only' and overall_grade is null and risk_rating='Not assessed' and dr_moricette_review_mode), 'checklist has no fabricated grade or risk, review request recorded');
select aff_test.ok((select count(*)=2 from public.chart_analyst_usage_events),'one checklist saves exactly one additional usage event');
select aff_test.refused($q$select public.aff_int_save_chart_checklist('00000000-0000-4000-8000-000000000002','foreign.png','image/png',123,'00000000-0000-4000-8000-000000000001/legacy.png','TradingView',null,false,'Checklist','[]')$q$,'P0001','server rejects cross-user chart path');
reset role;

-- Force the LAST write of each multi-record RPC to fail, then verify all earlier writes rolled back.
alter table public.voice_coach_usage_events add check (prompt_characters <> length('force usage failure'));
alter table public.chart_analyst_usage_events add check (file_type <> 'force-failure');
alter table public.market_commentary add check (title <> 'Force floor failure');
set role service_role;
select aff_test.refused($q$select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000001','Forex Instructor Mode','force usage failure','Response','topic','[]','typed',0)$q$,'23514','voice final-write failure');
select aff_test.ok((select count(*)=4 from public.voice_coach_conversations) and (select count(*)=2 from public.voice_coach_usage_events),'voice exchange rolls back completely');
select aff_test.refused($q$select public.aff_int_save_chart_checklist('00000000-0000-4000-8000-000000000002','submission.png','force-failure',123,'00000000-0000-4000-8000-000000000002/submission.png','TradingView',null,false,'Checklist','[]')$q$,'23514','chart final-write failure');
select aff_test.ok((select count(*)=2 from public.chart_analyst_reports) and (select count(*)=2 from public.chart_analyst_usage_events),'chart report rolls back completely');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select aff_test.ok((select count(*)=2 from public.voice_coach_conversations),'student A sees only own two voice rows');
select aff_test.ok((select count(*)=1 from public.voice_coach_usage_events),'student A sees own usage only');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports),'student A sees only own chart report');
select aff_test.ok((select count(*)=1 from storage.objects),'student A sees only own private chart object');
select aff_test.refused($q$insert into public.voice_coach_conversations(student_id,role,transcript) values ('00000000-0000-4000-8000-000000000001','assistant','forged')$q$,'42501','student cannot forge assistant response');
select aff_test.refused($q$insert into public.voice_coach_usage_events(student_id) values ('00000000-0000-4000-8000-000000000001')$q$,'42501','student cannot forge voice usage');
select aff_test.refused($q$select public.aff_int_save_voice_exchange('00000000-0000-4000-8000-000000000001','Forex Instructor Mode','prompt','answer','topic','[]','typed',0)$q$,'42501','student cannot invoke privileged voice RPC');
select aff_test.refused($q$select public.aff_int_save_chart_checklist('00000000-0000-4000-8000-000000000001','legacy.png','image/png',123,'00000000-0000-4000-8000-000000000001/legacy.png','TradingView',null,false,'Checklist','[]')$q$,'42501','student cannot invoke privileged chart RPC');
select aff_test.refused($q$update public.chart_analyst_reports set overall_grade=100$q$,'42501','student cannot alter legacy grade');
select aff_test.refused('truncate public.chart_analyst_usage_events','42501','student cannot truncate chart usage');
select aff_test.refused($q$select nextval('public.chart_analyst_reports_id_seq')$q$,'42501','student cannot advance private chart sequence');
select aff_test.refused($q$insert into public.chart_analyst_usage_events(student_id) values('00000000-0000-4000-8000-000000000001')$q$,'42501','student cannot forge chart usage');
select aff_test.refused($q$select public.aff_int_publish_floor('Unauthorized','London','','','','')$q$,'42501','student cannot publish instructor update');
insert into public.student_watchlists(student_id,student_name,student_email,watchlist,notes,daily_plan,updated_at)
values ('00000000-0000-4000-8000-000000000001','Student A','student-a@example.invalid','EURUSD','practice','study',now())
on conflict(student_id) do update set watchlist=excluded.watchlist;
insert into public.student_watchlists(student_id,student_name,student_email,watchlist,notes,daily_plan,updated_at)
values ('00000000-0000-4000-8000-000000000001','Student A','student-a@example.invalid','USDJPY','practice','study',now())
on conflict(student_id) do update set watchlist=excluded.watchlist;
select aff_test.ok((select watchlist='USDJPY' from public.student_watchlists),'owner watchlist upsert succeeds');
select aff_test.refused($q$insert into public.student_watchlists(student_id,watchlist) values ('00000000-0000-4000-8000-000000000002','EURUSD')$q$,'42501','student cannot insert another student watchlist');
insert into public.trading_floor_messages(student_id,student_name,channel,body)
values('00000000-0000-4000-8000-000000000001','Student A','#general','Educational practice');
select aff_test.refused($q$insert into public.trading_floor_messages(student_id,student_name,channel,body) values('00000000-0000-4000-8000-000000000002','Student B','#general','forged')$q$,'42501','student cannot impersonate another account identifier');
select aff_test.refused($q$insert into public.trading_floor_messages(student_id,student_name,channel,body) values('00000000-0000-4000-8000-000000000001','Student A','#general','')$q$,'42501','empty chat rejected');
insert into public.trade_ideas(student_id,student_name,pair,direction,entry,stop_loss,take_profit,analysis,status)
values('00000000-0000-4000-8000-000000000001','Student A','EURUSD','Watchlist','N/A','N/A','N/A','Educational practice','Published');
update public.trade_ideas set instructor_comment='Forged';
select aff_test.ok((select instructor_comment is null from public.trade_ideas),'student cannot add instructor comment');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select aff_test.ok((select count(*)=2 from public.voice_coach_conversations),'student B sees only own voice history');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports where analysis_status='checklist_only'),'student B sees own checklist, not legacy record');
select aff_test.ok((select count(*)=1 from storage.objects),'student B sees only own chart object');
select aff_test.ok((select count(*)=0 from public.student_watchlists),'student B cannot see A watchlist');
select aff_test.ok((select count(*)=1 from public.trading_floor_messages),'authenticated student may see community chat');
select aff_test.ok((select count(*)=1 from public.trade_ideas),'authenticated student may see posted practice idea');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select aff_test.ok((select count(*)=0 from public.voice_coach_conversations),'inactive admin cannot read private transcripts');
select aff_test.refused($q$select public.aff_int_publish_floor('Unauthorized','London','','','','')$q$,'42501','inactive admin cannot publish instructor update');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
select aff_test.ok((select count(*)=4 from public.voice_coach_conversations),'active admin can inspect private conversation records');
select aff_test.ok((select count(*)=2 from public.chart_analyst_reports),'active admin sees both chart reports');
select aff_test.ok((select count(*)=2 from storage.objects),'active admin may read both chart object metadata rows');
select aff_test.ok((select count(*)=1 from public.student_watchlists),'active admin can review watchlists');
update public.trade_ideas set instructor_comment='Instructor practice feedback';
select aff_test.ok((select instructor_comment='Instructor practice feedback' from public.trade_ideas),'active admin can add instructor feedback');
select public.aff_int_publish_floor('Synthetic practice session','London','lesson','notes','bias','setup');
select aff_test.ok((select count(*)=1 from public.trading_floor_sessions) and (select count(*)=1 from public.daily_bias_reports) and (select count(*)=1 from public.market_commentary),'instructor publication saves exactly three records');
select aff_test.refused($q$select public.aff_int_publish_floor('Force floor failure','London','lesson','notes','bias','setup')$q$,'23514','instructor final-write failure');
select aff_test.ok((select count(*)=1 from public.trading_floor_sessions) and (select count(*)=1 from public.daily_bias_reports) and (select count(*)=1 from public.market_commentary),'instructor publication rolls back completely');
reset role;
\echo 'AFF-INT-001A PostgreSQL role, preservation, privacy, and atomic rollback tests passed'
