# Phase 13 Step 2B — Repeat Intent row (2026-12-08)

## Change
- `TrustSummaryCard.tsx`: hardcoded "Repurchase Rate: Coming Soon" block removed; renders `RepeatIntentMetric`; new optional `entityType` prop.
- `EntityTabsContent.tsx`: passes `entity.type` to the card.
- New `RepeatIntentMetric.tsx` and `repeatIntentDisplay.ts`.
- New `__tests__/repeatIntentMetric.test.tsx`, registered in `vitest.config.ts`.
- No SQL, RPC, hook, InfoTooltip, recommendation-row, Rating Breakdown or Rating Evolution changes.

## Rules
- Source: `community.repeat_intent` from the existing `useEntityDecisionSignals` result (no new query).
- Percentage: server `yes_rate`, rounded for display only. Count: `yes` of `respondents`. Maybe is never Yes.
- Shown as a result only when `applicable`, `display_eligible` and `yes_rate !== null`; a real 0% is a result.
- Insufficient responses: em dash, ghost bar, "Not enough responses yet".
- Hidden with no reserved row: `course`, unknown type, `applicable: false`, entity ineligible, signals failed.
- Entity type not yet available: skeleton only for this row; no generic label.
- Wording comes from `repeatIntentStatement` (place "Would Visit Again", brand "Would Buy From Again", etc.).
- Tooltip: "Reviewers who say they would choose this again. Stated intent, based on direct responses."
- Accessible name uses the existing group pattern (`About <label>`); InfoTooltip itself has no label prop and was not changed.

## Evidence
| Check | Result | Notes |
|---|---|---|
| Focused tests (wording for 14 types, course, unknown, sparse, eligible, 0%, rounding, guest, hidden, loading) | PASS | 30 tests |
| Step 2A recommendation tests | PASS | 10 tests |
| Full suite | PASS | 1,547 passed / 3 skipped |
| Build | PASS | automatic build OK |
| Guest live: Isha (place), Cosmix (brand), yeast-protein (product), f1-the-movie (movie), 1280×1800 and 393×851 | PASS | correct label each; all four currently insufficient → ghost bar; no horizontal overflow; no page errors |
| Tooltip desktop hover / mobile tap | PASS | Isha |
| Eligible 80% (4 of 5), real 0% (0 of 3), inapplicable hidden — desktop and mobile | PASS (substituted response) | browser response for the Isha page replaced with example values; not live data |
| Live eligible / live 0% / live course | UNVERIFIED | no live entity has 3+ repeat-intent answers; no course entity exists |
| Signed-in live browser | UNVERIFIED | session minting refused for the user-managed Supabase project; row is Community-scoped and does not branch on viewer beyond waiting for auth to settle |
