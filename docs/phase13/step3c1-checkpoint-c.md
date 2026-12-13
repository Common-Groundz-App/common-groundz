# Phase 13 Step 3C.1 — Checkpoint C

Date: 2026-12-13. Five approved vocabulary rows applied unchanged before activation.
No publishing, Places API migration, recategorization, attribute changes or live fixture reviews.

## Change

Dining is the only active family. The new review page resolves an optional suggestion
lens from its subject, then passes it through StepFour → QuestionnaireSections →
CuratedTagSelector. Questionnaire config/category and all attributes are unchanged.
Legacy popup remains general/rollback-only.

Ordered suggestion IDs:
- liked: delicious_food, great_ambience, good_service, generous_portions, good_value, very_clean.
- could_be_better: slow_service, long_wait, overpriced, bland_food, small_portions, poor_upkeep.
- best_for: family, friends, couples, celebrations, quick_stop, solo.

All saved IDs remain in the full vocabulary, including tags outside these subsets.
Mixed, unknown, missing and mapped-inactive evidence uses general suggestions.

## Entry path audit

- Direct route and Entity V4: use the existing /review?entityId loader; ENTITY_COLUMNS
  already includes metadata and category_id, and toSubject preserves both.
- Local mouse and keyboard: UnifiedEntitySelector now passes metadata in subject mode only.
- External result/quick-add: persisted find-or-create result supplies metadata; it is now
  preserved in subject mode. Background enrichment/search/image logic is unchanged.
- Inline create result: the existing callback now includes persisted metadata/category, which is preserved in subject mode; missing
  evidence safely stays general.
- Historical edit: loadReviewForEdit calls loadSubject; stored.entity selects the lens.

## Executed evidence

- Live: 5/5 exact rows, 335 definitions. Full registry checksum matches app:
  0fd650efe8c6c786f4779ff9a134d684.
- Focused: 109 focused checks (81 classification/vocabulary, 14 composer context/persistence,
  6 selector pass-through, 8 real-screen propagation/regressions; 2 baseline category checks included).
- Every new ID passes create → hydrate/reopen → edit through real save helpers;
  legacy stood_out and unknown historical fields are preserved.
- Isolated PostgreSQL rerun: Phase 12B 79, Step 3B 91, Step 3B.1 47, Step 3C.1 11
  assertions pass. 12 engine functions unchanged; 49 captured public entity outputs
  unchanged; guard failures, idempotence and rollback safety pass.
- Isolated Chromium: actual StepFour/questionnaire/tag controls at 1280×1800 and
  390×844. All five picked, local payload saved/reopened, old Convenient location
  retained even outside dining suggestions; mixed/lodging retain general suggestions
  without dropping selected dining IDs. No page errors and no live writes.
- Full regression suite: 143 files passed, 1,673 tests passed, 3 skipped.
- Automatic build OK after code/type fixes.

## Acceptance still open

Real signed-in save/reopen, route navigation, external import and owner edit cannot be
exercised here: external user-managed Supabase refuses sandbox session minting.
Isolated fixtures are not evidence of a live authenticated save.

The migration reported 448 pre-existing security findings and no new findings.
They are outside this change and were left untouched.
