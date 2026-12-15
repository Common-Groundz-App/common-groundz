# Phase 13 Step 3C.3 — Checkpoint 2 (Parks & Gardens)

Date: 2026-12-15. Status: APPLIED AND ACTIVATED in the preview (see "Applied and activated"); owner acceptance pending.
The sections up to "Executed evidence" record the state before applying. Not published. No
Places API, taxonomy, attribute, storage or Best For changes.

## Scope approved by the owner (2026-12-15)

- Family id `outdoors` kept (label now "Parks & gardens"), canonical type `place`, selected by provider types.
- Google Places Legacy has no garden type: botanical gardens arrive as `park` (+ neutral `tourist_attraction`,
  `point_of_interest`, `establishment`). `park` is the only Legacy type in the family. `botanical_garden` and
  `garden` are listed as Places API (New) types for later; they are not returned today.
- `campground`, `rv_park`, `natural_feature` (and New `national_park`) moved to a separate inactive family
  `nature_camping`. They stay recognised domain types, so park + any of them is a conflict → general place list.
- Highlights offered: peaceful_atmosphere (new), pleasant_greenery (new), very_clean, convenient_location,
  good_value (reused).
- Watch-outs offered: too_crowded (new), poor_facilities (new), poor_upkeep "Poorly maintained", overpriced,
  hard_to_find (reused).
- Owner replaced "Lush greenery" with "Pleasant greenery" and "Limited seating" with "Poor facilities".
- Best For, attribute ratings (Atmosphere, Cleanliness, Service), storage and Decision Signals functions unchanged.

## New rows

| field | id | label | sentiment | ordinal | emoji |
|---|---|---|---|---|---|
| liked | peaceful_atmosphere | Peaceful atmosphere | positive | 10 | 🕊️ |
| liked | pleasant_greenery | Pleasant greenery | positive | 11 | 🌳 |
| could_be_better | too_crowded | Too crowded | negative | 10 | 👥 |
| could_be_better | poor_facilities | Poor facilities | negative | 11 | 🚻 |

## Reused definitions verified (app registry vs live database, 2026-12-15)

| field | id | label | sentiment | ordinal |
|---|---|---|---|---|
| liked | very_clean | Very clean | positive | 2 |
| liked | convenient_location | Convenient location | positive | 3 |
| liked | good_value | Good value | positive | 4 |
| could_be_better | hard_to_find | Hard to find | negative | 0 |
| could_be_better | overpriced | Overpriced | negative | 2 |
| could_be_better | poor_upkeep | Poorly maintained | negative | 3 |

Identical on both sides; the migration refuses to run if any of them differs.

## Semantic audit against every existing place tag (general, dining, lodging)

- Peaceful atmosphere vs `great_ambience` (decor/mood of a venue), `quiet_rooms` (lodging rooms): distinct.
  The legacy `quiet` tag is neutral, exists only in the frozen `stood_out` list and is not a database definition.
- Too crowded vs legacy `crowded`: `crowded` is neutral, `stood_out`-only, not offered and not a database
  definition; the labels differ, so typed "Crowded" stays a typed phrase. 👥 is the icon of that legacy tag; the
  two are never shown together.
- Poor facilities (amenities missing or not enough) vs `poor_upkeep` "Poorly maintained" (what exists is
  neglected) vs `dated_facilities` (lodging, old-fashioned): three separate meanings, pinned by tests.
- Pleasant greenery: no existing place tag about plants or scenery (`scenic` exists for experiences only).
- None of the four ids or labels exists on any of the 15 types.

## Live read-only pre-checks (2026-12-15)

- 350 definitions; place Highlights 0–9 and Watch-outs 0–9 exactly as the app expects.
- Phrase blocks on the live database: none. So no block can be bypassed by this change today.
- Typed phrases on live reviews: 17 in total; none equals or resembles any of the four labels; no review or
  Timeline update stores or types them. So nothing is promoted on the live database today.
- Park-type places: Cubbon Park UB City `[establishment, park, point_of_interest]` (0 reviews) and Lalbagh
  Botanical Garden `[establishment, park, point_of_interest, tourist_attraction]` (1 public review with no
  questionnaire answers). No place has campground, rv_park or natural_feature. Neither has a primary type.

## Effects to know before deployment

1. Promotion: from the moment the rows exist, a review whose TYPED Highlight or Watch-out equals a new label
   (after case/space normalisation) is counted as the predefined tag on every place, not only parks: same
   reviewers and visibility, but it gains the id/icon and sorts with predefined tags. Every other part of the
   summary is identical (verified). No live review is affected today.
2. Blocks: a block on those words for all fields or for the same field stops the migration, so an existing
   takedown can never be bypassed by registering the tag. A block for a field where the label is not a predefined
   tag (e.g. Best For) does not stop it and keeps hiding the typed phrase there.
3. After registration, blocking the same words later does not hide the predefined tag (same documented
   behaviour as every earlier profile); removing a predefined tag is the rollback.
4. Provider primary type outranks a mixed type list (existing rule): `primaryType: park` with
   `[park, campground]` would select parks. The Legacy API in use supplies no primary type, so this cannot
   happen today; it must be re-checked when the newer Places API is adopted.
5. A verified admin override `outdoors` still wins on any place (existing rule); none exists and no code path
   supplies one today.

## Files

- `classification/profileFamilies.ts`, `providerTypeInventory.ts`: label, `nature_camping`, type split.
- `vocabularies.ts`: four `profile: 'outdoors'` place tags appended; `PARKS_SUGGESTION_IDS`.
- `docs/phase13/step3c3-parks-migration.sql` / `-rollback.sql`; harness `scripts/phase13/step3c3-parks/`
  (`run-local.sh`, `assertions.sql`, `promotion-probe.sql`). Approval text: `.lovable/reviews/step3c3-parks-sql.md`.

## Executed evidence (isolated PostgreSQL, baseline = production incl. Skincare as applied)

```text
== 1. Baseline: production state (Phase 12B + Steps 3B, 3B.1, 3C.1, 3C.2 Haircare and Lodging, 3C.3 Skincare as applied)
definitions: 350 rows; aggregate_scope md5 d7b2ed824ee0850c981473c72d1f147b
  Phase 12B:  79 | 0 | 0 (1 row) 
  Step 3B:  91 | 0 (1 row) 
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.2 Haircare:  15 | 0 (1 row) 
  Step 3C.2 Lodging:  18 | 0 (1 row) 
  Step 3C.3 Skincare:  20 | 0 (1 row) 
  live guest RPC == local baseline: 49/49 entities
== 2. Conflict guards on the baseline (each must fail and leave the definitions untouched)
  same id with the rejected wording -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: liked/pleasant_greenery/Lush greenery (same id, different definition)
  same id, different sentiment -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: liked/peaceful_atmosphere/Peaceful atmosphere (same id, different definition)
  same id, different position -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: liked/peaceful_atmosphere/Peaceful atmosphere (same id, different definition)
  same id, different icon -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: could_be_better/too_crowded/Too crowded (same id, different definition)
  same id under another field -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: best_for/poor_facilities/Poor facilities (same id under another field)
  existing tag with the same label -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: could_be_better/dated_facilities/poor  FACILITIES (same label as poor_facilities)
  same label in another place field -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: best_for/solo/Too crowded (same label as too_crowded)
  existing Highlight in the same position -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: liked/helpful_staff/Helpful staff (same position as peaceful_atmosphere)
  existing Watch-out in the same position -> exit 3: ERROR:  Step 3C.3 Parks stopped: conflicting place definitions: could_be_better/long_wait/Long wait (same position as poor_facilities)
  reused Very clean relabelled -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: liked/very_clean
  reused Convenient location missing -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: liked/convenient_location
  reused Good value moved -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: liked/good_value
  reused Hard to find changed sentiment -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: could_be_better/hard_to_find
  reused Overpriced missing -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: could_be_better/overpriced
  reused Poorly maintained relabelled -> exit 3: ERROR:  Step 3C.3 Parks stopped: a reused place tag is missing or has changed: could_be_better/poor_upkeep
  global block on a new label -> exit 3: ERROR:  Step 3C.3 Parks stopped: a blocked phrase would become a predefined tag: *:too crowded
  Watch-outs block on a new label -> exit 3: ERROR:  Step 3C.3 Parks stopped: a blocked phrase would become a predefined tag: could_be_better:poor facilities
  Highlights block on a new label -> exit 3: ERROR:  Step 3C.3 Parks stopped: a blocked phrase would become a predefined tag: liked:peaceful atmosphere
  global block on another new label -> exit 3: ERROR:  Step 3C.3 Parks stopped: a blocked phrase would become a predefined tag: *:pleasant greenery
  a block in a field where the label is not a predefined tag, a block on different words, the same label on another type or a category change does not stop it: probe ok
  definitions still equal the baseline
== 3. Apply the draft in one transaction
added rows:
  > place|could_be_better|poor_facilities|tag|Poor facilities|negative|🚻|11
  > place|could_be_better|too_crowded|tag|Too crowded|negative|👥|10
  > place|liked|peaceful_atmosphere|tag|Peaceful atmosphere|positive|🕊️|10
  > place|liked|pleasant_greenery|tag|Pleasant greenery|positive|🌳|11
removed or changed rows: 0
every function (source, security, settings, grants) identical: 12 functions
synthetic outputs (14 non-food types, food, unknown type) byte-identical
real public data: all 49 entity outputs byte-identical
  Phase 12B:  79 | 0 | 0 (1 row) 
  Step 3B:  91 | 0 (1 row) 
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.3 Parks:  pass | fail ------+------ 20 | 0 (1 row) 
app registry vs database: Database vocabulary parity PASS: 354 normalized definitions across 15 types.
re-applying is a no-op
== 3b. Typed phrases that equal a new label: before vs after (5 reviewers, one place)
  before liked (respondents 5): Peaceful atmosphere [custom] reviewers=2 shown=True; Pleasant greenery [custom] reviewers=2 shown=True
  before could_be_better (respondents 5): Too crowded [custom] reviewers=3 shown=True; Poor facilities [custom] reviewers=2 shown=True
  before best_for (respondents 3): Too crowded [custom] reviewers=2 shown=True
  after  liked (respondents 5): Peaceful atmosphere [canonical peaceful_atmosphere] reviewers=2 shown=True; Pleasant greenery [canonical pleasant_greenery] reviewers=2 shown=True
  after  could_be_better (respondents 5): Too crowded [canonical too_crowded] reviewers=3 shown=True; Poor facilities [canonical poor_facilities] reviewers=2 shown=True
  after  best_for (respondents 3): Too crowded [custom] reviewers=2 shown=True
  everything else in the summary (other tags and their order, respondents, ratings, recommendation, repeat intent) identical
  before, with "too crowded" blocked for all fields: Watch-outs entry shown=[] -> the change refuses to run (section 2), so this block cannot be bypassed
  before, with "too crowded" blocked for Watch-outs only: Watch-outs entry shown=[] -> the change refuses to run (section 2), so this block cannot be bypassed
  before, with "too crowded" blocked for Best For only: Best For entry shown=[]
  after , with "too crowded" blocked for Best For only: Best For entry shown=[]
  Best For output identical before and after: that block keeps working
== 4. Rollback
with one review storing a new tag -> exit 3: ERROR:  Step 3C.3 Parks rollback refused: 1 review(s) store these tags; nothing was changed
  refused, definitions and reviews untouched
NOTICE:  Step 3C.3 Parks rollback removed 4 definitions
definitions and functions equal the baseline
real public data outputs equal the baseline
typed-phrase probe equals the baseline again
  Phase 12B:  79 | 0 | 0 (1 row) 
  Step 3B:  91 | 0 (1 row) 
  Step 3B.1:  47 | 0 (1 row) 
  Step 3C.2 Haircare:  15 | 0 (1 row) 
  Step 3C.2 Lodging:  18 | 0 (1 row) 
  Step 3C.3 Skincare:  20 | 0 (1 row) 
NOTICE:  Step 3C.3 Parks rollback removed 0 definitions
re-applied after rollback: identical to the first apply
== done
```

- 19 guard probes; 20 parks assertions (counting/gating/labels with reused tags, typed merge, rejected wording
  stays custom, wrong-field and other-type isolation, dining/lodging/haircare/skincare tags still count, Best For
  and existing tags unchanged, moderation in same and other fields).
- App tests: full suite 146 files; 1,877 passed, 3 skipped (61 new parks checks: classification boundaries in
  both type orders, all four precedence levels, unchanged Dining/Lodging/Haircare/Skincare, vocabulary and lens
  isolation, typed-text matching, SQL/rollback parity, save → reopen → edit for each new id beside general,
  lodging, Best For, legacy `stood_out` and custom selections).

## Applied and activated (2026-12-15)

- Owner answered "Yes, apply it"; the executable text of `step3c3-parks-migration.sql` ran unchanged through the
  migration tool. The 448 linter findings reported with it predate this change.
- Live check: 354 definitions; the four rows at the approved id/field/label/sentiment/emoji/position; place
  Highlights 0–9 and Watch-outs 0–9 unmoved (the six reused tags included); phrase blocks: none.
  Order-independent md5 fingerprint over all 354 live rows `c2899e8f700ee31dad35443547b62692` equals the same
  computation over the app registry (`canonicalDefinitions()`).
- Guest `get_entity_decision_signals`: Cubbon Park UB City (0 reviews) returns the normal empty shape; Lalbagh
  Botanical Garden returns its one 5-rated review with no tags, as before.
- `PROFILE_FAMILIES.outdoors.active = true`; `nature_camping` stays inactive. Active families: dining, lodging,
  outdoors, haircare, skincare.
- Tests updated/added: registry expects five active families; earlier pins that used a park as the "stays
  general" example now use a museum and a campground; new `parksTagSelector.test.tsx` on the real picker
  (Cubbon/Lalbagh type lists resolve to parks; offered lists; pick saves the id; typed "poor facilities" becomes
  the tag; typed "Limited seating" stays custom; earlier general/lodging selections and typed text kept;
  park + campground / natural feature / restaurant, campground alone and no types show the general list; dining
  and lodging never see the parks tags).
- Full suite after activation: 147 files; 1,889 passed, 3 skipped. Build OK.

## Not verified

- No signed-in browser session was available: nobody has yet looked at the review form on Cubbon Park or
  Lalbagh in the preview, and a real pick → save → reopen → edit on a park has not been run.
- No live review stores a parks tag, so the tags appearing in live public insights is covered only by the
  isolated database copy.
- Outstanding from earlier checkpoints, unchanged: signed-in pick → save → reopen → edit on a Lodging place and
  on a Skincare product; skincare/lodging tags in live public insights.
- Whether Best For entries such as "Working" and the Service attribute suit every park is left to Step 4.
