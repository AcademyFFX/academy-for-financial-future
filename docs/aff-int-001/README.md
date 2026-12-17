# AFF-INT-001 — Intelligence Infrastructure Restoration and Integrity

**Status:** development candidate only; production changes not authorized. Do not merge, deploy, or execute the SQL until the next approval and isolated integration testing. Vercel auto-deployment is disabled for `dev/aff-int-001-integrity` only.

## Production baseline (2026-12-16, read-only)
- 88 courses, 126 lessons, 3 students; 1 original chart report and 1 usage event.
- Chart upload bucket private; retain all objects and historical records.
- Ten missing core tables: ai_coach_knowledge, voice_coach_conversations, voice_coach_usage_events, trading_floor_sessions, trading_floor_messages, trade_ideas, market_commentary, student_watchlists, daily_bias_reports, leaderboard_scores.
- Missing linked TV and simulator tables are dependencies, not restored here; missing text coach history is also out of scope.
- Existing public.is_aff_admin() verifies active AFF administrator records.

## Candidate
- SQL stored here deliberately outside automatic migration directory. Does not seed records. Transaction creates ten tables, row-level security, narrow grants and indexes; fails if new-table assumptions no longer hold. Preserves existing chart values; labels legacy grades unverified, allows null grade for new checklists, blocks direct forged report writes. Existing private bucket is not changed.
- Voice route validates user, then service-role-only invoker RPC atomically persists student/assistant exchange and analytics. Browser speech recognition deduplicates accumulated results; no audio retained by AFF. Rules-based guidance, no paid generative model. Provider-side browser speech processing may apply.
- Chart route verifies user-owned private upload with an authorized signed URL. File evidence is NOT visually analyzed. Checklist-only report with no grade, risk or completed review claim. Legacy scores retained in database but withheld in UI. No paid vision requests; review request recorded but review-completion workflow is a later phase.
- Trading Floor removes misleading live direction and event scheduling; UTC sessions reference-only. Distinguishes unavailable sources from empty results; instructor publication uses a single invoker transaction. Shared community posts remain visible to authenticated users; watchlists and voice transcripts owner/admin only. Names are user-supplied display names, not identity verification. Enrollment-specific access, moderation, realtime and verified data feeds are later work.
- Executive and AI Center dashboards no longer report synthetic chart grade or floor AI usage as verified. Counts are loaded sample sizes (existing query limits); total-count pagination remains a follow-up.

## Release gates
1. Review all SQL and code; run full Next.js typecheck/build and existing chart visibility + role-access regression tests. Run local Postgres/Supabase sandbox seeded with **synthetic** users only. Never use Civic Staging.
2. Verify anonymous and unauthorized cross-user access denied; non-admin cannot publish instructor updates or forge voice/grade usage/assistant records; own watchlist write and signed private chart read pass; admin reads and publishes; student cannot set instructor_comment. Check all privileges and RLS with database advisors.
3. Verify rollback atomicity for deliberate write failures (one exchange = two messages + one usage event, one chart checklist = one report + one usage, one instructor publication = three records; no partial commits). Test reload, typed and microphone inputs, edge cases, file size and unauthorized paths, malformed records, unavailable/zero metrics. Check browser compatibility and latest history ordering.
4. Run fresh production read-only preflight, schema/ACL/storage checks, record/asset hashes, confirm API service-role env is server-only; confirm costs and release window. Obtain explicit production approval before applying any SQL. Coordinate database and app rollout; old route will fail closed after revoking client chart writes; no automatic publication or deployment. Keep automatic certification and Stripe disabled. Never restore Civic Staging.
5. Back up data and ACLs; use a reviewed forward repair for rollback if student records have been created, never drop populated tables. Verify counts and preservation before enabling features; inspect security advisors and student/admin role behavior, chart storage private. Do not claim live operation until verified.

## Scope limitations
No automated visual AI, real-time market feed, instructor completion workflow, real trading execution, paid API, new hosting service or certification changes. The historical score is not re-graded. Current chart storage verification checks ownership/existence, not actual chart pixels or content authenticity. Full build and database integration require an isolated environment.

## AFF-INT-001A isolated validation
The branch-only workflow uses a standard GitHub-hosted runner, a temporary PostgreSQL service, synthetic accounts, and loopback-only application settings; no production or staging credentials are supplied. It exercises real PostgreSQL role/policy behavior and transaction rollback using the checked-in candidate and historical chart/role migrations. It also runs the application build and existing regressions. This is not a hosted Supabase API, audio, or browser end-to-end test. No deployment is authorized. Community display names do not default to a student's email address.

## AFF-INT-001B production-parity hardening
Read-only production inspection found PostgreSQL 17 and broad historical default grants for browser roles, including sequence access. This revision mirrors those default grants in the ephemeral fixture, tests on PostgreSQL 17, removes all browser-role grants from chart tables and sequences, then restores only authenticated RLS SELECT. Former chart write policies are removed. Server-only invoker RPCs remain the exclusive student-facing write path. Typed exchanges cannot claim transcription duration. Lock and statement timeouts abort stalled SQL. Review RELEASE-RUNBOOK.md and obtain explicit approval before production.
