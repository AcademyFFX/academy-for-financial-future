\set ON_ERROR_STOP on
do $$ begin if current_database()<>'aff_int_recovery' then raise exception 'Synthetic restored database required';end if;end $$;
select aff_test.ok((select count(*)=3 from public.aff_int_evidence_submissions) and (select count(*)=1 from public.aff_int_evidence_reviews),'005C recovered evidence and feedback counts');
select aff_test.ok((select count(*)=1 from public.chart_analyst_reports where analysis_status='legacy_unverified' and overall_grade=84),'005C recovered original legacy chart grade unchanged');
select aff_test.ok((select not public from storage.buckets where id='chart-analyst-uploads') and (select count(*)=2 from storage.objects),'005C recovered private chart metadata');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select aff_test.ok((select count(*)=1 from public.aff_int_evidence_submissions) and (select count(*)=1 from public.aff_int_evidence_reviews),'005C restored owner can read own evidence and feedback');
select aff_test.refused('update public.aff_int_evidence_reviews set feedback=''forged restored feedback''','42501','005C restored feedback immutable');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select aff_test.ok((select count(*)=1 from public.aff_int_evidence_submissions) and (select count(*)=0 from public.aff_int_evidence_reviews),'005C restored cross-owner privacy');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
select aff_test.ok((select count(*)=3 from public.aff_int_evidence_submissions) and (select count(*)=1 from public.aff_int_evidence_reviews),'005C restored active administrator read');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select aff_test.ok((select count(*)=0 from public.aff_int_evidence_submissions) and (select count(*)=0 from public.aff_int_evidence_reviews),'005C restored inactive administrator denied');
reset role;
set role anon;
select aff_test.refused('select * from public.aff_int_evidence_submissions','42501','005C restored anonymous privacy');
reset role;
\echo 'AFF-INT-005C synthetic restored database authorization and preservation passed'
