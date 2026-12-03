# Phase 12B — executable migration approval package

## Status

The complete migration is prepared and locally executed successfully. **It has not been applied to the shared Supabase database.** The mandatory-recommendation prerequisite and all Phase 13 presentation remain unchanged.

Approval file: `docs/phase12b/decision-signals.sql` (complete SQL including all 330 canonical definitions and helper functions).

## Available verification results

| Check | Actual result |
|---|---|
| Isolated PostgreSQL 17 migration execution | PASS, including function creation and grants |
| Self-counting SQL assertions | **79 PASS / 0 FAIL / 0 SKIP**, expected unique assertion count enforced |
| Actual PostgreSQL `anon` and `authenticated` roles | RPC calls, Circle isolation and private access denial passed |
| Vocabulary loaded into local PostgreSQL vs app registry | **330 normalized definitions match**, across all 15 canonical types |
| Focused Vitest vocabulary tests | **9 passed** |
| Full Vitest | **136 files; 1,493 passed / 3 skipped / 0 failed** |
| Automatic preview build | **build OK**, latest inspected entry 2026-12-03T09:18:05Z |
| Standalone TypeScript / production build commands | **Not run**: environment instructions prohibit manual builds/typechecks; automatic build is not a separate production-build or typecheck result |

The three full-suite skips predate this package; they are not SQL skips. SQL fixtures and result rows rolled back; no live records were touched, no live-table triggers disabled, no external embedding/media calls made.

## Implemented SQL

- Private canonical definitions indexed by **entity type + field/group + stored ID**. Includes curated `liked`, `could_be_better`, `best_for`, Food `food_tags`, all applicable attributes, and actual repeat-intent choices.
- Generated from existing app registries; parity includes kind, label, sentiment, emoji and ordinal, and detects missing/extra definitions. No historical `stood_out` vocabulary is treated as consensus.
- Strict v1 questionnaire envelope extraction: JSON numeric version 1, matching canonical type, object answers. Invalid, unsupported and mismatched envelopes contribute no questionnaire-derived signals.
- Safe attribute/rating helper checks JSON number type, exact integer integrity and 1–5 range **before integer conversion**. Strings, booleans, arrays, objects, fractions, out-of-range and very large numbers are safely ignored.
- Public/published roots only; deleted and rejected entities excluded, **approved and pending entities included**. This corrects the earlier overly broad suggestion to check only `is_deleted`: live public entity policy explicitly distinguishes approved/pending from rejected entities. Owner/admin-only exceptions do not seed public decision signals.
- One linked root per reviewer/entity, backed by the existing `reviews_one_per_user_entity` index.
- Latest qualifying non-null Timeline recommendation event, ordered by creation timestamp then ID; explicit `yes/maybe/no` and historical `auto` qualify. Null/omitted history preserves the previous stance.
- Existing `resolve_review_recommendation` is reused without modification. Explicit counts use intent **and explicit provenance**, not its inferred boolean.
- **Unknown rating without explicit intent is counted as unknown**. The existing resolver's `COALESCE(...,0)` boolean remains untouched for compatibility; the new engine checks valid rating availability before counting inferred outcomes. No blended recommendation percentage is introduced.
- Repeat intent uses `yes/maybe/no`, with invalid responses excluded; course is nonapplicable.
- Canonical persisted `latest_rating ?? rating`, safely validated; five Connected Rings distribution counts, respondent count and one-decimal average.
- Timeline depth counts update existence and total updates independently of recommendation presence; updates inherit parent publication eligibility and are physically removed on deletion. Identity-mismatched updates are excluded.
- Community includes every eligible public root; Circle is its followed-author subset using `auth.uid()` and the existing direct follows graph. Guest Circle is `null`.
- Recommendation/repeat percentages are `null` below three respective valid respondents, with raw counts retained and independent eligibility flags. Circle uses its own denominators/gates.
- Curated field respondents are distinct reviewers with at least one recognized curated pick. Empty, custom-only, retired-only and malformed fields do not enter curated-consensus denominators. Tags are display-eligible at two distinct reviewers within at least three field respondents; duplicate picks count once. Custom arrays never seed curated consensus.
- Food descriptors use the separate `metadata.food_tags` contract and case-insensitive matching to canonical stored labels; they do not depend on the questionnaire envelope. Unrecognized custom food descriptors are retained in storage but excluded from consensus.
- Attributes return canonical averages and per-attribute respondent counts. No new arbitrary thresholds or confidence labels are invented for raw rating, attribute or depth summaries.
- Complete zero-review/ineligible-entity payloads with zero counts, null rates/averages, empty signal lists; guest Circle null and authenticated empty Circle object.
- Only the public RPC is executable by `anon`/`authenticated`; private schema/table/helpers have no API-role grants. Explicit `PUBLIC` execution revocation, qualified objects, empty search paths and explicit postgres ownership.

## Numerical and compatibility evidence

The executed six-root fixture produced:

- Explicit Yes/Maybe/No: **1 / 1 / 1**; denominator **3**, Yes rate **33.3%**.
- Inferred Yes/No/unknown: **1 / 1 / 1**; populations reconcile to **6** roots.
- Repeat Yes/Maybe/No: **1 / 1 / 1**, denominator **3**.
- Current ring distribution **[1, 1, 0, 1, 2]**, five valid ratings, mean **3.4**.
- Timeline depth: **2 roots with updates / 4 updates**, including null recommendation events.
- Canonical story attribute: **3 respondents / average 4.0**, malformed and retired attributes excluded.
- Circle: **3 eligible explicit respondents / 33.3% Yes**, with followed private/draft reviews excluded.

Tests also executed Root Yes → Timeline No → later Null, Root Yes → Timeline Auto → lower persisted current rating, Auto deletion restoring root intent, Timeline intent edits, visibility transitions, account switching, one/two/three-respondent gates, curated duplicate/custom isolation, malformed JSON, Food labels and empty/rejected/deleted entities.

## Limitations and post-approval work

**Local SQL verification is not shared-database deployment verification.** The isolated database mirrors relevant inspected column types, enum values and the unique-review invariant, and loads the exact checked-in resolver definition confirmed against a read-only live inspection. It does **not** clone the complete production RLS/trigger/auth stack. Lifecycle fixtures explicitly set the canonical persisted rating; they do not prove live rating-recomputation triggers or concurrent transactions. PostgreSQL roles were actually switched locally; identity claims were supplied separately. No genuine Supabase API user sessions were exercised.

After approval:

1. Apply this exact SQL through the migration tool, then verify the installed definitions, privileges and vocabulary on the shared database.
2. Implement TypeScript contracts, `decisionSignalService`, viewer-isolated TanStack Query hook and its tests. This is deliberately **held until SQL approval**, as requested.
3. Cover the full invalidation matrix: Review create/edit/delete/publish/status/visibility; Timeline create/edit/delete; follow/unfollow for the acting viewer. Cancel obsolete reads and reject late results on mutation/session changes; remove previous-viewer cache partitions on account switch/logout. Reuse existing successful-write review/follow events, without Phase 13 UI integration.
4. Execute authorized production-compatible numerical/lifecycle/role checks with safe fixtures and explicitly report unavailable API-session/concurrency evidence. Do not reuse the local bootstrap script against shared data.

Phase 12B is **not marked complete** yet. Phase 12C shared-environment verification and Phase 13 UI remain pending.

## Reproduction

- Regenerate exact SQL: `bun scripts/phase12b/build-migration.ts`.
- Focused suite: `bun run test -- src/services/__tests__/decisionSignals.test.ts --maxWorkers=2`.
- Full suite: `bun run test -- --maxWorkers=2`.
- Local PostgreSQL script: `bash scripts/phase12b/run-local.sh`, using only the isolated PG17 Unix socket at `/tmp/phase12b-pg/socket`, port 55432. A running temporary instance is required; the script never uses managed PG environment credentials.
- Registry/database parity: export the private definition rows as JSON under authorized local/admin access, then `bun scripts/phase12b/check-database-parity.ts <export.json>`.
