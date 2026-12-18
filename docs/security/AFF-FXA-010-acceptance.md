# AFF-FXA-010 — Academic integrity release gates

Status: design and preflight only; not deployed.

## Required coordinated changes
- Replace browser-side certification grading with an atomic trusted submission operation. Derive student identity from authenticated session; validate enrollment, exam availability, attempt limit, question membership and response shape. Serialize attempts per student/exam. Derive scores exclusively from stored answer keys; never accept score, review status or identity from client.
- Return only safe question fields to students. Remove wildcard lesson reads and protect instructor notes with a separate authorized admin access path.
- Remove student direct INSERT/UPDATE/DELETE access to official attempts and responses; preserve read-own access and authorized administrator review. Audit all grants, policies, RPCs and legacy certificate paths.
- Require authorized academic office approval for issuance; no automatic issuance. Preserve existing certificates and verification.
- Coordinate application and database deployment; do not apply restrictive grants alone while existing clients depend on wildcard queries.

## Acceptance tests
1. Anonymous and authenticated non-admin callers cannot retrieve answer keys or instructor notes through direct API queries or RPCs.
2. Students cannot insert or alter official score, review metadata, attempt ownership or response grading.
3. Valid enrolled student can submit an exam; server derives score and stores attempt/responses atomically.
4. Reject invalid exam, unavailable exam, foreign question IDs, duplicate submissions beyond attempt limits, and unauthorized enrollment.
5. Manual-review responses enter authorized review queue; no certificate issued on submission.
6. Authorized administrator can review and explicitly approve eligible certification; unauthorized issuance fails.
7. Existing certificates, student records, lesson progress and published programs remain unchanged.
8. Student lesson navigation and media work; instructor notes unavailable to students.
9. Forex Anatomy 24 draft chapters and 18 registered assets remain unchanged until separate release.
10. Test in isolated environment, not Civic Staging; record build, role tests, migration and rollback evidence before production cutover.

## Rollback
Prepare coordinated app/database rollback and preserve data written after deployment. Do not restore insecure student grading or answer-key exposure as an unreviewed rollback. Keep issuance disabled during any incident recovery.
