# Phase 13 Step 3B — recurring custom phrases (draft verified in isolation, 2026-12-11)

**Status: NOT applied to the shared database.** The draft is `docs/phase13/step3b-migration.sql`; everything below ran on a throwaway PostgreSQL 17.12 cluster (`bash scripts/phase13/step3b/run-local.sh`, locale en_US.UTF-8 as in production 17.6).

## Decisions fixed in this draft
- **Scope of aggregation:** custom entries of `liked`, `could_be_better`, `best_for` only. `food_tags` path is unchanged (Step 3B.1).
- **Normalization (one helper for phrases, curated labels and blocks):** NFC, zero-width characters removed, every whitespace run including tabs, newlines and Unicode spaces collapsed to one space, trimmed; grouping key is the lowercase of that. PostgreSQL `\s` does not match a non-breaking space, so the class is explicit. No stemming, spelling or punctuation changes.
- **Structural validity** follows the composer contract (non-blank, at most 40 characters; one-character entries allowed) and rejects links, e-mail addresses, runs of 9+ digits, markup and control characters. It is not a judgement that a phrase is appropriate.
- **Participation vs display:** a reviewer with a curated pick or a structurally valid custom phrase is a field respondent. A block hides the phrase only; respondents and other tags do not change.
- **Curated match:** a typed phrase equal to a curated label or code in the same field becomes that curated tag (first by ordinal, id — the composer's rule); a reviewer who also selected it counts once.
- **Custom id:** `custom:<field>:<hex SHA-256 of UTF-8 "<field>:<key>">` (full digest).
- **Label:** each reviewer contributes one spelling (their first entry); the most used spelling wins, then earliest review, lowest review id, byte order.
- **Payload:** each tag gains `source: 'canonical' | 'custom'`; nothing else is added. Review id and creation time are passed internally for tie-breaks and never returned.
- **Block scope:** one field or all three fields; not per entity. Blocks apply to custom phrases only; curated tags are managed in the canonical registry.
- **History:** triggers record every block and unblock (also owner-side entries) in an append-only table; edits, deletes and truncation are refused.
- **Freshness:** a block applies to the next database read. The page caches decision signals for 60 seconds, so an open page can show the phrase until it refetches or reloads. Not instant.
- **Management:** two admin-only RPCs (`admin_set_decision_phrase_block`, `admin_list_decision_phrase_blocks`). No admin screen in this step.

## Database objects in the draft
New: functions `private_decision_engine.normalize_phrase`, `phrase_key`, `valid_custom_phrase`, `blocked_phrases_audit`, `blocked_phrase_audit_append_only`; tables `private_decision_engine.blocked_phrases`, `blocked_phrase_audit` with four triggers; `public.admin_set_decision_phrase_block`, `public.admin_list_decision_phrase_blocks`.
Replaced: `private_decision_engine.aggregate_scope(jsonb,text)` (two extra input columns; the tag-counting block only) and `public.get_entity_decision_signals(uuid)` (three changed lines passing review id and creation time). Recommendation, repeat intent, rating, timeline, attributes, eligibility, visibility and Circle code is byte-identical.

## Results
| Check | Result |
|---|---|
| Installed functions before the draft, local vs production (md5 of source for aggregate, reader, resolver) | identical: `8e4f90a7…`, `4e2c07fa…`, `08e82634…` |
| Draft applies in a single transaction | PASS |
| Phase 12B assertions on current functions | 79 / 79 |
| Phase 12B assertions on new functions | 79 / 79, with one expectation updated (below) |
| Step 3B assertions | 91 / 91 |
| Production guest RPC vs local current functions on the copied public data (49 entities, 65 public reviews, 23 updates) | 49 / 49 identical |
| Current vs draft on that data, custom tags and `source` removed | 47 identical, 2 differ only in respondents (below) |
| Normalization and validity expressions run read-only on production 17.6 | same results as local |
| Frontend: 2 new custom-phrase tests; full suite | 1,565 passed / 3 skipped |

Step 3B assertions cover: whitespace/Unicode/case normalization; negation, spelling and punctuation kept; valid and invalid examples (`dine-in`, `check-in`, `co-working`, `24/7`, `<3` valid; links, e-mail, phone, markup invalid); SHA-256 id; curated collisions; one count per reviewer; field isolation; custom-only respondents; invalid-only not counted; ordering; label ties; repeat-run and reversed-input determinism; no identity leakage; private/unpublished/wrong-category/rejected/deleted exclusion; guest and signed-in Circle; food descriptors unchanged; guest, identity-less, user, moderator and NULL-role refusal; block, re-block, unblock; unchanged respondents under a block; history content and immutability; grants.

## Intended behaviour changes
1. **Typed curated code/label now counts for the curated tag.** The Phase 12B fixture stores custom `strong_acting`; it now adds to "Strong acting" (2 liked tags instead of 1). That one expectation is rewritten at run time; the checked-in Phase 12B file is untouched.
2. **Respondents include custom-only reviewers.** On current public data this changes two entities, with nothing newly displayed: `dd4ae0c0…` (liked, best_for, could_be_better 0 → 1) and `ddd6416d…` (liked 0 → 1).
3. **Kapoor's Cafe** would gain: Highlights "Quite place" 3; Watch-outs "pricey" 2; Best For "party" 2. "roomy" and "charging" stay at 1 and hidden. All existing tags and counts are unchanged.

## Not verified
- Nothing has run on the shared database; the admin RPCs have not been called by a real signed-in admin.
- No browser check of real custom chips (they do not exist until the draft is applied).
- `private_decision_engine` tables are owner-only; operating blocks today needs an admin session calling the RPC or the owner's SQL editor.
