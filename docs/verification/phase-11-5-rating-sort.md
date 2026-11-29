# Phase 11.5 — targeted rating-sort correction

## Scope and correction
- Highest/Lowest Rated now render one globally sorted stream, not the fixed Circle+Timeline / Circle / Timeline / Standard buckets. Effective score ASC/DESC, eligible activity DESC, root creation DESC, root ID DESC.
- Reused the existing per-review renderer and root keys. Circle social context, Timeline surfaces, owner controls and owner pin remain unchanged. Progressive display is five initial reviews, then five per Show More, after sorting. Total matching count is not reduced by slicing.
- Most Recent retains the existing discovery hierarchy (including Timeline priority), not global chronological order. Most Helpful retains Circle-first groups, format-neutral ranking and stable vote positions. No silent semantic change.
- Ring filters use nullish rating fallback. My Circle with an empty following set returns no matching authors rather than all authors.

## Timeline rating audit
Live database inspection confirmed review_updates has no draft/status/soft-delete column. SELECT inherits parent visibility; deleted updates are physically removed by existing RPCs. Existing recompute_review_timeline_state selects non-null rating ORDER BY created_at DESC, id DESC LIMIT 1 and writes reviews.latest_rating. Timeline append/edit/delete already recompute it. All 92 stored root scores match that deterministic database calculation (zero mismatches).

The Entity enrichment previously replaced that persisted score with a second, uncapped-by-client (therefore response-capped-by-server) Timeline query that silently ignored errors and lacked an ID tie-breaker. That query was removed; Entity now consumes the authoritative saved latest_rating, as existing aggregate consumers do. No new schema, RPC, eligibility columns, aggregate logic or mutations were introduced. Public Entity root retrieval explicitly requires published status in addition to Public visibility. An unrated newest entry retains the previous rated entry; no eligible rated entry means root-rating fallback.

## Verification performed
- Full native Vitest suite: **132 files passed; 1,446 tests passed, 3 skipped**.
- Added actual ReviewsSection DOM-order tests using mocked card/Supabase dependencies: mixed Circle/Community and Standard/Timeline, both rating directions, activity/root/ID ties, progressive reveal, owner dedup/count independence, search/ring/Circle filters, unchanged discovery/Helpful hierarchy, retained Timeline mount identity.
- Effective-rating tests verify saved score retention without a competing query, fallback and empty Circle handling. Existing owner collapse/hydration suites pass.
- Real guest browser, live Isha Foundation data: all four sort modes' complete rendered author sequences matched explicit expectations; Show More retained order; 5 Rings selected Hermione/Anitha; no page errors. Real retained Hana/Linda Timeline cards made no additional Timeline reads across repeated Most Recent/Highest/Lowest switches.
- Cards omitted by pagination naturally unmount and refetch when later revealed; switching into Most Helpful's existing section hierarchy may remount community cards. No persistent hidden media/cache feature was added to suppress legitimate lifecycle changes.
- Screenshots inspected: Highest/Lowest preserve blue Timeline lines, Connected Rings and existing content. Rishabh developer's stored current rating is 2 (fifth entry behind existing “View all”); the visible first four historical entries end at 5. That truncation is unchanged, not evidence of a sorting mismatch.
- Automatic preview compilation: latest build OK; git diff whitespace check passed.
- Database evidence is read-only administrative contract/data inspection, **not** simulated-role mutation tests or authenticated-session acceptance. No database mutation was performed.

## Remaining acceptance and limitations
- Independent TypeScript and production build were not run: environment instructions prohibit manual project builds/typechecks; automatic preview build is not equivalent evidence.
- Real signed-in Circle/owner/cross-account/privacy and live Timeline create/edit/delete checks remain external: auth-session refused because Supabase is user-managed. Unit tests are not real sign-ins. The owner previously reported the manual Helpful checks working; this correction still needs their signed-in rating-sort recheck.
- No new mobile/dark/video-hardware acceptance was performed; card styling/media implementations were not modified.
- Existing Hana video shows “Video failed to load” in real guest screenshots, as in the user's original screenshots; this pre-existing media issue was left outside the sorting scope.

## Final signoff checklist (not signed off)
- [x] Strict rating order in actual public DOM; complete data/score parity; retained-card lifecycle; regression suite.
- [ ] Owner manually checks Highest/Lowest with Circle badges, owner pin, filters and Show More.
- [ ] Real authenticated Timeline edit/undo changes effective score/ring matching after refresh; owner/other-account privacy acceptance.
- [ ] Independent TypeScript/production-build evidence in an environment permitting those checks.
- [ ] Explicit final Phase 11 signoff after remaining acceptance; no new feature phase started.