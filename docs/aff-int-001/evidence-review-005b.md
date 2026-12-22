# AFF-INT-005B — Private academic evidence and formative instructor feedback

**Candidate only.** No deployment or live database writes. Separate production recovery, authorization and browser acceptance required. SQL lives outside auto-applied migrations.

## Workflow
- From any of the three intelligence tools, navigate to the Academic Evidence page carrying only the selected track and stage.
- The authenticated account explicitly shares titled observation, reasoning and reconsideration text. This is self-reported, not verified source evidence. No source transcript, chart image, signed URL or simulation result is automatically imported. Students may paste their own selected observations or excerpts from their local worksheet.
- The private owner ledger lists submissions and their actual feedback. The authorized review desk uses the existing active AFF administrator helper. An instructor with no active administrator authorization is not granted access. Reviewers see account UUID references rather than a new identity-directory lookup. They cannot review their own submissions.
- An administrator records a qualitative formative outcome plus detailed feedback. There is exactly one immutable review per submission, with identity and time assigned by PostgreSQL. Students may submit fresh evidence for reconsideration. Neither action alters official grades, progress, certificates, leaderboard or payments.
- Lists are paginated, 20 items per page; unavailable records do not appear as zero or pending. No automatic submission, model grading, or source transfer by URL.

## Authorization
Two tables with RLS and explicit select/column-limited insert grants. No direct update/delete/truncate/maintenance for browser or service roles. Owner and reviewer UUIDs and creation/review times are database-assigned, not client writable. No new privileged function or service key. The existing RLS admin helper is checked on review operations in the API and database. Student account deletion cascades evidence and associated feedback; reviewer deletion is restricted while attributed reviews exist, pending an institution-approved retention/anonymization procedure. Do not deploy without reviewing this retention decision.

## Verification
Synthetic PostgreSQL tests exercise real column grants, ownership, cross-account reads, active/inactive admin behavior, self-review, forgery, invalid data, one review, immutability and legacy chart preservation. Application tests exercise validators and the actual API against synthetic Supabase-like requests. The existing branch workflow applies the candidate only to its ephemeral PostgreSQL sandbox.

Still required: real-browser workflow and account identity/retention acceptance; signed/private chart source verification if later requested; recovery gate; patched dependencies; separate launch authorization. This journal is formative only, not an official instructor gradebook.
