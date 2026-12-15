# Phase 13 Step 3C.4 — Closeout & profile freeze (2026-12-15)

Audit only. No database change, no new profile, no Google Places change, no refactor. No defect was found.

## 1. The five profiles

| Profile | Family id | Type | Selected by | New tags | Reused tags offered | Best For |
|---|---|---|---|---|---|---|
| Dining | `dining` | place | Legacy types restaurant, cafe, bakery, bar, meal_takeaway, meal_delivery | 5 | 7 | own subset of the general place list |
| Lodging | `lodging` | place | Legacy type lodging | 4 | 6 | general |
| Parks & Gardens | `outdoors` | place | Legacy type park | 4 | 6 | general |
| Haircare | `haircare` | product | Haircare category id | 7 | 1 | general |
| Skincare | `skincare` | product | Skincare category id | 4 | 4 | general |

Totals: 24 profile-only tags (13 place, 11 product). Attribute ratings are the same for every profile of a type.

## 2. Implementation audit (executed 2026-12-15)

- Active families: `dining`, `haircare`, `lodging`, `outdoors`, `skincare` — identical to the keys of
  `PROFILE_SUGGESTION_IDS`. Every `PROFILE_ADDITIONS` tag belongs to one of these five.
- Every active family has exactly one evidence source (provider types or a category mapping); no family is
  without one. Every suggested id resolves in the full vocabulary of its tag set.
- One resolver (`classifyEntity`) with unchanged precedence: verified admin override → category mapping /
  provider primary type → provider type list → canonical fallback. Mixed, unknown, missing or malformed
  evidence resolves to the canonical questionnaire. `nature_camping` and the other 11 place families stay
  inactive and are used only to detect conflicts.
- No profile, family or provider-type check exists outside `questionnaire/classification` and
  `vocabularies.ts` (the `skincare` / `haircare` strings elsewhere in `src` belong to the unrelated
  preferences feature). No TODO or temporary switch is left in the questionnaire folder.
- Not leftovers, kept on purpose: forward-compatibility `new` Places types (not returned today), inactive
  families, the per-step SQL, rollback and harness files under `docs/phase13` and `scripts/phase13`.

## 3. Backend / frontend parity (live, read-only)

- Live `private_decision_engine.canonical_definitions`: 354 rows across 15 entity types.
- Order-independent md5 fingerprint over id / type / field / kind / label / sentiment / emoji / position:
  live `c2899e8f700ee31dad35443547b62692` = app registry `c2899e8f700ee31dad35443547b62692`.
- Per-type counts identical: app 22, book 21, brand 20, course 18, event 20, experience 20, food 33, game 22,
  movie 24, others 17, place 38, product 32, professional 23, service 22, tv_show 22.
- Phrase blocks live: 0. Reviews live: 95, 9 with questionnaire answers; none stores any of the 24 profile
  tags.
- Compatibility evidence is the automated suite plus the isolated database runs recorded per checkpoint
  (functions byte-identical, public outputs identical before/after each vocabulary change, historical and
  malformed answers ignored safely, blocks hide typed phrases only). Full suite today: 147 files, 1,889
  passed, 3 skipped.

## 4. Manual signed-in checks — what the owner did and did not confirm

| Profile | Owner display check | Pick → save → reopen → edit | Tag visible in live public insights |
|---|---|---|---|
| Dining | Passed 2026-12-13 (Kapoor's Cafe and a new restaurant) | NOT verified (owner confirmed 2026-12-15: display only) | Not verified |
| Haircare | Passed 2026-12-14 (owner's signed-in acceptance) | Not separately recorded | Not verified |
| Lodging | Passed 2026-12-15 (Citrus Classic Bengaluru; Mulberry Shades stays general) | NOT verified | Not verified |
| Skincare | Passed 2026-12-15 (display only, owner confirmed) | NOT verified | Not verified |
| Parks & Gardens | Passed 2026-12-15 (Cubbon Park; Lalbagh not reported) | NOT verified | Not verified |

Automated tests and isolated database runs cover persistence and aggregation for all five; they are not manual
acceptance. No live review stores a profile tag, so nothing about these tags has been observed in production
data. The sandbox cannot sign in to this project.

## 5. Freeze

No further specialised tag profiles in Phase 13. This is a Phase 13 boundary, not a platform limit.

Future candidates, recorded only (not planned, not prioritised): the inactive place families — grooming &
wellness, fitness, culture, places of worship, camping & nature, entertainment, retail, transit, health care,
automotive, local services, education, civic; product categories Personal Hygiene and Beauty & Personal Care.
Deferred separately: restaurant dish capture, profile-specific Best For, the move to the newer Google Places
service (primary-type rule to be re-checked then), an admin screen for phrase blocks, republishing the site.
