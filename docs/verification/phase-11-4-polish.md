# Phase 11.4 polish

## Scope
- Compact centered Show More pill, semantic theme colors, ChevronDown, 44px minimum target, native keyboard activation.
- Actual next batch label (one, five, or smaller remainder); existing group expansion remains independent and resets on sort/filter/search changes. Fixed stale expansion returning after switching away and back to the same sort.
- Most Helpful only: count DESC → eligible published activity DESC → original root created_at DESC → root ID DESC. Standard reviews ignore other activity timestamps; no Timeline/update-count bonus.
- Entity and Profile loaders resolve activity before returning the dataset; Profile private rows still remain separate, newest first. Public-only Helpful RPC untouched.

## Activity eligibility and loading
`review_updates` has no draft, publication-status or soft-deletion columns. An inserted update is published; undo and maintenance removal physically delete it. Activity reads only persisted RLS-visible rows with explicitly published/Public parents, matching root author, using server-created `created_at`, never `updated_at` or local draft values.

One shared activity loader chunks eligible Timeline root IDs at 200, pages updates at 500 with exact counts and deterministic created_at/id ordering, and throws on failure/inconsistent completeness rather than silently falling back. Standard-only datasets issue no update activity query. Activity and Helpful enrichment run concurrently; no per-card ranking query, media fetching or database migration added. Existing offset-pagination consistency limitations remain unchanged (not a transaction snapshot).

## Verification
- Focused sorting/activity/Show More/Helpful batch tests: 23 passed, including final filter-reset assertion.
- Live public Isha Foundation review list: Hana → Rishabh → Hermione → Harry among tied one-vote reviews, using eligible update dates rather than format priority.
- Show 2 more reviews reveals the final two cards, disappears when exhausted, and returns after switching sorts. Keyboard Enter activates the button.
- Desktop 963×851 and mobile 390×844 inspected; no horizontal overflow or page runtime errors.
- Full Vitest: 126 files passed; 1,401 passed / 3 skipped. Automatic build log: build OK. Standalone TypeScript and production-build commands were not run because this environment prohibits manual builds/typechecks; no separate passing result is claimed.
- Signed-in live Circle/Profile/vote QA unavailable: this external user-managed Supabase backend cannot mint a test session. The public Hana Profile exposes identity but gates reviews behind sign-in, so Profile sorting is not browser-verified. Group independence, reset and vote-position behavior covered by component regression tests, not claimed as signed-in browser verification.
- One pass encountered an existing Timeline media retry state; media paths were not changed.

## Stop boundary
Phase 11.4A is not started. It will add owner-authorized historical counts and then mixed owner Public/Private Most Helpful ranking; the public count RPC must stay Public-only.