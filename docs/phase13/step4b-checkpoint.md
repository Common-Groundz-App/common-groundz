# Phase 13 Step 4B — category-specific detailed ratings

Status 2026-12-21: Step 4B.1 done in the preview. Step 4B.2 applied to the shared database after owner approval and verified (356 definitions; row fingerprint 06c35d4d991980a4d6a490f187d5e70c equals the isolated post-apply state). Step 4B.3 done 2026-12-21: both details live in the preview, temporary gate removed (see the last section). Not published.

## Step 4B.1 — what changed

- `src/components/profile/reviews/questionnaire/attributeProfiles.ts` (new): canonical defaults, full catalog, profile subsets, resolver, the single temporary gate `NEW_ATTRIBUTES_ACTIVE = false`.
- `registry.ts`: the attribute field carries `getAttributeCatalog(type)`; `ATTRIBUTE_RATINGS` re-exported unchanged.
- `QuestionnaireSections.tsx`: prompts `getProfileAttributes(activeProfile, config.key)`.
- `EntityTabsContent.tsx` → `RatingsAndTrustCard` (`displayAttributes`) → `attributeRatingRows`: presentation filter and order only; averages and counts untouched.
- `envelope.ts`, `readerDetails.ts`, classification, ConnectedRingsRating, Decision Signals SQL: unchanged.
- `scripts/phase12b/registry.ts` / `check-database-parity.ts`: optional preview of the vocabulary with the gate on (`--activated`).

| Profile | Gate off (now) | Gate on (after 4B.2 + 4B.3) |
|---|---|---|
| Dining | Atmosphere, Cleanliness, Service | Food quality, Service, Cleanliness, Atmosphere |
| Lodging | Atmosphere, Cleanliness, Service | Room comfort, Cleanliness, Service |
| Parks & Gardens | Atmosphere, Cleanliness | Atmosphere, Cleanliness |
| Generic / mixed Place | Atmosphere, Cleanliness, Service | same |
| Haircare, Skincare, Product | Quality, Effectiveness, Ease of use | same |

Known limitation: a saved rating for a detail the current profile does not prompt is kept but cannot be edited or cleared in the form.

## Step 4B.2 — applied 2026-12-21

`docs/phase13/step4b2-migration.sql`, `docs/phase13/step4b2-rollback.sql`. Live baseline read 2026-12-21: 354 definitions, 42 attributes; the three place attributes have sentiment NULL, emoji NULL, ordinals 0–2; no review stores `food_quality` or `room_comfort`.

Rollback note: it refuses while any review stores one of the two ids. To withdraw after reviews use them, switch the gate off in the app (prompts disappear, saved answers stay) and leave the definitions in place.

## Executed evidence (isolated PostgreSQL, `scripts/phase13/step4b2/run-local.sh`)

```text
== 1. Baseline: production state (Phase 12B + Steps 3B, 3B.1, 3C.1, 3C.2, 3C.3 as applied)
definitions: 354 rows, 42 attributes
app registry (gate off) vs baseline: Database vocabulary parity PASS: 354 normalized definitions across 15 types.
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.3 Parks:  20 | 0 (1 row) 
  live guest RPC == local baseline: 49/49 entities
== 2. Conflict guards on the baseline (each must fail and leave the definitions untouched)
  same id, different label -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/food_quality/Food (same id, different definition)
  same id, different position -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/room_comfort/Room comfort (same id, different definition)
  same id, sentiment set -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/food_quality/Food quality (same id, different definition)
  same id, icon set -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/room_comfort/Room comfort (same id, different definition)
  same id, different kind -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/food_quality/Food quality (same id, different definition)
  same id under another field -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: liked/room_comfort/Room comfort (same id under another field)
  another attribute with the same label -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/rooms/room  COMFORT (same label as room_comfort)
  another attribute in the same position -> exit 3: ERROR:  Step 4B.2 stopped: conflicting place definitions: attribute_ratings/value/Value (same position as food_quality)
  existing Atmosphere relabelled -> exit 3: ERROR:  Step 4B.2 stopped: an existing place attribute is missing or has changed: atmosphere
  existing Cleanliness missing -> exit 3: ERROR:  Step 4B.2 stopped: an existing place attribute is missing or has changed: cleanliness
  existing Service moved -> exit 3: ERROR:  Step 4B.2 stopped: an existing place attribute is missing or has changed: service
  existing Service given a sentiment -> exit 3: ERROR:  Step 4B.2 stopped: an existing place attribute is missing or has changed: service
  the same id on another type, or a tag with the same words, does not stop it: probe ok
  definitions still equal the baseline
== 3. Apply the draft in one transaction
added rows:
  > place|attribute_ratings|food_quality|attribute|Food quality|NULL|NULL|3
  > place|attribute_ratings|room_comfort|attribute|Room comfort|NULL|NULL|4
removed or changed rows: 0
every function (source, security, settings, grants) identical: 9 functions
real public data: all 49 entity outputs byte-identical
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.3 Parks:  20 | 0 (1 row) 
  Step 4B.2: ---------------------------------- Step 4B.2: all assertions passed (1 row) 
  Step 4B.2 assertions passed: 13
app registry (new attributes switched on) vs database: Database vocabulary parity PASS: 356 normalized definitions across 15 types.
app registry (gate still off) vs database -> exit 1 (expected to differ until the app is switched on in Step 4B.3)
re-applying is a no-op
== 3b. Reviews that already store the new ids: before vs after (3 reviewers, one place)
  before: Atmosphere 4.0 (1), Cleanliness 4.5 (2), Service 3.5 (2)
  after:  Atmosphere 4.0 (1), Cleanliness 4.5 (2), Service 3.5 (2), Food quality 4.0 (2), Room comfort 4.5 (2)
  everything else (existing details, tags, respondents, ratings, recommendation, repeat intent) identical
== 4. Rollback
with one review storing a new rating -> exit 3: ERROR:  Step 4B.2 rollback refused: 1 review(s) store these ratings; nothing was changed
  refused, definitions and reviews untouched
with one definition altered since registration -> exit 3: ERROR:  Step 4B.2 rollback stopped: 1 of 2 definitions matched; nothing was changed
NOTICE:  Step 4B.2 rollback removed 2 definitions
definitions and functions equal the baseline
real public data outputs equal the baseline
probe equals the baseline again
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.3 Parks:  20 | 0 (1 row) 
NOTICE:  Step 4B.2 rollback removed 0 definitions
re-applied after rollback: identical to the first apply
```

## Step 4B.3 — activation (2026-12-21)

Changed: `attributeProfiles.ts` (gate and pending list removed; catalog and resolver take no switch), `scripts/phase12b/registry.ts` and `check-database-parity.ts` (no `--activated`), `scripts/phase13/step4b2/run-local.sh` (registry compared after the apply only), tests. No SQL, no change to envelope/save logic, ConnectedRingsRating, Decision Signals, privacy or eligibility.

Automated evidence (none of this is manual acceptance):
- Shared database vs app registry: 356 rows each, identical md5 over `type|field|id|kind|label|sentiment|emoji|ordinal` in C order (242d4316cffe44c9d3daec2b95097a6b); 0 reviews store `food_quality` or `room_comfort`.
- `phase13Step4bAttributes.test.tsx` (29): catalog, 15 unchanged defaults, resolver, mixed places, prompts and order for Dining / Lodging / Parks / generic / Product, create → save → reopen → edit → clear for both new ids, reclassification, single-key clearing, no gate left.
- `ratingsAndTrustCard.test.tsx`: restaurant, hotel, hotel + spa, plain place rows through `getEntityProfileAttributes`; no empty Food quality row.
- Isolated database re-run after activation: 13 assertions pass, new ids aggregate (Food quality 4.0 (2), Room comfort 4.5 (2)) with everything else identical, 49 real public outputs byte-identical, parity 356, rollback behaviour unchanged.
- Preview, guest: real data on seven entities (only Kapoor's Cafe has detailed ratings: Service, Cleanliness, Atmosphere); simulated five-detail server answer gave Dining 4 rows, Lodging 3, Mulberry Shades generic 3, Cubbon Park 2; no page errors, no horizontal overflow.

Not verified (needs the owner signed in): the review form in a browser, a real save / reopen / edit / clear, and the Overview after a real saved rating.
- Full suite after activation: 150 files, 1,955 passed, 3 skipped; production build OK.
