# AFF-INT-005D — Readiness and intelligence-interface stability

**Isolated candidate only.** The production branch and production Supabase remain unchanged; the Civic Staging project is excluded. Certification and Stripe activation are prohibited, as are additional hosting charges or paid services.

## Interface compatibility
- Initialize bounded learning topics/stages from Next request search parameters without a mount-time state cascade. Explicit navigation to another allowlisted topic resets the topic workspace, not persisted academic records. Local drafts remain local; nothing is implicitly submitted.
- Derive static browser speech capability via a server-safe external snapshot. Capability detection neither requests microphone permission nor guarantees transcription quality.
- Initial network refreshes use a cancelable scheduled task with a disposed-mount guard. Explicit refresh enters the loading state in the handler. This avoids duplicate abandoned mount work and stale initial results; it is not a claim that all SDK requests are cancelable.
- Attach the local chart blob URL directly to its image element; release the URL on removal/replacement. The selected file and marker draft remain browser-local until a deliberate submission.
- Keep all React and Next lint rules enabled. The strict intelligence-interface lint job covers the five learning pages and three shared interface components; the broader repository has existing lint debt and is not declared clean.
- Extend real Chromium fixture coverage to the selected topic through the hub, Voice Coach, chart preview, Trading Floor and evidence handoff. Confirm local chart URL disposal, reset evidence on file replacement and no implicit journal write. Existing anonymous, owner/reviewer and recovery coverage remains intact.

## Production release gates (all must be satisfied before any production write)
1. **Verified recovery:** recover the Mac's existing encrypted backup and separately held key. Confirm recency, completeness, counts and checksums; restore privately into an isolated local database. A synthetic recovery test does not certify this production backup. Supabase database backup omits Storage object bytes (https://supabase.com/docs/guides/platform/backups). Export private chart object(s) separately, preserve mappings and checksums, and validate restoration. Never put student data, passwords, storage signatures or backup keys into Git, shared cloud artifacts, chats or public logs.
2. **Production credentials and config:** inspect existing deployment environment presence (not secret values), canonical origin and actual production build configuration with authorized access. No new billing or environment changes. Recheck schema and legacy preservation immediately before any eventual rollout.
3. **Designated test accounts:** explicitly authorize a real test student and instructor identity, private evidence intake/authorized review and own-record visibility on the intended environment. No real student records are copied or used. Verify actual microphone and browser speech behavior, signed chart retrieval, and fallbacks. Confirm the verified market-data feed before claiming live prices; simulation stays labeled.
4. **Governance:** founder approves academic-evidence retention, removal and reviewer-attribution process. No automatic grading, certification, payments, or live trading.
5. **Release authorization:** obtain affirmative authorization for a specific production migration, deployment and rollback window after preceding gates pass. Keep dev branch non-deploying until release authorization; do not merge main or run existing migrations in production during readiness work.

The connected SQL tool supports metadata/checks, not native archive or private asset download. If the dashboard requires sign-in, do not reset credentials, enable billing or initiate provider restore. A production recovery drill must not restore over production or Civic Staging.
