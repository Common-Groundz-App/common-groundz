# Phase 13 Step 3C.2 — Checkpoint 2 (Lodging)

Date: 2026-12-14. Status: prepared and tested in isolation; SQL awaiting owner approval. Nothing applied,
lodging not switched on, not published. No Places API, taxonomy, attribute or Best For changes.

## Tag audit against existing place tags

Existing place tags (live, 16): Highlights great_ambience, good_service, very_clean, convenient_location,
good_value, helpful_staff, delicious_food, generous_portions; Watch-outs hard_to_find, long_wait, overpriced,
poor_upkeep ("Poorly maintained"), unhelpful_service, slow_service, bland_food, small_portions.

- `maintenance_issues` — DROPPED: same meaning as `poor_upkeep` "Poorly maintained"; reused instead.
- `dated_facilities` — new: age, not upkeep.
- `quiet_stay` — reworded to `quiet_rooms` "Quiet rooms": pairs with `noisy_rooms`; distinct from the legacy
  neutral `stood_out` id `quiet` (place-wide, not in the database vocabulary, kept on old reviews only).
- `comfortable_rooms`, `noisy_rooms` — new, no equivalent.
- Reused unchanged: very_clean, convenient_location, good_service, good_value, overpriced, poor_upkeep.

## Offered for lodging

- Highlights: comfortable_rooms, very_clean, convenient_location, good_service, quiet_rooms, good_value.
- Watch-outs: noisy_rooms, dated_facilities, poor_upkeep, overpriced.
- Best For: general place list.

## Classification (unchanged resolver)

`lodging` family already exists in `profileFamilies.ts` (inactive until the tags are live) with Legacy type
`lodging`. No category mapping: "Hotels & Stays" is not evidence, so the mixed-place fallback cannot be
bypassed. Live lodging places: Citrus Classic Bengaluru (lodging only → lodging); Mulberry Shades
(lodging + spa → conflicting families → general).

## Files

- `vocabularies.ts`: four `profile: 'lodging'` place tags appended (positions 8–9 in each field);
  `LODGING_SUGGESTION_IDS` registered in `PROFILE_SUGGESTION_IDS`.
- `docs/phase13/step3c2-lodging-migration.sql` / `-rollback.sql`; harness `scripts/phase13/step3c2-lodging/`.

## Executed evidence

- Live read-only pre-checks: 342 definitions; place positions 0–7 in both fields as expected; none of the
  four ids or labels exists; no blocked phrases; no review stores the ids.
- Isolated PostgreSQL: 17 guard failures leave definitions untouched; apply adds exactly 4 rows; 12 functions
  identical; 49 real public entity outputs byte-identical; Phase 12B 79, Step 3B 91, Step 3B.1 47, Haircare 15
  (baseline and after rollback), Lodging 18 assertions pass; registry parity 346; idempotent; rollback refuses
  when a review uses a tag, otherwise restores the baseline.
- App tests before activation: full suite 144 files; 1,751 passed, 3 skipped (29 new lodging checks).

## Next (after approval)

Apply unchanged, verify live rows and fingerprint, set `lodging` active, update activation tests
(composer context, tag picker, lifecycle), run the full suite, then owner signed-in acceptance.
