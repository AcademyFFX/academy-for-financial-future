-- Review candidate only. Do not apply before explicit approval and isolated testing.
BEGIN;
CREATE TABLE public.aff_certificate_rate_windows (
  client_key text NOT NULL CHECK (client_key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits BETWEEN 1 AND 10),
  PRIMARY KEY (client_key, window_start)
);
ALTER TABLE public.aff_certificate_rate_windows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aff_certificate_rate_windows FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.aff_certificate_rate_windows TO service_role;
CREATE INDEX aff_certificate_rate_windows_expiry_idx ON public.aff_certificate_rate_windows(window_start);
CREATE FUNCTION public.aff_consume_certificate_verification(p_client_key text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  bucket timestamptz := date_trunc('minute', statement_timestamp());
  accepted integer;
BEGIN
  IF p_client_key IS NULL OR p_client_key !~ '^[0-9a-f]{64}$' THEN
    RETURN false;
  END IF;
  INSERT INTO public.aff_certificate_rate_windows AS w (client_key, window_start, hits)
  VALUES (p_client_key, bucket, 1)
  ON CONFLICT (client_key, window_start) DO UPDATE SET hits = w.hits + 1
    WHERE w.hits < 10
  RETURNING hits INTO accepted;
  RETURN accepted IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.aff_consume_certificate_verification(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aff_consume_certificate_verification(text) TO service_role;
COMMIT;
-- Before activation: schedule bounded cleanup of windows older than 24 hours,
-- verify trusted proxy IP handling and server-only HMAC key, and test concurrent
-- requests, grants, RLS, failure behavior and distributed enumeration controls.
-- Rollback (only after disabling dependent endpoint):
-- DROP FUNCTION public.aff_consume_certificate_verification(text);
-- DROP TABLE public.aff_certificate_rate_windows;
