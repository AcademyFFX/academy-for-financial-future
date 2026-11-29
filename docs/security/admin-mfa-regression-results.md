# SEC-412-B3 — Executed regression evidence

Node v22.16.0; globally installed TypeScript linked locally. Direct GitHub checkout failed DNS. Both files reconstructed from connector source and verified with git hash-object before execution:
- lib/admin-status.ts: 27a201730fd353aa85a6a34f520af89401e787a0
- scripts/admin-mfa-tests.mjs: f84af4bd3f76b4ed495744f74f1b60b16c959b45

Commands: `node scripts/admin-mfa-tests.mjs`; `tsc --noEmit --strict --target es2022 lib/admin-status.ts`.

Output: 18/18 mocked policy cases passed. Strict standalone module typecheck exited successfully. Cases: valid, password only, missing aal, expired, wrong subject, wrong validated user, provider rejects token, missing token, malformed token, inactive, wrong role, wrong row identity, wrong email, lookup error, anonymous, session error, string active, string expiry.

Limitations: mocked provider/database, no real JWT signature verification, no live MFA, no full Next.js build, no API or RLS integration, no session revocation test. Existing tests only check denied adminRow projection when mfaEligible is true; expand coverage for other denied identities and thrown provider errors. No production changes or additional expense. NO-GO for production.
