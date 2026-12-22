\set ON_ERROR_STOP on
do $$ begin if current_database()<>'aff_int_sandbox' then raise exception 'Sandbox database required';end if;end $$;
select aff_test.ok((select count(*)=2 from pg_tables where schemaname='public' and rowsecurity and tablename in ('aff_int_evidence_submissions','aff_int_evidence_reviews')),'005B both evidence tables have RLS');
select aff_test.ok(not exists (
  select 1 from unnest(array['anon','authenticated','service_role']) r(role_name)
  cross join unnest(array['public.aff_int_evidence_submissions','public.aff_int_evidence_reviews']) t(table_name)
  cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p(privilege)
  where has_table_privilege(r.role_name,t.table_name,p.privilege)
),'005B no table-wide mutation/maintenance grants');
select aff_test.ok(not has_column_privilege('authenticated','public.aff_int_evidence_submissions','student_id','INSERT') and not has_column_privilege('authenticated','public.aff_int_evidence_submissions','created_at','INSERT') and not has_column_privilege('authenticated','public.aff_int_evidence_reviews','reviewer_id','INSERT') and not has_column_privilege('authenticated','public.aff_int_evidence_reviews','reviewed_at','INSERT'),'005B actor and timestamp columns not writable');
select aff_test.ok(not has_table_privilege('anon','public.aff_int_evidence_submissions','SELECT') and not has_table_privilege('anon','public.aff_int_evidence_reviews','SELECT'),'005B anonymous cannot read either table');

set role anon;
select aff_test.refused('select * from public.aff_int_evidence_submissions','42501','005B anonymous evidence read denied');
select aff_test.refused('select * from public.aff_int_evidence_reviews','42501','005B anonymous feedback read denied');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration)
values('market-structure','voice','Student A evidence','I observed one confirmed swing.','I separate the close from the wick.','More candles could change my interpretation.') returning id as a_id \gset
select aff_test.ok((select count(*)=1 and bool_and(student_id=auth.uid()) from public.aff_int_evidence_submissions),'005B owner assigned by database');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(student_id,track,stage,title,observation,reasoning,reconsideration) values('00000000-0000-4000-8000-000000000002','market-structure','chart','Forged actor','Example observation','Example reasoning','Example reconsideration')$q$,'42501','005B forged student actor denied');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration) values('invented','chart','Invalid topic','Example observation','Example reasoning','Example reconsideration')$q$,'23514','005B invalid topic rejected');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration) values('market-structure','admin','Invalid stage','Example observation','Example reasoning','Example reconsideration')$q$,'23514','005B invalid stage rejected');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration) values('market-structure','chart','Invalid evidence','short','Example reasoning','Example reconsideration')$q$,'23514','005B short evidence rejected');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration) values('market-structure','chart','Invalid evidence',repeat('x',2001),'Example reasoning','Example reconsideration')$q$,'23514','005B oversized evidence rejected');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','demonstrated','Forged instructor feedback'),'42501','005B student cannot review themselves');
select aff_test.refused('update public.aff_int_evidence_submissions set title=''Changed''','42501','005B submitted evidence immutable');
select aff_test.refused('delete from public.aff_int_evidence_submissions','42501','005B submitted evidence cannot be deleted via browser');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select aff_test.ok((select count(*)=0 from public.aff_int_evidence_submissions),'005B other student cannot read evidence');
insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration)
values('liquidity-sweep','chart','Student B evidence','Wick exceeded a prior high.','Evidence does not prove intent.','A later close may revise the conclusion.') returning id as b_id \gset
select aff_test.ok((select count(*)=1 and bool_and(student_id=auth.uid()) from public.aff_int_evidence_submissions),'005B student B sees only their own submission');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','developing','Forged peer feedback'),'42501','005B student cannot review another account');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select aff_test.ok((select count(*)=0 from public.aff_int_evidence_submissions),'005B inactive admin cannot view private evidence');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','developing','Unauthorized feedback'),'42501','005B inactive admin cannot provide feedback');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
select aff_test.ok((select count(*)=2 from public.aff_int_evidence_submissions),'005B active administrator can review submitted evidence');
insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration)
values('risk-mathematics','floor','Administrator practice','Fictional sizing assumptions.','I included modeled costs in risk.','I would recalculate if assumptions change.') returning id as admin_id \gset
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'admin_id','demonstrated','Self-approved evidence'),'42501','005B active administrator cannot self-review');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,reviewer_id,outcome,feedback) values(%L,%L,%L,%L)',:'a_id','00000000-0000-4000-8000-000000000004','developing','Forged reviewer identity'),'42501','005B reviewer identity cannot be forged');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','passed','Invalid official grade'),'23514','005B official pass outcome not supported');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','developing','short'),'23514','005B short feedback rejected');
select aff_test.refused($q$insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values('10000000-0000-4000-8000-000000000001','developing','Nonexistent evidence')$q$,'42501','005B nonexistent evidence not reviewable');
insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback)
values(:'a_id','developing','Explain which timeframe supplied the confirmed swing.');
select aff_test.ok((select count(*)=1 and bool_and(reviewer_id=auth.uid() and outcome='developing') from public.aff_int_evidence_reviews),'005B active admin feedback stored with authenticated reviewer');
select aff_test.refused(format('insert into public.aff_int_evidence_reviews(evidence_id,outcome,feedback) values(%L,%L,%L)',:'a_id','revise','Second review rejected'),'23505','005B duplicate/concurrent feedback cannot overwrite');
select aff_test.refused('update public.aff_int_evidence_reviews set feedback=''Changed feedback''','42501','005B feedback immutable');
select aff_test.refused('delete from public.aff_int_evidence_reviews','42501','005B feedback cannot be deleted via browser');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select aff_test.ok((select count(*)=0 from public.aff_int_evidence_reviews),'005B unrelated student cannot read feedback');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select aff_test.ok((select count(*)=1 and bool_and(outcome='developing') from public.aff_int_evidence_reviews),'005B owner can read saved instructor feedback');
select aff_test.ok((select count(*)=1 from public.aff_int_evidence_submissions),'005B owner sees no other submissions after review');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','',false);
select aff_test.ok((select count(*)=0 from public.aff_int_evidence_submissions),'005B authenticated role without uid sees no evidence');
select aff_test.refused($q$insert into public.aff_int_evidence_submissions(track,stage,title,observation,reasoning,reconsideration) values('market-structure','voice','Missing actor','Example observation','Example reasoning','Example reconsideration')$q$,'42501','005B missing identity cannot submit');
reset role;
select aff_test.ok((select count(*)=3 from public.aff_int_evidence_submissions) and (select count(*)=1 from public.aff_int_evidence_reviews),'005B only intended evidence and review records stored');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports r join aff_test.baseline b on to_jsonb(r)-'analysis_status'=b.record),'005B legacy chart record remains untouched');
select aff_test.ok((select count(*)=0 from public.leaderboard_scores),'005B no automatic scoring');
\echo 'AFF-INT-005B PostgreSQL evidence ownership, role containment, review attribution, immutability and legacy preservation tests passed'
