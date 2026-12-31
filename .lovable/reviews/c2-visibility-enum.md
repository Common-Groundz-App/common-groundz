# C2 — proposed database enum retirement

**Proposal only. Not applied. C1 is independent of this migration.**

The full proposed SQL is in `.lovable/reviews/c2-visibility-enum.sql`. Submit through the database migration tool only after separate approval and rollback testing.

## Confirmed dependencies

- Four columns: `posts.visibility`, `reviews.visibility`, `reviews_backup.visibility`, `recommendations_backup.visibility`.
- Two Public defaults and two existing Public/Private validation constraints.
- Eight remaining access policies refer to these visibility columns or the enum. Preserve their exact conditions, roles and permissive/restrictive settings.
- Two dependent views: `entity_stats_v2` (materialized) and `eligible_user_entity_journeys`. Preserve their definitions, owners, grants, options, comments and the materialized view's two indexes.
- No functions accept or return the enum; no dependencies on its array type. Stored function bodies contain casts to the enum and will be rebound without changing their logic or permissions.
- The visibility guard trigger has no visibility-dependent WHEN clause. It remains installed, as do all review/edit-window/media/derived-data triggers.

## Proposed transaction

1. Lock all four tables; recheck dependencies and zero obsolete values immediately before conversion. Abort on unexpected dependencies, incompatible values or lock timeout.
2. Fingerprint all rows, including timestamps, to prove no review, Experience or backup data changed.
3. Capture dependent object definitions and permissions. Temporarily remove only the blocking policies, constraints and two views. RLS remains enabled throughout.
4. Rename the old enum, create Public/Private-only `recommendation_visibility`, cast the four columns through text, and restore defaults, constraints, policies, function bodies, views, grants, indexes and comments.
5. Drop the old enum with RESTRICT, never CASCADE. Any missed dependency aborts the whole transaction.
6. Verify unchanged row fingerprints and final enum values, and refresh the API schema cache. Regenerate database types through the migration tool.

## Compatibility and operational impact

- Public/Private request payloads and response strings remain identical. The published application already authors only these values; C1 removes remaining active branches. Existing Circle social features are unrelated.
- The four column conversions may rewrite tables and briefly block readers/writers. Use a quiet period; the proposal times out rather than waiting indefinitely.
- Recreating `entity_stats_v2` deliberately refreshes its snapshot using its unchanged public aggregation definition. The hourly refresh schedule is untouched; card totals may advance to the current snapshot at this point.
- No record deletion, backup deletion, historical migration rewriting, media pipeline changes or unrelated functionality repairs.

## Approval and verification gates

This draft is dependency-reviewed, **not executed or rollback-tested yet**. Approval to proceed with C2 must include a rollback rehearsal of the complete transaction before applying it. If rehearsal finds a missing dependency or compatibility issue, show the revised SQL before applying it.

Run before/after policy/grant comparisons and owner/non-owner/Public/Private access checks; assert unchanged rows/timestamps, defaults, validation rules, view definitions, index definitions, trigger ordering, function grants and schedules; check all existing privacy/lifecycle/search tests, the full suite and production build. Review Hub stays unpublished; Step 4 waits for C2 and D.

## Current rehearsal outcome — blocked, not accepted (2026-12-31)

The owner approved **rehearsal only**, not a committed migration. A non-committing
attempt with the full conversion and mandatory metadata comparisons was cancelled
by PostgreSQL while converting `reviews.visibility`: rebuilding its existing vector
index required **61 MB**, but `maintenance_work_mem` was **32 MB**. The attempt never
reached the post-conversion runtime assertions or final metadata comparison. No
migration was committed. Do not report A3/A4 runtime coverage as passed.

The attempt used a single exception-cancelled SQL block, **not the literal
`BEGIN ... ROLLBACK` runner the owner required**. This is a procedural deviation,
not an accepted rehearsal. Stop until a suitable executor is available with documented
single-connection transaction handling, no independent commit and no migration-history
write. The available tools do not establish that guarantee. Do not rerun via the data
change tool or use a successful migration call as a dry run.

### Changes made to the proposal (unrehearsed)

- Mandatory two-way before/after metadata comparison across the public schema and
  scheduled jobs, inside the transaction and before its final commit.
- Includes RLS/force-RLS, all policies, view definitions/owners/options/permissions,
  effective enum and function permissions including **grantor identities**, function
  definitions/settings, defaults, constraints/validation, indexes, triggers/order,
  publications and refresh schedules. Unexpected differences abort, never get normalized away.
- Additional metadata such as comments, index options/tablespaces and function safety
  settings are included. Recreated-object OIDs and the intentionally refreshed statistics
  data are not mistaken for unexpected changes.
- `.lovable/reviews/c2-visibility-rehearsal.sql` is a **draft**, with the same conversion
  and guards but a final literal `ROLLBACK`. Runtime fixtures still need to be added and
  run with the proven executor. This file is not a completed test.
- No memory setting was changed. A transaction-local resource adjustment or an isolated
  restore-based rehearsal needs evaluation and testing; do not silently drop an index,
  change its configuration or increase permanent database settings.

### Verification after the cancelled attempt

Independent reads before and after found:

| Item | Before | After |
|---|---:|---:|
| `posts` | 176 | 176 |
| `reviews` | 98 | 98 |
| `reviews_backup` | 39 | 39 |
| `recommendations_backup` | 14 | 14 |
| Journeys / relationships / review embeddings / embedding log | 0 / 1 / 88 / 407 | 0 / 1 / 88 / 407 |
| Enum | public, private, circle_only | public, private, circle_only |
| Enum OID | 35984 | 35984 |
| Security/structure comparison entries | 2276 | 2276 |
| Security/structure fingerprint | `92c1f9eaa02cb9b14f8bb1dd37052a19` | same |

All four table fingerprints matched exactly (every saved field, including timestamps).
Latest review/Experience timestamps also matched. The temporary old enum does not exist.
This evidence uses the attempt's comparison format; the strengthened proposal still
needs its own rehearsal.

**Exception disclosed:** the materialized statistics snapshot changed from 350 to 351
rows between the independent reads. Its definition, indexes, permissions and schedule
are unchanged; `cron.job_run_details` confirms the existing hourly refresh successfully
ran at 08:05, 09:05, 10:05, 11:05 and 12:05 UTC. Do not claim its contents stayed identical.

### Checks performed this turn

- Revised migration and literal-rollback draft: outer SQL and PL/pgSQL syntax checks passed.
- Existing targeted regressions: **6 files, 54 passed** (search privacy, server read privacy,
  derived-data authorization, Journey protection, search-scope isolation and authoring visibility).
- These tests are not live runtime validation of the converted enum schema. That validation
  remains blocked; no passing C2 rehearsal, full-suite or production-build claim is made.
- Only draft SQL, review notes, roadmap and project approval memory changed. No app code,
  Edge Function, generated type or historical migration was edited; no website publishing.

### Remaining gates (strictly C2)

1. Prove the literal rollback executor's transaction/no-independent-commit behaviour.
2. Address the vector-index rebuild resource requirement, disclose the exact SQL change,
   then rehearse the complete conversion plus runtime tests.
3. Runtime tests: Public/Private creation, editing, visibility and unpublishing/deletion;
   embedding eligibility and cooldown; version-checked summaries/relationships/Journeys;
   late-job rejection; owner/non-owner and guest access; actual statistics refresh; existing
   Circles readers. No Timeline Update changes and no unrelated repairs.
4. Verify a recent recoverable backup or PITR restore window **before any actual migration**.
   WAL archiving is active but does not prove backup availability or recoverability.
   The tools available here do not show the external project's backup inventory. The owner
   must confirm the successful backup timestamp or recoverable PITR interval in Supabase
   **Database → Backups** (https://supabase.com/docs/guides/platform/backups).
5. After literal rollback, repeat full metadata/permission/data/enum/timestamp checks.
   Separate ordinary scheduled snapshot refreshes from transactional changes.
6. Only after these pass, report results and request the owner's **final migration approval**.

The Review Hub stays unpublished; Step 4 waits for C2 and D. Deferred repairs, backup
tables, historical migrations, Timeline Updates and Circles features remain untouched.
