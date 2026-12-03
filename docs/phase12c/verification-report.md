# Phase 12C verification report

Status: PARTIALLY VERIFIED. Blocker for full sign-off: live authenticated Circle API with real sessions.
Entity V4, its hooks and Phase 12B SQL are unchanged; the new hook stays unmounted.

## 1. Metric mapping (existing V4 source -> deployed contract)
| V4 metric | Current source / rule | Decision-signal path | Class |
|---|---|---|---|
| Review count | `get_entity_live_stats.review_count` (canonical latest per author, public, published, live entity) | `community.total_reviews` | Equivalent |
| Overall rating | `get_entity_live_stats.average_rating` (effective rating, 1dp) | `community.rating.average` (+`respondents`) | Equivalent after 1dp rounding |
| Rating breakdown | `useTrustMetrics` (all public published rows, floor(effective), % of rows) | `community.rating.distribution` / `respondents` | Equivalent while authors have one public review |
| Circle rating | `get_circle_rating` (canonical, followed authors) | `circle.rating.average` | Equivalent (live auth check pending) |
| Recommending count | `is_recommended` flag in live stats | `recommendation.yes/maybe/no` + `inferred_*` | Expected difference (explicit vs flag/inferred) |
| Circle Certified | rating >= 4 share | `circle.recommendation.yes_rate` | Expected difference — keep separate |
| Rating Evolution, contributor avatars | `useTrustMetrics`, `useCircleRating` | none | Keep existing |
| — | — | `timeline.reviews_with_updates/total_updates`, `repeat_intent`, `curated`, `attributes` | New capability |

Note: `get_overall_rating` (counts private rows, raw rating) exists in the DB but no Entity V4 code calls it.

## 2. Results (outcome | evidence source)
| Check | Outcome | Evidence |
|---|---|---|
| Count parity, 6 entities (7/3/3/2/2/1 reviews) | PASS | Live guest API |
| Average parity (1dp), same 6 | PASS | Live guest API |
| Distribution parity, same 6 | PASS | Live guest API + REST rows |
| Missing entity -> ineligible, zero payload, null Circle | PASS | Live guest API |
| Guest `circle: null` | PASS | Live guest API |
| Recommending count vs explicit | EXPECTED DIFFERENCE (e.g. Isha: flag 5; explicit 1 No, inferred 5 Yes/1 No) | Live guest API |
| Circle per-viewer values (3 followers + non-follower) | UNVERIFIED live; reference computed: 3.3/4.3/2.7 (n=3), 0 | Read-only SQL reference |
| Simulated identity in shared DB | UNVERIFIED — tool did not resolve auth.uid(); mismatch guard aborted, no comparison trusted | Shared-DB attempt |
| Role grants, Circle scoping, Auto reset, NULL events, explicit override, Timeline physical DELETE, visibility, eligibility, empty payload | PASS (79/79) | Local PG17 role test (simulated claims) |
| Vocabulary parity 330 defs / 15 types | PASS | Local PG17 DB load |
| Viewer-keyed cache, guest fail-closed, review/Timeline refetch, follower-only follow invalidation, account switch/logout purge, late-response drop | PASS (6/6) | Mocked frontend test |
| Real-browser freshness | UNVERIFIED (hook unmounted by design) | — |

## 3. Latency / payload (live guest, 10 warm calls each)
Decision signals p50 150–166 ms, p95 157–437 ms; live stats p50 148–159 ms. Cold first call ~270–445 ms.
Network RTT dominates (~150 ms); server cost is comparable at current volumes (max 7 reviews/entity).
Payload 863–988 bytes (eligible), 651 bytes (missing). No large-volume fixture exists — UNVERIFIED at scale.

## 4. Phase 13 loading recommendation
Load signals in parallel and non-blocking under the existing header; keep header on live stats; skeleton per insight block.

## 5. Remaining sign-off blockers
1. Live authenticated Circle API for >= 2 real viewers plus a non-follower (needs authorized test sessions).
2. Shared-environment lifecycle remains covered only locally (no production-visible fixtures created, by design).
3. Scale latency unmeasured.
