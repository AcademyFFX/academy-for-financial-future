# AFF-FXA-027 — Release gates
Status: HOLD security deployment. Synthetic runtime suite 49001306232 passed; production issuer was stubbed.
## Required integration
- Server-owned exam sessions with expiry, immutable question/weight snapshots and unique submission token.
- Review only server-created attempts; preserve historical attempts without treating them as trusted.
- Explicit administrator approval transaction with authenticated reviewer identity and audit record; validate real issuer and all eligibility checks.
- Revoke direct student writes and audit inherited grants, legacy issuance paths, views and RPCs.
- Coordinate client and database release; verify admin lesson editing and student navigation.
- Capture exact existing grants, policies and function definitions before migration; test rollback on disposable database. Never delete academic records.
## Independent instructional release
Forex Anatomy has 24 draft chapters and certification eligibility disabled at last audit. Instructional publication may be evaluated separately from global certification changes, subject to fresh content, enrollment, asset confidentiality and Marketplace checks and explicit publication approval. Do not expose exam materials or enable certification.
## Constraints
No additional paid hosting before launch authorization. Use disposable CI infrastructure within existing allowance. Civic Staging untouched. PR 20 remains draft. No production migration or publication authorized by this document.
