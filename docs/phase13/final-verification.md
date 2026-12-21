# Phase 13 — final verification (2026-12-21)

Evidence classes are kept apart: automated tests, reads of live data, and owner checks in a signed-in browser.

## Automated / read from live data
- Registry vs shared database: 356 definitions, md5 fingerprint `06c35d4d991980a4d6a490f187d5e70c` on both sides (rows `entity_type|field|id|kind|label|sentiment|emoji|ordinal`, C-ordered by `entity_type/field/id`).
- Circle: deployed `get_entity_decision_signals` filters Circle by `follows.follower_id = auth.uid()` over published + public reviews only and returns `circle: null` for guests (confirmed with a guest call on Isha Foundation and Kapoor's Cafe). `get_circle_rating` raises on a missing or mismatched caller. The read role cannot execute the function and no session can be minted, so no signed-in call was made.
- Step 3C: `subjectCategory.test.ts` 59, `phase13Step3cClassification.test.ts` 219, four tag-picker suites 22. Live database: zero reviews store any of the 24 profile-only tags.
- Step 4B live: Citrus Classic returns Room comfort 4.0 (1), Cleanliness 2.0 (1), Service 3.0 (1); Mulberry Shades returns the generic three. No Food quality rating stored.
- Requests on first load (guest, 1280 wide): trust metrics once — `reviews` (rating, latest_rating), `reviews` (rating, created_at), `reviews` (updated_at), `reviews` (id), `review_updates` (created_at); `get_entity_decision_signals` 1×; `get_entity_live_stats` 1×. Repeats found elsewhere: `get_entity_followers_count` 3×, `entities` by id 2×, `entities.parent_id` 2×, `get_child_entities_with_ratings` 2×, `profiles` with an empty id list 2× (zero-review page).
- Full suite 150 files, 1,955 passed, 3 skipped; production build OK.

## Owner, signed in
- Accepted: Step 4B category-specific detailed ratings (2026-12-21).
- Open: Circle row with a real account, logout, account switch; Step 3C tag save → reopen → edit on Dining, Lodging, Skincare, Parks & Gardens and Haircare, and those tags in public insights.
