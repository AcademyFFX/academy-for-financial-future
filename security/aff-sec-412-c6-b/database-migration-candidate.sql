-- AFF-SEC-412-C6-B candidate ONLY. Do not execute before compatibility review.
BEGIN;
LOCK TABLE public.students IN SHARE ROW EXCLUSIVE MODE;
CREATE UNIQUE INDEX IF NOT EXISTS aff_students_auth_user_unique ON public.students(auth_user_id) WHERE auth_user_id IS NOT NULL;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON public.students FROM anon, authenticated, PUBLIC;
-- Direct UPDATE remains blocked for students; administrators retain existing RLS policy.
DROP POLICY IF EXISTS "Students can update own profile photo in students" ON public.students;
REVOKE UPDATE ON public.students FROM anon;
CREATE FUNCTION public.aff_student_photo_metadata(p_bucket text,p_path text,p_user_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
 SELECT jsonb_build_object('bucket_id',o.bucket_id,'name',o.name,'owner_id',o.owner_id,'owner',o.owner,'metadata',o.metadata)
 FROM storage.objects o WHERE p_bucket='student-profile-photos' AND o.bucket_id=p_bucket AND o.name=p_path
 AND split_part(o.name,'/',1)=p_user_id::text AND o.owner_id=p_user_id::text
 AND (o.owner IS NULL OR o.owner=p_user_id);
$$;
REVOKE ALL ON FUNCTION public.aff_student_photo_metadata(text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.aff_student_photo_metadata(text,text,uuid) TO service_role;
CREATE FUNCTION public.aff_update_student_profile(p_user_id uuid,p_patch jsonb,p_photo_path text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result jsonb; photo jsonb;
BEGIN
 IF p_user_id IS NULL OR p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' OR p_patch='{}'::jsonb THEN RAISE EXCEPTION 'Invalid update'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_each(p_patch) e WHERE e.key NOT IN ('phone','country','profile_photo_url') OR jsonb_typeof(e.value)<>'string') THEN RAISE EXCEPTION 'Invalid field'; END IF;
 IF p_patch ? 'phone' AND (p_patch->>'phone') !~ '^\+[1-9][0-9]{6,14}$' THEN RAISE EXCEPTION 'Invalid phone'; END IF;
 IF p_patch ? 'country' AND (p_patch->>'country') !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'Invalid country'; END IF;
 IF (p_patch ? 'profile_photo_url') <> (p_photo_path IS NOT NULL) THEN RAISE EXCEPTION 'Invalid photo'; END IF;
 IF p_photo_path IS NOT NULL THEN
  IF p_photo_path !~ ('^'||p_user_id::text||'/[A-Za-z0-9][A-Za-z0-9._-]{0,199}\.(png|jpg|jpeg|webp)$') THEN RAISE EXCEPTION 'Invalid photo path'; END IF;
  PERFORM 1 FROM storage.objects WHERE bucket_id='student-profile-photos' AND name=p_photo_path FOR SHARE;
  photo := public.aff_student_photo_metadata('student-profile-photos',p_photo_path,p_user_id);
  IF photo IS NULL OR jsonb_typeof(photo->'metadata'->'size') IS DISTINCT FROM 'number' OR COALESCE((photo->'metadata'->>'size')::numeric BETWEEN 1 AND 10485760,false)=false OR (photo->'metadata'->>'mimetype') IS DISTINCT FROM (CASE WHEN p_photo_path LIKE '%.png' THEN 'image/png' WHEN p_photo_path LIKE '%.webp' THEN 'image/webp' ELSE 'image/jpeg' END) THEN RAISE EXCEPTION 'Invalid photo metadata'; END IF;
  IF right(p_patch->>'profile_photo_url',length('/storage/v1/object/public/student-profile-photos/'||p_photo_path)) <> '/storage/v1/object/public/student-profile-photos/'||p_photo_path THEN RAISE EXCEPTION 'Invalid photo URL'; END IF;
 END IF;
 UPDATE public.students s SET phone=CASE WHEN p_patch?'phone' THEN p_patch->>'phone' ELSE s.phone END,
 country=CASE WHEN p_patch?'country' THEN p_patch->>'country' ELSE s.country END,
 profile_photo_url=CASE WHEN p_patch?'profile_photo_url' THEN p_patch->>'profile_photo_url' ELSE s.profile_photo_url END
 WHERE s.auth_user_id=p_user_id RETURNING jsonb_build_object('phone',s.phone,'country',s.country,'profile_photo_url',s.profile_photo_url) INTO STRICT result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.aff_update_student_profile(uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.aff_update_student_profile(uuid,jsonb,text) TO service_role;
-- RELEASE BLOCKERS: audit registration INSERT policies and admin authorization;
-- verify inherited grants, service role storage permissions, existing write paths,
-- trusted URL origin, country allowlist, storage mutation and legacy identities.
COMMIT;
