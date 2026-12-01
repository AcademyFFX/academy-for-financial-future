-- AFF-SEC-412-C6-B: read-only structural verification after candidate installation.
-- Run ONLY in an authorized isolated test database. No student data returned.
BEGIN TRANSACTION READ ONLY;
WITH checks AS (
 SELECT 'students_rls_enabled' AS check_name, COALESCE((SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.students')),false) AS passed
 UNION ALL SELECT 'unique_identity_index', EXISTS (SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE i.indrelid=to_regclass('public.students') AND c.relname='aff_students_auth_user_unique' AND i.indisunique AND i.indisvalid AND pg_get_indexdef(i.indexrelid) LIKE '%(auth_user_id)%' AND pg_get_expr(i.indpred,i.indrelid)='(auth_user_id IS NOT NULL)')
 UNION ALL SELECT 'no_duplicate_linked_identity', NOT EXISTS (SELECT 1 FROM public.students WHERE auth_user_id IS NOT NULL GROUP BY auth_user_id HAVING count(*)>1)
 UNION ALL SELECT 'legacy_student_update_policy_removed', NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='students' AND policyname='Students can update own profile photo in students')
 UNION ALL SELECT 'admin_policy_present', EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='students' AND policyname='AFF admins can manage student accounts' AND cmd='ALL')
 UNION ALL SELECT 'anon_no_effective_column_update', NOT has_any_column_privilege('anon','public.students','UPDATE')
 UNION ALL SELECT 'no_dangerous_table_grants', NOT EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name) CROSS JOIN unnest(ARRAY['TRUNCATE','TRIGGER','REFERENCES']) p(priv) WHERE has_table_privilege(r.role_name,'public.students',p.priv))
 UNION ALL SELECT 'no_effective_column_references', NOT EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name) WHERE has_any_column_privilege(r.role_name,'public.students','REFERENCES'))
 UNION ALL SELECT 'rpc_exists_and_restricted_'||f.signature, COALESCE(to_regprocedure(f.signature) IS NOT NULL AND NOT has_function_privilege('anon',to_regprocedure(f.signature),'EXECUTE') AND NOT has_function_privilege('authenticated',to_regprocedure(f.signature),'EXECUTE') AND has_function_privilege('service_role',to_regprocedure(f.signature),'EXECUTE') AND EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure(f.signature) AND NOT p.prosecdef),false)
 FROM (VALUES ('public.aff_student_photo_metadata(text,text,uuid)'),('public.aff_update_student_profile(uuid,jsonb,text)')) f(signature)
)
SELECT check_name, CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END AS result FROM checks ORDER BY check_name;
-- Inventory for human review: permissive policies may combine with OR.
SELECT policyname,cmd,roles,permissive,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='students' ORDER BY policyname;
SELECT count(*) FILTER (WHERE auth_user_id IS NULL) AS unlinked_student_count FROM public.students;
ROLLBACK;
-- Structural PASS is not release approval. Behavioral tests with disposable
-- identities must prove cross-account denial, admin compatibility, RPC allowlist,
-- registration safety, photo metadata and mutation handling, and rollback.
