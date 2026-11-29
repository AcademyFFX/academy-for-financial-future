# SEC-412-A Application integration audit
Status: partial source audit; NO-GO for production.
## Inspected branch sources
- package.json: a8bad24976dc9c32ee9e7874e23070bbbd42372c
- middleware.ts: fe316b4c2ceaee84a968eef2736148fce47f822e
- lib/admin-server.ts: 3d7ea18312986a0f7637ea77971e70459846c858
- app/api/auth/admin-status/route.ts: 7770484842a2eb1134921c71770294e5d4ae9bef
- app/api/admin/student-directory/route.ts: 6063bdb9ff4defef2f96b5b261d6d64121450383
- lib/supabase.ts: 50ec6a72f02b7bf7862ee07fa2d2acf1fdd51a6a
## Verified findings
1. Middleware matcher excludes API routes; each sensitive handler needs independent authorization.
2. MFA-eligible AAL1 users redirect to challenge even if no factor exists; enrollment route is accessible explicitly. Test first-time enrollment and cookie propagation on redirects.
3. resolveAffUserRole maps any identified unauthorized user to student, including MFA-pending administrators. Audit consumers before changing contract.
4. Student directory checks authorized and same user before service-role client creation; preserve. Replace select(*) and schema diagnostics with explicit projection; add no-store response headers.
5. Browser createClient export exists. MFA page imports are compatible by name, not yet compiled.
6. package.json has role-access and chart tests but no MFA test command; wire and execute after dependency installation.
## Discovery blocker
Default-branch code search returned no results for student_memberships, stripe, getPublicUrl, issue_aff_certificate, homework_submissions, student_applications. This does not establish absence. Obtain repository tree or local checkout before claiming complete API inventory.
## Release dependencies
Inventory registration/profile, checkout/webhook, grading/certification, media and all service-role call sites. Verify actual payment provider rather than assume Stripe. Implement and test before database containment changes. Capture original policies/ACLs and test recovery. No production changes, automatic certification remains disabled, no paid services.
