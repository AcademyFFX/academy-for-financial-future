# AFF-INT-005E — Read-only schema preflight and release hold

This is a non-deploying branch preparation step. The query is entirely read-only and emits named boolean checks; it does not inspect student contents, download private files, change the database, or grant deployment authorization.

## Schema preflight

Before either candidate is applied, run `production-preflight-005e.sql` in the verified AFF production project only, or in the existing synthetic fixture. Expect 16 rows, all true. A missing table, missing role, exception, unexpected type, unexpected owner-read policy, name collision or already applied candidate is a STOP condition. The query covers 50 reserved table, index and sequence names and three RPC signatures, known legacy columns/policies, required roles and helper, existing chart sequences and RLS, and the established private chart bucket/read policy. It is not a complete security audit, a proof of backup or a substitute for role tests. Re-run immediately before any separately authorized migration. Do not run it against Civic Staging.

The connected production query on 2026-12-21 returned 16 true checks; this was read-only and valid for that observed snapshot, not future release authorization.

## Release decision record

All of these conditions remain mandatory:
- [ ] Confirm an actual recoverable and recent encrypted production backup on the owner's controlled machine; verify decryption, checksums, actual data and isolated restoration. Backup keys, connection strings and production archives must never enter Git or chat.
- [ ] Verify private chart Storage object bytes separately. Database metadata alone is insufficient; verify secure download and private restored-object mapping. Provider database backups do not include Storage object bytes (https://supabase.com/docs/guides/platform/backups).
- [ ] Inspect intended Vercel deployment environment and canonical origin without printing secret values; confirm guard against deployment from development branch.
- [ ] Approve designated test identities and evidence retention/removal, reviewer retention, and human oversight. Do not use real student records as test fixtures.
- [ ] Verify authenticated real environment, microphone and private signed chart delivery in a permitted testing environment. Simulated market data must be explicitly labeled; no live-data claims unless an approved, verified feed is integrated.
- [ ] Approve explicit production migration/deployment window, documented rollback/recovery decision and any costs. No paid services, Stripe activation, automatic certification, or Civic Staging activity.

## Controlled release order, only after approval

1. Freeze candidate Git SHA and exact SQL files; confirm the two successful isolated workflow jobs and the approved recovery package. Obtain explicit authorization for the specific target and change window.
2. Reconfirm current production baseline counts, candidate preflight, private bucket and current production deployment. Stop if anything changes unexpectedly.
3. Plan controlled access/maintenance with the owner to avoid incompatible in-flight requests during schema/application transition. Run the two independently transactional candidate SQL files only in the authorized order and environment, verify before the app rollout. No automatic merge or deployment.
4. Verify new schema, exact existing-record preservation and authorization. Deploy only the verified application candidate after explicit authorization and test designated identities.
5. If either migration, environment or post-deployment check fails, stop immediately; do not retry blindly, disable new exposure, and identify the actual transaction/app state. Prefer a reviewed forward repair or approved recovery strategy. A code rollback alone does not undo a database migration. Do not drop candidate data, restore over production, or modify Civic Staging without a separate approved and verified recovery plan.
