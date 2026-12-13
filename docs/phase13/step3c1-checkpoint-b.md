# Phase 13 Step 3C.1 — Checkpoint B (dining vocabulary)

Date: 2026-12-13. The owner approved the exact tested SQL and it was applied unchanged.
Live verification: all five rows match; all 335 definitions match the app checksum
`0fd650efe8c6c786f4779ff9a134d684`. Dining activation is recorded in Checkpoint C.
The isolation results below describe the pre-approval preparation.

## Files

- `docs/phase13/step3c1-migration.sql` — the exact SQL proposed for approval.
- `docs/phase13/step3c1-rollback.sql` — targeted undo.
- `scripts/phase13/step3c1/run-local.sh`, `assertions.sql` — isolated harness.
- App: `vocabularies.ts` (five profile-only tags, `getSuggestedVocabulary`),
  `CuratedTagSelector.tsx` (offers the suggested list; labels still come from
  the full list).

## The five rows (entity type `place`)

| field | id | label | sentiment | position |
|---|---|---|---|---|
| liked | delicious_food | Delicious food | positive | 6 |
| liked | generous_portions | Generous portions | positive | 7 |
| could_be_better | slow_service | Slow service | negative | 5 |
| could_be_better | bland_food | Bland food | negative | 6 |
| could_be_better | small_portions | Small portions | negative | 7 |

Appended after the existing place tags, so no existing position changes.
Every reused id in the planned dining suggestions already exists live
(18 place rows checked).

## What the migration does and refuses

Data only: no function, table, grant or policy is touched. One transaction.
It stops with nothing inserted when, for `place`:

- a row with the same id has a different label, sentiment, emoji, kind or position;
- the same id exists under another field;
- another tag in liked / could_be_better / best_for has the same label after the
  engine's own normalization;
- another tag in the same field has the same position;
- an active phrase block (global or for that field) equals a new label — a
  taken-down phrase must not come back as a predefined tag.

Identical existing rows are accepted, so re-running is a no-op.

## Live audit (read-only, 2026-12-13)

- 330 definitions; none of the five ids exists under any type; no label clash.
- 0 active phrase blocks.
- Typed phrases on place reviews: "quite place" (3), "party" (2), "pricey" (2),
  "charging", "nice view", "roomy" — none equals a new label, so no live output
  changes when the rows are added.

## Executed results (isolated PostgreSQL, production definitions rebuilt locally)

- Baseline equals production: live guest results 49/49 entities identical.
- Phase 12B 79/79, Step 3B 91/91, Step 3B.1 47/47 — before, after apply, and
  after rollback (same expectation edits as already reviewed for 3B/3B.1).
- 8 conflict probes: 7 must-fail cases failed with the definitions untouched;
  a block in an unrelated field correctly did not stop it.
- Apply: exactly 5 rows added, 0 changed or removed; all 12 engine functions
  identical (source, security, settings, grants).
- Outputs: synthetic fixtures byte-identical; real public data 49/49 entity
  outputs byte-identical before vs after.
- Step 3C.1 assertions 11/11: counting, 3/2 gates, order, typed "Delicious food"
  merging into the predefined tag with one vote per reviewer, wrong-field and
  other-type isolation, existing place tags and typed phrases unchanged.
- App registry vs database after apply: 335 definitions, parity PASS.
- Rollback: refuses while any review stores a new id (nothing changed); removes
  exactly 5 rows otherwise; definitions, functions and outputs equal the
  baseline; re-apply identical.
- App tests: 1,661 total (1,658 passed, 3 skipped).

## Behaviour to know

- After the rows exist, a reviewer-typed phrase equal to a new label (for
  example "Slow service" on any place) is counted as the predefined tag. No
  such phrase exists today.
- Phrase blocks hide typed phrases only. Blocking "delicious food" later would
  not hide the predefined tag; removing a predefined tag is a vocabulary change.
- Until the rows are live, the app registry has 5 more definitions than the
  database (expected; the tags cannot be selected).
- The rollback never edits reviews. If reviews already use a new id it stops.

## Not done / not verified

- Live registration verified after owner approval; no review/entity data was changed.
- Checkpoint C has isolated real-control browser evidence; real signed-in acceptance remains unavailable.
