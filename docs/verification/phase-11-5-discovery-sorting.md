# Phase 11.5 — For You / Most Recent sorting refinement

## Implemented contract
- Authenticated default: For You. Guests: Most Recent.
- For You ranks followed-author Public reviews first, then all other eligible Community reviews; both audiences use latest eligible published activity, root creation and root ID descending. No Timeline format bonus. Empty Circle naturally yields the full Community stream without changing the selected sort.
- Most Recent on Entity V4 is one globally chronological stream. Profile's existing Latest behavior remains root chronological (explicit caller option prevents scope leakage).
- Highest/Lowest Rated and Most Helpful tiers remain intact. Helpful retains its stable positions and audience grouping. Owner Public/Private review remains pinned outside lower-list filters/counts.
- My Circle restricts results; Show community reviews clears only that filter. Search/rating/media selections remain intact.
- Guest For You/My Circle calls the existing auth prompt before changing controls. Dismissal cancels the request. Email/OAuth initiation persists a one-time entity/path-scoped intent; successful authentication applies it unless superseded. OAuth destinations remain same-origin; ordinary auth destinations are unchanged.
- Auth/Circle loading shows neutral review skeletons, not a confirmed empty/fallback list. Circle failure is distinguished from zero follows; For You shows chronological Community content with a temporary-unavailability notice. Explicit My Circle failure does not claim there are zero matches.
- Logout switches to Most Recent, clears Circle/pending/local Timeline/deletion context, and removes the owner-only pin. Viewer-scoped Circle results are rejected after account/entity changes.

## Evidence
- Focused sorting/rendering/activity tests: 53 passed across four suites.
- Actual AuthPromptProvider/modal and email/OAuth boundary regression: 7 passed. Successful sessions are simulated, not live account sign-ins.
- Hook-level Circle delayed-response/account-isolation tests: 3 passed.
- Full Vitest: 134 files passed, 1,477 tests passed / 3 skipped in 125.64 seconds; no failures.
- Automatic harness compilation: latest entry `2026-11-30T08:36:28Z`, build OK. This is not an independently invoked TypeScript or production-build check.
- Real guest Playwright checks on Isha Foundation Chikkaballapura at 963×851 and 390×844: Most Recent default, For You prompt dismissal, My Circle prompt dismissal and explicit Highest Rated preservation passed; public review text stayed unchanged after settled initial hydration. No page errors. Screenshots inspected under `/tmp/browser/discovery`.
- Shared activity retrieval remains complete, bounded and parent-Public/published constrained; no database/security mutations were made.

## Verification limits / remaining acceptance
- Live signed-in browser sessions unavailable: `lovable auth-session --json --self` refuses user-managed Supabase token minting. Real email/OAuth return, logged-in Circle ranking, logout and cross-account browser checks remain owner QA; automated tests simulate auth transitions and mock Supabase.
- Independent TypeScript and production-build commands cannot be run under the environment's instruction prohibiting manual builds/typechecks. Report automatic harness status separately, not as independent command evidence.
- Real Timeline publication/undo and retained media playback remain signed-in browser QA. This refinement is not final Phase 11 signoff.
