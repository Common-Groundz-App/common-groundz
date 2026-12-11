# Phase 13 Step 3B.1 — typed food descriptors (isolated verification)

Status: **draft, not applied to the shared database.** Everything below ran on a throwaway PostgreSQL 17 cluster (`scripts/phase13/step3b1/run-local.sh`), 2026-12-11.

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
| Synthetic parity: 15 non-food types + predefined-only food, typed food data present | 16/16 byte-identical |
| Real public data (49 entities, 65 reviews, 23 updates): production RPC = local Step 3B | 49/49 |
| Real public data, Step 3B vs 3B.1: non-food entities | 48/48 byte-identical |
| Real public data: the one reviewed food entity ("Classic burger", 1 review, no descriptors) | byte-identical |

Covered by the 47: `["Spicy","spicy","SPICY"]` → one vote for predefined Spicy, no typed tag; `["Garlicky","garlicky","GARLICKY"]` → one typed descriptor, one vote; mixed reconciliation and ordering; typed-only respondents; 2-reviewer/3-respondent gates; one spelling per reviewer before plurality; tie-breaks; malformed shapes (object, string, number, boolean, null, nested, blank, links, e-mail, phone, markup, 41 characters); 1- and 40-character entries valid; field isolation (food descriptor vs Highlight); non-food types ignore food descriptors; guest/Circle/private/draft/rejected end to end; guest, user and moderator refused; field and all-fields blocks hide without changing respondents or predefined tags; history rows; owner/hardening/grants unchanged.

**No live food entity gains a tag today**: of 3 food entities, one has a single review and none has typed descriptors. Food-category reviews with descriptors exist on `place` entities and stay out (Step 3C).

## Rollback (rehearsed)
- No food blocks: part 1 → `aggregate_scope` md5 back to b04e2212…, 12B 79/79, 3B 91/91; part 2 → every function (source, security, settings, grants) and the constraint equal the Step 3B baseline, unmodified 3B assertions 91/91, synthetic outputs byte-identical.
- With records (`liked`, `*`, `food_tags` blocks; 3 history rows): part 1 restores aggregation, 3 blocks / 3 history rows kept. Part 2 **refuses** (`Refusing schema rollback: 1 food_tags block(s) exist`), nothing changed. After an explicit separate unblock (recorded as history row 4), part 2 succeeds; the other 2 blocks and all 4 history rows remain.
- Re-applying the migration after a full rollback gives definitions identical to the first apply.

## Not verified
- Nothing has run against the shared database; admin functions with a real signed-in admin remain unverified there (as in Step 3B).
- No browser check: no frontend file changed and no live food entity has eligible descriptors to show.
- Freshness is as Step 3B: a block applies on the next database read; an open page changes only on a real refetch (reload, revisit after 60 s, reconnect, review/follow change).
