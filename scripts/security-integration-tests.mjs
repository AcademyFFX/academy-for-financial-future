import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const migration = read("supabase/migrations/20261206_aff_sec_007_f_consolidated_security.sql");
const certifications = read("app/certifications/page.tsx");
const certificates = read("app/certificates/page.tsx");
const assignments = read("app/assignments/page.tsx");
const admin = read("app/admin/page.tsx");
const lesson = read("app/student-courses/[courseId]/lessons/[lessonId]/page.tsx");
const exams = read("app/exams/page.tsx");

assert.match(migration, /aff_has_active_course_enrollment/);
assert.match(migration, /revoke select on public\.lessons from authenticated/);
assert.match(migration, /get_aff_admin_lessons/);
assert.match(migration, /student_id = auth\.uid\(\)/);
assert.doesNotMatch(migration, /with check\s*\(\s*true\s*\)/i);
assert.match(migration, /set public = false/);
assert.match(migration, /storage\.foldername\(name\)/);

assert.match(migration, /get_aff_certification_exam_questions/);
assert.match(migration, /submit_aff_certification_exam/);
assert.match(migration, /review_aff_certification_response/);
assert.match(migration, /Certificate issuance requires an active AFF administrator/);
assert.match(migration, /revoke insert, update, delete on public\.certification_exam_attempts from authenticated/);
assert.match(migration, /revoke insert, update, delete on public\.digital_certificates from authenticated/);

assert.match(certifications, /rpc\("submit_aff_certification_exam"/);
assert.match(certifications, /rpc\("review_aff_certification_response"/);
assert.doesNotMatch(certifications, /question\.correctAnswer/);
assert.doesNotMatch(certifications, /from\("certification_exam_attempts"\)\s*\.insert/);
assert.match(certifications, /Verify and Issue/);

assert.doesNotMatch(certificates, /rpc\("issue_aff_certificate"/);
assert.match(certificates, /Awaiting Administrator Approval/);
assert.match(exams, /redirect\("\/certifications"\)/);

assert.match(assignments, /createSignedUrl/);
assert.doesNotMatch(assignments, /getPublicUrl/);
assert.match(admin, /createSignedUrl/);
assert.match(lesson, /state\.isAdmin \? value\(state\.lesson, \["instructor_notes"\]\) : ""/);
assert.match(lesson, /resourceGroupFor\(asset\) !== "Instructor Resources"/);

console.log("AFF-SEC-007-F security integration tests passed.");
