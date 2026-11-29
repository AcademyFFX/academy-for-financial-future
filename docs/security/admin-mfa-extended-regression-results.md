# SEC-412-B5 — Extended regression evidence

Executed locally using Node v22.16.0 and installed TypeScript. Updated local source copies verified by git hash-object against GitHub:
- lib/admin-status.ts: 34916e7876ea8f0ed345d2fb44874b5a7fb5a600
- scripts/admin-mfa-tests.mjs: 778198296cf2aada2783a72fa77a4a6e4767496a

Commands: `node scripts/admin-mfa-tests.mjs`; `tsc --noEmit --strict --target es2022 lib/admin-status.ts`.

Observed results: 25/25 mocked policy cases passed; strict standalone typecheck exited 0. Original 18 plus duplicate rows (mock lookup error), provider throws, lookup throws, session throws, token validation throws, no admin row, revoked token rejected by provider. Denied cases assert null adminRow, blank matchedEmail and matchedUserId, false mfaVerified.

Acceptance: mocked authorization regression PASS; production NO-GO. No live MFA, actual duplicate-row query, immediate revocation, full application build, API or RLS testing. Duplicate and revocation mocks repeat generic error paths. No production changes or additional expense. Preserve automatic certification disabled.
