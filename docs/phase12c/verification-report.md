# Phase 12C verification report

Status (2026-12-04): PASS for Phase 12C's development acceptance, with explicitly qualified evidence and carried-forward release gates. GO for Phase 13 development; NO-GO for production rollout until the release gates below are closed.
The authenticated Circle blocker is closed by user-provided real-browser screenshots, not an agent-operated authenticated API run. This is not a blanket claim that every test passed live.
Entity V4, its hooks and Phase 12B SQL are unchanged; the new hook stays unmounted on Entity V4 and runs only in the isolated development diagnostics.

## 1. Metric mapping (existing V4 source -> deployed contract)
| V4 metric | Current source / rule | Decision-signal path | Class |
|---|---|---|---|
| Review count | `get_entity_live_stats.review_count` (canonical latest per author, public, published, live entity) | `community.total_reviews` | Equivalent |
| Overall rating | `get_entity_live_stats.average_rating` (effective rating, 1dp) | `community.rating.average` (+`respondents`) | Equivalent after 1dp rounding |
| Rating breakdown | `useTrustMetrics` (all public published rows, floor(effective), % of rows) | `community.rating.distribution` / `respondents` | Equivalent while authors have one public review |
| Circle rating | `get_circle_rating` (canonical, followed authors) | `circle.rating.average` | Sample parity verified for two followers; not universal equivalence |
| Recommending count | `is_recommended` flag in live stats | `recommendation.yes/maybe/no` + `inferred_*` | Expected difference (explicit vs flag/inferred) |
| Circle Certified | rating >= 4 share | `circle.recommendation.yes_rate` | Expected difference — keep separate |
| Rating Evolution, contributor avatars | `useTrustMetrics`, `useCircleRating` | none | Keep existing |
| — | — | `timeline.reviews_with_updates/total_updates`, `repeat_intent`, `curated`, `attributes` | New capability |

Note: `get_overall_rating` (counts private rows, raw rating) exists in the DB but the prior call-site audit found no Entity V4 caller. Its API privileges are unsafe regardless of UI usage; see section 6.

## 2. Results (outcome | evidence source)
| Check | Outcome | Evidence |
|---|---|---|
| Count parity, 6 entities (7/3/3/2/2/1 reviews) | PASS | Live guest API |
| Average parity (1dp), same 6 | PASS | Live guest API |
| Distribution parity, same 6 | PASS | Live guest API + REST rows |
| Missing entity -> ineligible, zero payload, null Circle | PASS | Live guest API |
| Guest `circle: null` | PASS | Live guest API |
| Recommending count vs explicit | EXPECTED DIFFERENCE (e.g. Isha: flag 5; explicit 1 No, inferred 5 Yes/1 No) | Live guest API |
| Circle per-viewer values (two followers + empty-Circle viewer) | PASS: RS 4.3 / 3; Hana 2.7 / 3; Anitha no rating / 0, matching prior independent references | User-provided real-browser screenshots; prior read-only SQL reference. The additional 3.3 reference viewer was not exercised |
| Community consistency across these viewers and guest | PASS: all show 3.6 / 7 reviews, 7 rating respondents, 9 updates, explicit No 1, inferred Yes 5 / No 1 | Four user-provided real-browser screenshots |
| Viewer keys and cache partitions at capture | PASS: distinct viewer keys, guest key, zero other-viewer partitions in all four captures | User-provided real-browser diagnostic telemetry; not a full cache dump or network trace |
| Signed-in to guest transition, settled state | PASS: Guest/null and zero other-viewer partitions after recorded signed-in-to-guest transition | `Logged_out-2.png` transition log and settled UI. Does not prove absence of a transient frame or late-response race |
| Direct account A-to-B switch in one runtime | UNVERIFIED live; PASS mocked | Separate account screenshots do not establish a same-runtime switch; existing frontend tests cover it with mocks |
| Private-review exclusion in the new engine | PASS local eligibility tests and prior SQL audit; no dedicated live private-review fixture exercised | Local PG17 tests / prior deployment audit. Matching public totals alone do not prove every private-data exclusion path |
| Simulated identity in shared DB | UNVERIFIED — tool did not resolve auth.uid(); mismatch guard aborted, no comparison trusted | Shared-DB attempt |
| Role grants, Circle scoping, Auto reset, NULL events, explicit override, Timeline physical DELETE, visibility, eligibility, empty payload | PASS (79/79) | Local PG17 role test (simulated claims) |
| Vocabulary parity 330 defs / 15 types | PASS | Local PG17 DB load |
| Viewer-keyed cache, guest fail-closed, review/Timeline refetch, follower-only follow invalidation, account switch/logout purge, late-response drop | PASS (6/6) | Mocked frontend test |
| Live follow/unfollow invalidation | UNVERIFIED live; PASS mocked | No follow/unfollow sequence in supplied captures; prior mocked hook/bridge tests |
| Delayed response across logout/account switch | UNVERIFIED live; PASS mocked | No delayed network response in supplied captures; prior mocked late-response tests |
| Shared-environment review/Timeline/visibility lifecycle | UNVERIFIED shared; PASS local | No shared fixtures or writes; local PG17 tests include physical Timeline DELETE |
| Legacy rating API private-data safety | FAIL | Fresh read-only installed-definition and effective-grant audit; see section 6 |

### Supplied real-browser evidence (reviewed 2026-12-04)

All captures identify `get_entity_decision_signals(p_entity_id)` + `useEntityDecisionSignals`, report RPC success, and show Vite development mode (`DEV=true`, `PROD=false`). The entity is Isha Foundation Chikkaballapura, slug `isha-foundation-chikkaballapura`, UUID `07b442e4-4294-4535-972c-d67622714341`.

| Source screenshot | Viewer | Community average / reviews | Circle average / reviews / respondents / updates | Capture telemetry |
|---|---|---|---|---|
| `12c.png` | Rishabh Sr (RS) | 3.6 / 7 | 4.3 / 3 / 3 / 3 | Viewer-specific key; other partitions 0; success/idle |
| `hana.png` | Hana Li | 3.6 / 7 | 2.7 / 3 / 3 / 6 | Different viewer-specific key; other partitions 0; success/idle |
| `anitha.png` | Anitha Sr | 3.6 / 7 | No ratings / 0 / 0 / 0 | Authenticated empty population, not guest null; other partitions 0 |
| `Logged_out-2.png` | Guest | 3.6 / 7 | `circle: null` | Guest key; other partitions 0; transition log: signed-in 11:49:32 → guest 11:52:11 |

Source files were supplied under `/mnt/user-uploads/projects/1ce0faa5-5842-4fa5-acb5-1f9e3bdad6b9/`. Screenshot clocks are displayed browser times, not independently verified UTC timestamps. Evidence is accepted as user-operated genuine browser sessions using the known read-only harness; no passwords, tokens or session material were requested. Screenshots show aggregate values, not followed-author membership lists or raw network payloads. Anitha's empty Circle is consistent with the prior non-follower reference; not following the entity itself would not establish this condition.

The authenticated blocker required two real follower sessions and one empty/non-following Circle session against independent references, plus guest isolation. These captures satisfy that acceptance requirement. They do not establish new recommendation precedence, repeat-intent, private-fixture, mutation or race results beyond existing local evidence.

## 3. Latency / payload (live guest, 10 warm calls each)
Decision signals p50 150–166 ms, p95 157–437 ms; live stats p50 148–159 ms. Cold first call ~270–445 ms.
Network RTT dominates (~150 ms); server cost is comparable at current volumes (max 7 reviews/entity).
Payload 863–988 bytes (eligible), 651 bytes (missing). No large-volume fixture exists — UNVERIFIED at scale.

## 4. Phase 13 loading recommendation
Load signals in parallel and non-blocking under the existing header; keep header on live stats; skeleton per insight block.

## 5. Sign-off and follow-up classification

**Phase 12C development acceptance: PASS / recommend close. Phase 13 development: GO. Production rollout: NO-GO pending release gates.** The new engine's authenticated sample calculations, guest behavior and settled viewer isolation now have real-browser evidence. Existing local security, resolver and cache tests remain local evidence; they have not been reclassified as live. No completed parity, latency or local database tests were repeated for this report update. No Phase 13 implementation is authorized by this sign-off.

| Follow-up | Phase 13 development | Production rollout requirement |
|---|---|---|
| Live follow/unfollow event invalidation and sanctioned review/Timeline/visibility mutation freshness | Non-blocking; isolated tests already pass | Required end-to-end acceptance before enabling the consumer; use an isolated environment or explicitly sanctioned safe existing data, not public test reviews |
| Same-runtime account switch and delayed-response logout/switch isolation | Non-blocking with existing mocked guards | Required privacy release acceptance; record old request completion and verify no previous-viewer data returns |
| Shared-environment lifecycle | Non-blocking; local physical DELETE and resolver tests pass | Obtain equivalent deployed-stack evidence in a safe isolated environment; production mutation testing is not required and rollback side effects must not be assumed safe |
| High-volume latency | Non-blocking, as approved by user | Benchmark separately before wider launch; current six-entity timing is not a scale claim |
| Full production artifact / diagnostics exclusion | Non-blocking; gate unit and isolated production-transform evidence pass | Verify actual release artifact excludes diagnostic registration/import; independent full build was not previously run |
| Legacy `get_overall_rating` private-data exposure | Does not invalidate the new engine or block presentation development | Launch-blocking privacy defect; resolve and verify API authorization/eligibility before rollout |

Previous harness checks: 14 focused tests passed; full Vitest 1,507 passed / 3 skipped; automatic preview build OK. These are prior results, not reruns for this documentation-only update. The user screenshots establish controlled development access; they do not establish that hosted preview permits the route, nor justify relaxing the strict production gate.

## 6. Legacy `get_overall_rating` privacy audit (2026-12-04)

**Outcome: FAIL — accessible legacy aggregate can include Private published reviews. Evidence: fresh read-only shared-database catalog query.**

Installed `public.get_overall_rating(p_entity_id uuid)` is `SECURITY DEFINER`, with `search_path=public`. Its definition computes `ROUND(AVG(rating), 1)` from `public.reviews` using only `entity_id = p_entity_id AND status = 'published'`; there is no Public visibility filter. Effective `EXECUTE` and public schema `USAGE` privileges are true for both `anon` and `authenticated`. Thus lack of an Entity V4 caller does not isolate the function from API callers, and owner-level execution can bypass ordinary caller RLS. This exposes aggregate private-review information, not reviewer identities.

The audit did not call this RPC, create a private fixture or retrieve private review contents. Evidence establishes the unsafe installed definition and effective database authorization, not a new browser/PostgREST response capture. No SQL or grants were changed. Carry as a launch-blocking defect requiring a separately scoped fix and authorization/eligibility verification; do not substitute this function for any new or existing V4 metric.

## 7. Security follow-up: legacy `get_overall_rating` — RESOLVED (2026-12-04)
- Pre-check (live catalog, immediately before execution): exactly one overload `public.get_overall_rating(uuid)`, 0 pg_depend dependents; 0 references in views, matviews, routines, Edge Functions, `src/`.
- Migration: `DROP FUNCTION IF EXISTS public.get_overall_rating(uuid) RESTRICT;` (no CASCADE).
- Post-check (live API, anon): `get_overall_rating` → 404 PGRST202 (absent); `get_entity_live_stats` (Isha) → 7 reviews / 3.6 / 5 recommending [200]; `get_entity_decision_signals` → community 3.6/7, circle null [200].
- Unchanged: Entity V4, Phase 12B SQL, reviews, Timeline Updates, triggers, RLS.
- Limitation: catalog audit cannot rule out unknown external scripts; none known.
