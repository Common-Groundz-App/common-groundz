# Phase 12C diagnostic harness

## Implementation and access

- Separate read-only diagnostic page; Entity V4, existing hooks, Connected Rings, Trust Summary and Phase 12B SQL are unchanged.
- Route is registered and lazy-loaded only when `DEV=true`, `PROD=false`, `MODE=development`. Neither `vite preview` nor `vite build --mode development` authorizes it.
- Entity resolved from canonical slug (default `isha-foundation-chikkaballapura`); optional `?slug=…`. Actual resolved UUID: `07b442e4-4294-4535-972c-d67622714341`.
- Real existing authenticated Supabase client and `useEntityDecisionSignals`; request uses `p_entity_id`. No legacy Circle RPC, simulated identity, review writes, automatic follow changes or displayed tokens.
- Current identity, Community/Circle aggregates, explicit/inferred counts, query key, freshness, invalidation, other-viewer partition count and event-name-only transition log. Guest null and authenticated empty population are distinct; no ratings is not zero.
- Buttons refresh/invalidate only the current query; explicit logout uses existing auth provider. No synthetic mutation-event buttons.

**Verified working sandbox URL:** `http://localhost:8080/dev/decision-signals`.

This is sandbox localhost, not a URL the user's computer can access. The hosted Lovable preview was inspected and serves `/assets/index-….js`, a built app rather than the Vite development server. **No working user-accessible hosted development URL is currently verified.** The development gate was not relaxed. A controlled local development checkout is the smallest practical fallback: start the existing `bun run dev` and open `http://localhost:8080/dev/decision-signals` on that computer. Normal sign-in uses the existing deployed Supabase configuration; no credentials should be shared in chat. OAuth requires an already allowed local callback origin; do not assume it is configured.

## Manual matrix (once a controlled development environment is accessible)

1. Sign in normally as RS and open the diagnostic path. Record name, resolved entity ID, RPC success, Community totals/average, Circle average/respondents and explicit counts. Comparison target: Circle 4.3 / 3; Community 3.6 / 7. These are not embedded constants and must be recalculated if data changes.
2. Repeat with the second account (target Circle 2.7 / 3). Use a guest context (target Circle null), and an authorized account that follows none of this entity's public review authors (target empty Circle, 0 respondents, No ratings). Not following the entity itself does not define an empty Circle.
3. In the same tab, log out, observe Guest/null and no old results, then sign in as the second account and reopen diagnostics. Other-viewer partition count must be 0. This tests real logout, but navigation through the normal auth page remounts diagnostics; do not claim it proves every in-place account-switch case.
4. Refresh and Invalidate current query must produce a real background RPC and update the successful-response timestamp. No changes to reviews or follows occur.
5. For a late-response test, delay the actual decision RPC using browser network throttling, refresh as RS, then log out before completion. After the old request finishes, no RS data or partition may return. Record actual network and UI evidence, not merely matching numbers.
6. Live follow/unfollow requires an explicitly authorized relationship. Use existing app controls in the same browser runtime, then revisit diagnostics and verify freshness/changed Circle against fresh independent calculations. A separate tab does not deliver window events to diagnostics; reloading there proves a fresh read, not event invalidation. No automatic mutations are provided. Review/Timeline/visibility tests remain isolated/mock-event evidence unless a sanctioned real mutation exists; do not create public fixtures.

## Evidence matrix (2026-12-04)

| Check | Outcome | Evidence |
| --- | --- | --- |
| Canonical entity resolution and correct new RPC argument | PASS | Real guest browser request `get_entity_decision_signals` with `p_entity_id` and resolved UUID |
| Guest isolation / Community | PASS | Live guest browser: Circle null, 7 reviews, 7 rating respondents, average 3.6, 9 updates, explicit No 1, inferred Yes 5/No 1 |
| Refresh / exact-query invalidation | PASS | Real browser buttons each generated another decision RPC; success/idle, fresh, no other-viewer partitions |
| Desktop/mobile and runtime | PASS | Playwright at 938×851 and 375×812, no horizontal overflow or page errors |
| Environment authorization | PASS (unit evidence) | Four gate tests: development server allowed; production, production with development mode and custom mode denied |
| Production route/module exclusion | PASS (transform evidence) | Isolated production-constant dead-code elimination removes diagnostic import and leaves null registration; not a full application production build |
| Hosted preview test access | BLOCKED | Hosted URL serves a production assets bundle; no supported user-accessible DEV server URL verified |
| Two followers and signed-in non-follower | UNVERIFIED | Existing user-managed Supabase cannot mint an authorized automation session; manual real sign-ins required |
| Account switch/logout/late responses/follow invalidation | PASS (mocked frontend only); UNVERIFIED live authenticated | Existing isolated hook/bridge tests; not live authenticated API or browser evidence |
| Review/Timeline/visibility lifecycle | Prior local-only evidence retained | No production test reviews or mutations performed; physical Timeline DELETE contract unchanged |

**Updated acceptance (2026-12-04):** User-provided `12c.png`, `hana.png`, `anitha.png` and `Logged_out-2.png` now establish controlled development access, two authenticated follower results (4.3/3 and 2.7/3), an authenticated empty Circle and guest null, consistent Community 3.6/7, and settled logout cleanup. The table above records the earlier agent-run evidence, not the current full status. See `verification-report.md` for the authoritative updated matrix: GO for Phase 13 development, not production rollout. Same-runtime account switching, live follow/unfollow and delayed-response behavior remain UNVERIFIED live; no hosted-preview access claim or gate relaxation is implied. The fresh legacy `get_overall_rating` privilege/definition audit found a launch-blocking private-aggregate exposure; SQL remains unchanged.

Focused tests: 14 passed (4 gate, 4 service, 6 mocked hook/cache). Full Vitest regression: 139 files, 1,507 passed / 3 skipped. Automatic preview compilation: build OK. Independent application production build/typecheck were not run under environment restrictions; production exclusion above is unit plus isolated transform evidence, not a full built-artifact verification. Cache diagnostics count only real query state changes, not render-time observer notifications.