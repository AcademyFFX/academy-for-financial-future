-- Review only; install rate limiter first. Scheduler activation requires approval.
BEGIN;
CREATE FUNCTION public.aff_cleanup_certificate_rate_windows()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE removed integer;
BEGIN
  WITH expired AS (
    SELECT client_key, window_start FROM public.aff_certificate_rate_windows
    WHERE window_start < statement_timestamp() - interval '24 hours'
    ORDER BY window_start, client_key LIMIT 10000 FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.aff_certificate_rate_windows w USING expired e
  WHERE w.client_key=e.client_key AND w.window_start=e.window_start;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;
REVOKE ALL ON FUNCTION public.aff_cleanup_certificate_rate_windows() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aff_cleanup_certificate_rate_windows() TO service_role;
COMMIT;
-- Separate approved scheduler installation:
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('aff-certificate-counter-cleanup','17 * * * *',
--   'SELECT public.aff_cleanup_certificate_rate_windows();');
-- Monitor job results and expired backlog; 24 hours is eligibility, not a hard maximum.
-- Rollback: unschedule named job first, then drop cleanup function.
