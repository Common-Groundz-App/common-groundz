# Phase 11.4A — owner-only historical Helpful

## Delivered scope
- Dedicated `get_owner_review_likes_batch(uuid[])`, authenticating only through `auth.uid()`, limited to owned Private/published roots; aggregate counts only, self-votes excluded, no writes.
- Explicit zero rows for eligible roots via a left join. This intentionally strengthens the approved omitted-row approach: missing rows are eligibility changes or incomplete reads, not zero. All requested eligible IDs must be returned once, with safe nonnegative counts; malformed, failed and truncated batches throw.
- Bounded 200-ID batching, public/private enrichment completed before owner Profile ranking. Private counts are held in `ownerHelpful`, not public `likes`/selection snapshots.
- Owner Profile Most Helpful combines Public and Private using Helpful DESC → eligible activity DESC → root creation DESC → root ID DESC. Owner-private Timeline activity has a separate owner/published/private parent-filtered read. Other sort modes and public activity retrieval retain their behavior.
- Shared passive author-only display across Profile standard/compact cards, Entity pinned standard/Timeline cards and independently opened Details. Positive counts use person/people wording; confirmed zero is omitted. Existing Private badge remains; no Private vote control.
- Actual query families audited: `reviews`, `entity-detail`, `user-entity-review`, `review-helpful`, new `owner-review-helpful`. Account transitions cancel and remove previous-viewer entries; render checks block sensitive presentation during auth resolution. Review-change revisions, query signals and Helpful session epochs reject stale reads. Details also scopes local review state by opening/review/viewer/auth/revision.

## Deployed database verification
Catalog reads verified: owner `postgres`, owner has SELECT on reviews/review_likes, SECURITY DEFINER true, empty search_path, schema-qualified references, no dynamic SQL, sole input `p_review_ids uuid[]`, output `review_id uuid, like_count bigint`.
Effective EXECUTE: authenticated yes; anon no; service_role no. Only authenticated clients need this function, so no unnecessary service-role execution grant was added. PostgreSQL owner retains its intrinsic access.

The generic authenticated SECURITY DEFINER linter warning is expected for this intentionally owner-gated endpoint; revoking authenticated execution would disable the approved feature. Its body and effective grants were reviewed and database-role tested. It is not a claim that the entire project is security-clean. The tool reports 443 unrelated pre-existing linter findings; none were changed in this scoped phase.

## Database-role tests — simulated identities on the actual database
17 rollback-only assertions passed using SET LOCAL ROLE and request JWT claims, not minted login sessions:
eligible zero, mixed/duplicate/NULL/unknown IDs, NULL input, 201-ID bound, exact count 2 with self-vote excluded, public RPC private exclusion, non-owner exclusion, private voting rejection, anon rejection, missing auth identity rejection, public owner-endpoint exclusion, restored public count, retained private count, unsupported draft-state rejection, flagged/unpublished exclusion, soft-deleted exclusion, hard-deleted exclusion.

The initial test attempt failed with `23514: reviews_status_check` because `draft` is not a supported persisted review status (actual states: published, flagged, deleted). That transaction rolled back; the corrected test checks draft rejection and flagged exclusion. No schema changes were made to enable drafts. Zero fixtures remain. Public RPC definition and ACL were checked unchanged before/after the suite.

## Frontend verification
- Focused run: 38 passed across the three new Phase 11.4A files, activity tests and existing card-signal regressions.
- New coverage includes all five render variants, independent Details hydration, owner/guest/non-owner/auth-resolution gating, zero/failed/missing/malformed/delayed data, intermediate batch failure, account switching A→B→A, Public↔Private stale reads, no private public-cache entries, owner combined ranking, stable positions during voting and immediate membership removal.
- Complete Vitest suite: 129 files passed; 1,430 tests passed, 3 skipped (133.34 seconds). An initial full run found five existing fixture tests missing query context after ineligible Helpful controls mounted; restoring the early ineligible-review guard resolved them, and the full rerun passed.
- Automatic TypeScript/production-build harness: latest entries `build OK`. Standalone manual typecheck/build commands were not run because this environment requires harness validation rather than manual project builds.
- Real guest Playwright: Isha Foundation Entity page rendered; public Most Helpful selected and ordered Hana, Rishabh, Hermione, Harry; zero owner-only RPC requests, zero historical private labels, no page errors. Public default and existing Show More retained.
- One guest rerun showed an existing Timeline video's failure/retry fallback; this phase did not change media playback, and successful video playback is not part of the verification claimed here.
- Actual anonymous HTTP request to the deployed owner RPC returned 401; no private rows were returned. This is real guest API verification, not an authenticated-session test.

## Real authenticated sessions — not verified
`lovable auth-session --json --self` refused because external Supabase is user-managed and Lovable cannot mint its sessions. No real authenticated browser/session assertions were claimed. Database role simulation and mocked component tests are not a substitute for signed-in end-to-end acceptance.

## Phase 11.5 manual verification queue (not started)
1. With an actual author's Public review holding votes, switch Public→Private→Public; confirm author-only historical total, vote freezing/retention and restored public count/selection.
2. Repeat with another signed-in viewer and guest: no private review/count exposure on Profile, Entity or direct Details URLs.
3. Owner Profile Most Helpful: positive and zero private totals compete with public totals, Timeline activity ties are correct, positions do not shuffle while voting.
4. Throttle reads, change visibility mid-request, sign out and switch accounts (including back to the original); verify no stale historical labels, review data or counts.
5. Check signed-in desktop/mobile and themes for standard/compact Profile, pinned Entity standard/Timeline and directly opened Details; failure/retry states remain usable.

Phase 11.5 and unrelated earlier roadmap acceptance tasks remain untouched.