# Phase 13 Step 3C.2 — Checkpoint 1 (Haircare)

Date: 2026-12-13. Status: prepared and tested; database change NOT applied; haircare NOT switched on.
Lodging is a separate later checkpoint. No publishing, Places API, taxonomy, attribute or Best For changes.

## Scope approved by the owner

- Family `haircare` on canonical type `product`, selected only by category
  `3b249ad9-3781-40e5-be37-72abce650a4a` (slug `haircare`, type product).
- Skincare, Personal Hygiene, the Beauty & Personal Care parent, Uncategorized and
  products without a category keep the general product suggestions. No inheritance.
- Highlights offered: works_as_described (reused), gentle_on_scalp, pleasant_fragrance, good_texture.
- Watch-outs offered: feels_drying, causes_buildup, overpowering_scent, poor_packaging.
- Best For, attribute ratings and verdict questions unchanged.

## Implementation

- `classification/profileFamilies.ts`: `haircare` family (inactive) and
  `CATEGORY_PROFILE_MAPPINGS` (id + expected slug/type); `CATEGORY_PROFILE_FAMILIES` derives from it.
- `vocabularies.ts`: seven `profile: 'haircare'` product tags appended; `PROFILE_SUGGESTION_IDS`
  holds per-profile ordered subsets for any tag set (Best For included when a profile lists it).
- `docs/phase13/step3c2-haircare-migration.sql` / `-rollback.sql`; harness `scripts/phase13/step3c2/`.

## Category reaches the resolver on every entry path (verified)

- Direct route, Entity page action, edit of an existing review: `loadSubject` selects `category_id`; `toSubject` keeps it.
- Search/picker (mouse and keyboard): live search returned `category_id` for Anti Dandruff Shampoo; the selector forwards it.
- External result, quick-add and inline create: the persisted entity's `category_id` is forwarded.
- Matching is by id only; no path supplies a slug. The migration verifies the id is still the product Haircare category.

## Live read-only pre-checks

335 definitions; product Highlights positions 0–4 and Watch-outs 0–3 as expected; `works_as_described`
at Highlights position 2; no blocked phrases; Haircare category identity confirmed; one live haircare
product (Anti Dandruff Shampoo). `good_texture` also exists for food (separate composite identity).

## Executed evidence

- Isolated PostgreSQL: 14 guard failures leave definitions untouched; apply adds exactly 7 rows;
  12 functions identical; 49 real public entity outputs byte-identical; Phase 12B 79, Step 3B 91,
  Step 3B.1 47, Step 3C.2 15 assertions pass; registry parity 342; idempotent; rollback refuses when
  a review uses a tag, otherwise restores the baseline (Step 3C.1 11 pass again).
- Focused app tests: 135 passed (classification/vocabulary 112, composer lifecycle 23).
- Full suite: 143 files; 1,713 passed, 3 skipped (the seed-parity test now also reads this draft). Build OK.

## Still to do after owner approval of the SQL

Apply unchanged → verify live rows and checksum → set `haircare` active → composer/browser
lifecycle checks → full suite → owner signed-in acceptance on Anti Dandruff Shampoo.
