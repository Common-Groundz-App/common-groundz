# Phase 13 Step 2A verification — 2026-12-08

## Scope delivered

- Replace displayed Circle Certified with Your Circle Recommends; add Community Recommends.
- Preserve existing slim Progress styling and exact server rates, with explicit Yes/total response counts. Maybe/No are respondents, not Yes; inferred historical values never enter these rows.
- Both insufficient signed-in scopes share one message: “Not enough direct recommendations yet.” No empty recommendation bars are rendered for sparse scopes. Guest lock teaser and signed-in empty Circle remain separate states.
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

## Follow-up

Review Isha and Cosmix visually in the user's genuine signed-in sessions, including an empty Circle, eligible scope, logout and account switch. Phase 12C production-rollout gates remain tracked separately and are not closed by these unit/browser checks. No test reviews, automatic follow changes or backend mutations were introduced.