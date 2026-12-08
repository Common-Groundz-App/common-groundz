# Phase 13 Step 2A verification — 2026-12-08

## Scope delivered

- Replace displayed Circle Certified with Your Circle Recommends; add Community Recommends.
- Preserve existing slim Progress styling and exact server rates, with explicit Yes/total response counts. Maybe/No are respondents, not Yes; inferred historical values never enter these rows.
- Sparse scopes now retain muted ghost tracks with individual “Not enough responses yet” subcaptions. Empty Circle uses “No reviews from your Circle yet.”; guest lock teaser remains separate. The standalone shared sentence is removed. Decorative ghost tracks are hidden from assistive technology rather than announced as real 0% results.
- Keep the two approved short explanations using the unchanged shared InfoTooltip implementation.
- Decision signals load alongside existing trust metrics without gating the existing header, rating breakdown or rating evolution. Initial signal failures have an isolated inline unavailable state; background failures retain cached same-viewer results.
- No changes to EntityHeader, useTrustMetrics, SQL, Phase 12B contracts, diagnostic gate, shared tooltip behavior or Repurchase Rate placeholder. Step 2B not started.

## Changed files

- `src/components/entity-v4/TrustSummaryCard.tsx`: starts existing decision hook alongside legacy metrics and replaces old displayed Circle metric.
- `src/components/entity-v4/RecommendationMetrics.tsx`: isolated display rows, guest link/analytics, loading/error and sparse states.
- `src/components/entity-v4/recommendationDisplay.ts`: small server-contract-to-display adapter.
- `src/components/entity-v4/__tests__/recommendationMetrics.test.tsx`: eight focused rules/consumer-state tests.
- `vitest.config.ts`: register the new suite.
- `AGENTS.md`, `roadmap.md`, this report: scoped architecture/task/evidence tracking.

## Evidence matrix

| Check | Outcome | Evidence |
| --- | --- | --- |
| Server eligibility and null-rate handling | PASS | New automated tests; no client threshold added |
| Real eligible 0%, exact rate/counts, Yes/Maybe/No denominator | PASS | New automated tests: 0 of 5/0%, 4 of 5/80% |
| Historical inferred Yes excluded; empty versus sparse populations | PASS | New automated tests |
| Independent eligible scope and disappearance of previous viewer value while next query loads | PASS | Mocked presentation tests; not live authenticated evidence |
| Existing hook account switch/logout/late responses/follow and review invalidation | PASS | Existing six Phase 12C mocked API tests rerun unchanged; not live evidence |
| Focused suites | PASS | 18 tests in 3 files |
| Full regression suite | PASS | 140 files, 1,515 passed, 3 skipped |
| Build | PASS | Automatic build log, latest entry `build OK`; no independent build/typecheck run |
| Isha/Cosmix guest Overview desktop/mobile | PASS | Real Playwright browser at localhost:8080; 965×851 and 390×844 viewports; card screenshots inspected |
| Short information explanations | PASS | Actual desktop hover, mobile tap and four-second auto-dismiss observed using unchanged InfoTooltip |
| Genuine signed-in sparse/eligible rendering, logout/account switch | UNVERIFIED | Authorized session command refused: user-managed Supabase sessions cannot be minted here; no credentials requested or identities simulated as live evidence |

Live guest Isha and Cosmix both returned insufficient explicit recommendation data; no percentage or consensus bar was fabricated. Existing Rating Breakdown and Rating Evolution remained visible.

## Focused sparse-state polish — 2026-12-08

- Scope: RecommendationMetrics presentation only, two concrete response-denominator regression tests, and task/evidence tracking. No tooltip, SQL, calculation, threshold, Rating Breakdown, Rating Evolution or Repurchase placeholder changes; Step 2B remains unstarted.
- PASS — focused recommendation suite: 10 tests; includes one Yes/one Maybe/one No as three eligible respondents, and three No/Maybe responses as a genuine eligible 0% result. Existing server-authority, missing-rate and viewer-loading tests remain passing.
- PASS — full regression suite: 140 files, 1,517 passed / 3 skipped.
- PASS — real guest browser at localhost:8080, Isha Overview at 1280×1800 and 393×851: ghost tracks, row-bound caption, guest signup, unchanged rating metrics; inspected desktop/mobile card screenshots, no horizontal overflow or page errors.
- UNVERIFIED — genuine signed-in Circle sparse/empty/eligible visual checks: session minting refused for the user-managed Supabase project. Automated presentation/adapter tests are not live authenticated evidence.
- Separate follow-up: mobile Rating Evolution/Last Updated wrapping recorded in roadmap; explicitly not changed in this task. Phase 12C release gates remain open.

## Follow-up

Review Isha and Cosmix visually in the user's genuine signed-in sessions, including an empty Circle, eligible scope, logout and account switch. Phase 12C production-rollout gates remain tracked separately and are not closed by these unit/browser checks. No test reviews, automatic follow changes or backend mutations were introduced.