# Phase 13 Step 3B.1 — typed food descriptors (isolated verification)

Status: **applied to the shared database 2026-12-11** as `supabase/migrations/20261211090032_1a26a192-bab9-4e31-a7c0-fa0b2696ab41.sql` (see Deployment at the end). The isolated results below ran on a throwaway PostgreSQL 17 cluster (`scripts/phase13/step3b1/run-local.sh`) before applying.

## Files
- `docs/phase13/step3b1-migration.sql` — the change (one transaction).
- `docs/phase13/step3b1-rollback.sql` — rollback part 1, behaviour; always safe, deletes nothing.
- `docs/phase13/step3b1-rollback-schema.sql` — rollback part 2, optional; refuses while a `food_tags` block exists.
- `scripts/phase13/step3b1/` — `run-local.sh`, `assertions.sql` (47), `parity-fixtures.sql`, `compare.py`.

## What changes (3 objects, no new objects)
1. `blocked_phrases_field_check` also allows `food_tags`.
2. `admin_set_decision_phrase_block`: field list gains `food_tags` (one line).
3. `aggregate_scope`: `custom_fields` gains `food_tags`; `custom_entries` reads the flat `food_tags` array for that field (array-type guard, string elements only); typed food descriptors get `sentiment` NULL like predefined ones.

Not touched: `get_entity_decision_signals`, `normalize_phrase`, `phrase_key`, `valid_custom_phrase` (still 1–40 characters), `admin_list_decision_phrase_blocks`, both tables' data, the audit triggers, owners, grants. 12 functions before and after; only the two above differ.

## Intended behaviour changes (food entities only)
- A typed descriptor used by ≥2 reviewers, in a field with ≥3 respondents, is display eligible.
- Reviewers whose only valid food descriptors are typed now count as field respondents (can make predefined tags newly eligible).
- A predefined name typed with odd spacing (tabs, NBSP) now resolves to the predefined tag via the shared normalization (before: plain trim + lower-case only).
- Existing all-fields (`*`) blocks now also hide matching typed food descriptors. Production has 0 blocks today.
- Unchanged quirk, not introduced here: food descriptors of a food entity are read whatever the review's category.

## Results
| Check | Result |
|---|---|
| Local baseline source md5 = production (`aggregate_scope` b04e2212…, `admin_set` 259d7ebc…) | equal |
| Phase 12B assertions, before / after | 79/79 / 79/79 (1 intended expectation change: typed "custom" descriptor now returned) |
| Step 3B assertions, before / after | 91/91 / 91/91 (3 intended changes: 1 food expectation, 2 "invalid field" probes renamed) |
| Step 3B.1 assertions | 47/47 |
| Synthetic parity: the 14 non-food canonical types + 1 unknown type name + predefined-only food, typed food data present | 16/16 byte-identical |
| Real public data (49 entities, 65 reviews, 23 updates): production RPC = local Step 3B | 49/49 |
| Real public data, Step 3B vs 3B.1: non-food entities | 48/48 byte-identical |
| Real public data: the one reviewed food entity ("Classic burger", 1 review, no descriptors) | byte-identical |

Covered by the 47: `["Spicy","spicy","SPICY"]` → one vote for predefined Spicy, no typed tag; `["Garlicky","garlicky","GARLICKY"]` → one typed descriptor, one vote; mixed reconciliation and ordering; typed-only respondents; 2-reviewer/3-respondent gates; one spelling per reviewer before plurality; tie-breaks; malformed shapes (object, string, number, boolean, null, nested, blank, links, e-mail, phone, markup, 41 characters); 1- and 40-character entries valid; field isolation (food descriptor vs Highlight); non-food types ignore food descriptors; guest/Circle/private/draft/rejected end to end; guest, user and moderator refused; field and all-fields blocks hide without changing respondents or predefined tags; history rows; owner/hardening/grants unchanged.

**No live food entity gains a tag today**: of 3 food entities, one has a single review and none has typed descriptors. Food-category reviews with descriptors exist on `place` entities and stay out (Step 3C).

## Rollback (rehearsed)
- No food blocks: part 1 → `aggregate_scope` md5 back to b04e2212…, 12B 79/79, 3B 91/91; part 2 → every function (source, security, settings, grants) and the constraint equal the Step 3B baseline, unmodified 3B assertions 91/91, synthetic outputs byte-identical.
- With records (`liked`, `*`, `food_tags` blocks; 3 history rows): part 1 restores aggregation, 3 blocks / 3 history rows kept. Part 2 **refuses** (`Refusing schema rollback: 1 food_tags block(s) exist`), nothing changed. After an explicit separate unblock (recorded as history row 4), part 2 succeeds; the other 2 blocks and all 4 history rows remain.
- Re-applying the migration after a full rollback gives definitions identical to the first apply.

## Not verified (isolated stage)
- Superseded by the Deployment section below.
- Freshness is as Step 3B: a block applies on the next database read; an open page changes only on a real refetch (reload, revisit after 60 s, reconnect, review/follow change).

## Deployment (2026-12-11)
Before applying
- Installed source md5 equal to the tested baseline: `aggregate_scope` b04e2212…, `admin_set_decision_phrase_block` 259d7ebc…, `get_entity_decision_signals` e528ba4f…; field constraint as Step 3B; 0 blocks, 2 history rows.
- Guest RPC output saved for all 49 entities with public reviews; equal to the earlier fetch and to the locally tested Step 3B.1 output (49/49).

Applied: the tested file, unchanged (the migration file differs from `step3b1-migration.sql` only by the trailing newline), one transaction, through the migration tool.

After applying
| Check | Result |
|---|---|
| Installed `aggregate_scope` source md5 | d7b2ed82… = locally tested |
| Installed `admin_set_decision_phrase_block` source md5 | 7ca9e960… = locally tested |
| Other 10 functions (source, security mode, search path, grants, owner) | unchanged, equal to the tested listing |
| Field constraint | `'*','liked','could_be_better','best_for','food_tags'` |
| Tables: owner, RLS on, no client grants; 4 triggers | unchanged |
| Blocks / history rows | 0 / 2 (nothing deleted) |
| Guest RPC, after vs before, 49 entities | 49/49 byte-identical (48/48 non-food; the one reviewed food entity has no descriptors: respondents 0, no tags) |
| Guest RPC, after vs locally tested Step 3B.1 output | 49/49 |
| Kapoor's Cafe (place) | unchanged: Quite place 3, pricey 2, party 2 shown; roomy, charging hidden; no food group |
| Recommendation, repeat intent, rating, timeline, attributes, curated tags | covered by the byte-identical comparison above (guest scope) |
| Guest call to both admin RPCs, incl. `p_field = 'food_tags'` | 42501 refused |
| Owner-path takedown for the new field | a `food_tags` test entry was accepted by the live constraint and removed again; history now 4 rows (block/unblock `best_for:party` from Step 3B, block/unblock `food_tags:step3b1 deployment check`); 0 blocks remain |
| Frontend accepts the new shape (isolated fixture, no live reviews created) | 3 new tests: fail-closed parser passes a typed descriptor (custom id, null sentiment, null emoji); shown beside predefined ones in server order for food entities only; plain text, count, no badge; ineligible one hidden. entity-v4 + decision-signal tests 139/139, build OK |

Live data cannot demonstrate an eligible typed food descriptor today: 4 food entities exist, 1 has a public review, none has descriptors. No reviews were created to demonstrate it.

## Not verified
- Admin block/unblock/list with a real signed-in admin, and refusal for a real signed-in ordinary user or moderator, on the shared database: no session can be created for this project. Covered locally (role simulation) and, live, by the guest refusal and the owner path only.
- Signed-in (Circle) output after the change: guest scope only was compared live; Circle uses the same function and is covered by the local assertions.
- No browser check: no screen changed and there is nothing new to display.
- Hiding an eligible typed food descriptor by a block on live data: no such descriptor exists; verified locally only.
- The published site still serves an older build; nothing here depends on it.
