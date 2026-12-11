# Phase 13 Step 3B — recurring custom phrases

**Status: APPLIED to the shared database on 2026-12-11 (migration `20261211074712_c6328d4e…`). See "Deployment" at the end; the sections before it record the isolated verification done first.** The script is `docs/phase13/step3b-migration.sql`; everything below ran on a throwaway PostgreSQL 17.12 cluster (`bash scripts/phase13/step3b/run-local.sh`, locale en_US.UTF-8 as in production 17.6).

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

## Deployment (2026-12-11)
| Step | Result |
|---|---|
| Baseline before applying: installed source md5 of aggregate, reader, resolver | identical to the tested baseline (`8e4f90a7…`, `4e2c07fa…`, `08e82634…`) |
| Rollback | `docs/phase13/step3b-rollback.sql`; rehearsed locally: restores both functions to the baseline md5, removes Step 3B objects, Phase 12B 79 / 79 afterwards. It drops the history table, so export history first. |
| Local re-run immediately before applying | Phase 12B 79 / 79, Step 3B 91 / 91, real-data parity as before |
| Applied | one transaction through the migration tool, the reviewed script unchanged |
| Installed definitions | source md5 of all 9 new/replaced functions equals the locally tested ones (`aggregate_scope b04e2212…`, reader `e528ba4f…`); helpers and resolver untouched |
| Rights | private helpers and both tables: owner only, RLS on, no policies; reader: anon + authenticated; admin RPCs: authenticated only (role check inside); 4 triggers present |
| Live guest RPC, all 49 entities, after vs locally tested output | 49 / 49 identical |
| Live before vs after (custom tags and `source` removed) | 47 identical; 2 differ in respondents only (the two expected entities); recommendation, repeat intent, rating, timeline, attributes identical for all 49 |
| Eligible custom phrases on live data | only Kapoor's Cafe: "Quite place" 3 (Highlights), "pricey" 2 (Watch-outs), "party" 2 (Best For); "roomy", "charging" stay 1 and hidden; no curated/custom duplicates |
| Guest calls to both admin RPCs (live) | refused, 42501 |
| Browser, live data, guest, 1280 and 390 wide | desktop collapsed 3 / 2 / 3 with "pricey" and "party" visible and "Show 1 more mentions" revealing "Quite place"; phone collapsed 3 / 1 / 2 (six tags, all curated because they rank first), "Show 3 more mentions" reveals the three custom phrases; Show fewer works; plain text, no badge; no horizontal overflow; Trust Summary unchanged |
| Takedown on live data (owner path, because no signed-in session can be minted here) | blocked "party" for Best For 07:51–07:54 UTC: tag gone from the RPC and from a fresh page load; respondents 3 / 3 / 3 unchanged; every other tag and all 48 other entities unchanged; after unblocking, 49 / 49 identical to the post-deployment snapshot; history holds both rows (ids 1, 2) |
| Linter | 2 notes "RLS enabled, no policy" (intended: owner-only tables) and 2 warnings "signed-in users can execute SECURITY DEFINER" for the admin RPCs (intended: the admin check is inside and fails closed) |

### Freshness (measured in the browser with a controlled clock)
The decision-signals query has `staleTime` 60 s, no polling, and window-focus refetch is off app-wide. Measured request counts:
- page left open for 10 minutes: 0 new requests; tab refocused: 0;
- leaving the entity page and returning after more than 60 s: refetch; within 60 s: none (cached);
- full reload: refetch. Also refetches after a network reconnect and when a review or follow changes in that tab.

So a block applies to the next database read; **a page that is already open keeps showing the phrase until it is reloaded or revisited.** There is no maximum delay for an open tab.

### Operating a takedown (no admin screen yet)
- Scope: one field (`liked`, `could_be_better`, `best_for`) or all three (`*`); applies to every entity; typed phrases only, never curated tags. Matching ignores capitals and extra spaces.
- Verified path: the database owner adds or removes a row in `private_decision_engine.blocked_phrases` (ask in the Lovable chat, or run in the SQL editor):
  `INSERT INTO private_decision_engine.blocked_phrases(field, normalized_phrase, reason) VALUES ('*', private_decision_engine.phrase_key('the phrase'), 'why');`
  `DELETE FROM private_decision_engine.blocked_phrases WHERE field = '*' AND normalized_phrase = private_decision_engine.phrase_key('the phrase');`
  History: `SELECT * FROM private_decision_engine.blocked_phrase_audit ORDER BY id;` (owner-path entries have no actor).
- Admin RPC path (records the admin as actor): `admin_set_decision_phrase_block(p_phrase, p_blocked, p_field, p_reason)` and `admin_list_decision_phrase_blocks()` from a signed-in admin session. Not exercised on the live database.

### Still not verified on the live database
- The admin RPCs called by a real signed-in admin, and refusal for a real ordinary user and a real moderator (covered only in the isolated database: guest, identity-less, user, moderator, NULL role refused; admin allowed). Signed-in sessions cannot be minted for this project.
- Signed-in page view (Circle scope with custom phrases); guest view only.
- Published site: checked through the preview against the live database.

## Close-out (2026-12-11, frontend only)
- Phone selection (`mobileSelection`): each group keeps its first server-ranked mention; up to two places go to the reviewer-typed phrases with the most reviewers (one per group, never above a group limit, a typed group leader counts towards the two); remaining places go to the next server-ranked mention with the most reviewers, preferring the group showing fewest. Six in total. Desktop and expanded lists are unchanged server prefixes. Counts and eligibility untouched.
- Kapoor's Cafe, phone, preview against live data: Highlights "Great ambience 3, Quite place 3"; Watch-outs "Hard to find 3, pricey 2"; Best For "Family 3, Celebrations 3"; button "Show 3 more mentions"; expanded shows all nine in server order. Desktop: unchanged 3/2/3, button "Show 1 more mention".
- Tests: `bunx vitest run src/components/entity-v4` 127 passed (curatedHighlights 27, of which 9 new).
- Published site (https://common-groundz.lovable.app), guest: serves an older build — Trust Summary still shows "Circle Certified" and the "What Reviewers Mention" card is absent. Phase 13 frontend work is not published. NOT VERIFIED until published.
- Signed-in Overview/Circle: `lovable auth-session --self` refused (user-managed backend). Owner reports signing in and seeing custom tags. Circle scope not independently verified.
- Admin block/unblock by a real admin and refusal for a real ordinary user: NOT VERIFIED on live (same reason). Owner-level takedown path unchanged.
