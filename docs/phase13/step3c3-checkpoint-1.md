# Phase 13 Step 3C.3 — Checkpoint 1 (Skincare)

Date: 2026-12-15. Status: APPLIED AND ACTIVATED — the owner approved the exact SQL, it was applied unchanged to
the shared database, verified live, and `skincare` is switched on in the preview. Owner signed-in acceptance on a
Skincare product is still open. Not published. No Places API, taxonomy, attribute, storage or Best For changes.

## Scope approved by the owner (2026-12-15)

- Family `skincare` on canonical type `product`, selected only by category
  `14ea47ee-08f9-4025-ae04-837d4420f46a` (slug `skincare`, type product; no child categories).
- Haircare keeps its own list. Beauty & Personal Care (parent), Personal Hygiene, Uncategorized and products
  without a category keep the general product suggestions. No inheritance.
- Highlights offered: works_as_described (reused), gentle_on_skin (new), good_texture (reused).
- Watch-outs offered: noticed_breakouts (new), feels_greasy (new), feels_drying (reused),
  experienced_irritation (new), poor_packaging (reused).
- Final wording change by the owner: `caused_irritation` "Caused irritation" became
  `experienced_irritation` "Experienced irritation" (the reviewer's own experience, no causal claim), matching
  "Noticed breakouts". `absorbs_well` was dropped earlier (does not fit rinse-off products).
- No quota: 3 Highlights + 5 Watch-outs.

## Reused definitions verified (app registry vs live database, 2026-12-15)

| field | id | label | sentiment | ordinal | emoji |
|---|---|---|---|---|---|
| liked | works_as_described | Works as described | positive | 2 | ✅ |
| liked | good_texture | Good texture | positive | 7 | 🧴 |
| could_be_better | feels_drying | Feels drying | negative | 4 | 🌵 |
| could_be_better | poor_packaging | Poor packaging | negative | 7 | 📦 |

Identical on both sides; the migration refuses to run if any of them differs.

## New rows

| field | id | label | sentiment | ordinal | emoji |
|---|---|---|---|---|---|
| liked | gentle_on_skin | Gentle on skin | positive | 8 | 🌿 |
| could_be_better | noticed_breakouts | Noticed breakouts | negative | 8 | 💥 |
| could_be_better | feels_greasy | Feels greasy | negative | 9 | 🛢️ |
| could_be_better | experienced_irritation | Experienced irritation | negative | 10 | ⚡ |

Semantic audit against existing product tags: `gentle_on_scalp` (haircare, different area), `sensitive_gentle`
(Best For audience), `causes_buildup` (hair residue) are distinct; `too_oily` is food-only. 🌿 and 💥 repeat
icons of `gentle_on_scalp` and `stopped_working`; flagged to the owner, never offered side by side.

## Files

- `classification/profileFamilies.ts`: `skincare` family (inactive) and a second row in `CATEGORY_PROFILE_MAPPINGS`.
- `vocabularies.ts`: four `profile: 'skincare'` product tags appended; `SKINCARE_SUGGESTION_IDS` in `PROFILE_SUGGESTION_IDS`.
- `docs/phase13/step3c3-skincare-migration.sql` / `-rollback.sql`; harness `scripts/phase13/step3c3-skincare/`.
- Approval text: `.lovable/reviews/step3c3-skincare-sql.md`.

## Executed evidence (before approval)

- Live read-only pre-checks: 346 definitions; product liked 0–7 and could_be_better 0–7 as expected; none of
  the four ids or labels exists on any type; no blocked phrases; no review stores or types them; Skincare
  category identity confirmed with no children; four Skincare products, none reviewed.
- Isolated PostgreSQL (baseline = production incl. Haircare and Lodging migrations as applied):
  19 guard failures each leave the definitions untouched (id/label/sentiment/position/icon conflicts, the
  rejected wording under the new id, wrong field, duplicate label in the same and another field, both
  positions, each reused tag relabelled/missing/re-sentimented/moved, global and field phrase blocks, category
  missing/renamed/retyped); an unrelated-field block, the same label on another type and a change to the
  Haircare category do not stop it. Apply adds exactly 4 rows, 0 changed; 12 functions identical; synthetic
  outputs and 49 real public entity outputs byte-identical; Phase 12B 79, Step 3B 91, Step 3B.1 47 (baseline,
  after apply, after rollback), Haircare 15 and Lodging 18 (baseline and after rollback), Skincare 20
  assertions; registry parity 350; idempotent; rollback refuses while a review stores a tag, otherwise
  restores the baseline; re-apply after rollback identical.
- Skincare assertions cover: counting/gating/labels with reused tags, typed label merging into the predefined
  tag, typed "Caused irritation" staying custom, wrong-field and other-type isolation (place, brand, food),
  haircare/dining/lodging tags still counting, existing product tags unchanged, blocked typed phrases hidden
  in both fields with respondents preserved.
- App tests before activation: full suite 145 files; 1,807 passed, 3 skipped (37 new skincare checks: classification
  boundaries, vocabulary order and wording, lens isolation, typed-text matching, SQL/rollback parity, save →
  reopen → edit for each new id beside reused, haircare and custom selections).

## Applied and activated (2026-12-15)

- Owner answered "Yes, apply it"; the migration text of `step3c3-skincare-migration.sql` ran unchanged through the
  migration tool. The 448 linter findings reported with it predate this change.
- Live check: 350 definitions; the four rows at the approved id/field/label/sentiment/emoji/position; product
  liked 0–7 and could_be_better 0–7 unmoved. Order-independent md5 fingerprint over all 350 live rows
  `9968d807abbecfa5676e18e7183f68c8` equals the same computation over the app registry (`canonicalDefinitions()`).
- Guest `get_entity_decision_signals` for the COSRX lotion (Skincare, no reviews) returns the normal empty shape.
- `PROFILE_FAMILIES.skincare.active = true`. Active families: dining, lodging, haircare, skincare.
- Tests updated/added: registry expects four active families; earlier "Skincare stays general" pins replaced by
  Beauty & Personal Care / Personal Hygiene / no category; composer context from search and entity page; save →
  reopen → edit keeps the skincare lens for each new id; real review screen (preselected subject and historical
  edit); new `skincareTagSelector.test.tsx` (offered lists, pick saves the id, typed "experienced irritation"
  becomes the tag, typed "Caused irritation" stays custom, earlier general and haircare selections kept, haircare
  and general products never see the skincare tags).
- Full suite after activation: 146 files; 1,816 passed, 3 skipped. Build OK.

## Not verified

- No signed-in browser session was available: a real create → save → reopen → edit on a Skincare product in the
  preview has not been run by the agent. The four Skincare products have no reviews, so live aggregation of the
  new tags has only been exercised in the isolated PostgreSQL harness.
- Owner signed-in acceptance: Skincare product shows the skincare list; a Haircare product keeps its own list; a
  Beauty & Personal Care or uncategorised product keeps the general list.

## Undo

- `step3c3-skincare-rollback.sql` remains usable until a product review stores one of the four ids; set
  `skincare` inactive first.
