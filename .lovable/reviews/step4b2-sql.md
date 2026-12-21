# Step 4B.2 — database change for approval (not applied)

Adds two detailed-rating definitions for places: **Food quality** and **Room comfort**. Nothing else changes: no reviews, functions, tables or permissions. The review form keeps them switched off until this is applied and verified.

Tested on a throwaway copy: 12 conflict cases each stop the change with nothing written; applying adds exactly two rows (354 → 356); all 49 real public summaries are byte-identical before and after; re-applying does nothing; the undo script restores the starting state and refuses to run if any review already uses the new ratings.

## Change

```sql
-- Phase 13 Step 4B.2 — two detailed-rating (attribute) definitions in the place vocabulary:
-- Food quality (Dining) and Room comfort (Lodging). DRAFT — NOT applied; awaiting owner approval.
-- Additive data only: no function, table, grant or policy changes, and no review is touched.
-- Fails as a whole (nothing inserted) when one of the three existing place attributes is missing
-- or has changed, or when an existing definition conflicts with a new one; identical existing
-- rows are accepted, so applying twice is a no-op.
-- Metadata follows the 42 existing attribute rows exactly: field 'attribute_ratings',
-- kind 'attribute', sentiment NULL, emoji NULL. Positions 3 and 4 follow Service (2), so no
-- existing position moves.
DO $step4b2_attributes$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"place","field":"attribute_ratings","id":"food_quality","kind":"attribute","label":"Food quality","sentiment":null,"emoji":null,"ordinal":3},
    {"entity_type":"place","field":"attribute_ratings","id":"room_comfort","kind":"attribute","label":"Room comfort","sentiment":null,"emoji":null,"ordinal":4}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;

  -- The three existing place attributes the profiles keep using must still be what the app expects.
  SELECT pg_catalog.string_agg(r.id, '; ' ORDER BY r.ordinal)
    INTO v_problem
  FROM (VALUES
    ('atmosphere','Atmosphere',0),
    ('cleanliness','Cleanliness',1),
    ('service','Service',2)
  ) AS r(id, label, ordinal)
  WHERE NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE d.entity_type = 'place' AND d.field = 'attribute_ratings' AND d.id = r.id
      AND d.kind = 'attribute' AND d.label = r.label AND d.ordinal = r.ordinal
      AND d.sentiment IS NULL AND d.emoji IS NULL);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 4B.2 stopped: an existing place attribute is missing or has changed: %', v_problem USING ERRCODE = '23503';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s/%s (%s)', d.field, d.id, d.label, c.why), '; ' ORDER BY d.field, d.id, c.why)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  JOIN private_decision_engine.canonical_definitions d ON d.entity_type = w.entity_type
  CROSS JOIN LATERAL (VALUES
    (d.field = w.field AND d.id = w.id
       AND (d.kind, d.label, d.sentiment, d.emoji, d.ordinal) IS DISTINCT FROM (w.kind, w.label, w.sentiment, w.emoji, w.ordinal),
     'same id, different definition'),
    (d.id = w.id AND d.field <> w.field, 'same id under another field'),
    (d.field = w.field AND d.id <> w.id
       AND private_decision_engine.phrase_key(d.label) = private_decision_engine.phrase_key(w.label),
     'same label as ' || w.id),
    (d.field = w.field AND d.id <> w.id AND d.ordinal = w.ordinal, 'same position as ' || w.id)
  ) AS c(hit, why)
  WHERE c.hit;
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 4B.2 stopped: conflicting place definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  INSERT INTO private_decision_engine.canonical_definitions (entity_type, field, id, kind, label, sentiment, emoji, ordinal)
  SELECT w.entity_type, w.field, w.id, w.kind, w.label, w.sentiment, w.emoji, w.ordinal
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  ON CONFLICT (entity_type, field, id) DO NOTHING;

  SELECT pg_catalog.count(*) INTO v_present
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  JOIN private_decision_engine.canonical_definitions d
    ON d.entity_type = w.entity_type AND d.field = w.field AND d.id = w.id
   AND (d.kind, d.label, d.sentiment, d.emoji, d.ordinal) IS NOT DISTINCT FROM (w.kind, w.label, w.sentiment, w.emoji, w.ordinal);
  IF v_present <> 2 THEN
    RAISE EXCEPTION 'Step 4B.2 stopped: expected 2 registered attributes, found %', v_present;
  END IF;
END
$step4b2_attributes$;
```

## Undo script (kept, not applied)

```sql
-- Phase 13 Step 4B.2 — targeted rollback. NOT applied.
-- Removes only the Food quality and Room comfort definitions, and only while they are exactly
-- as registered. Reviews and every other definition (including Atmosphere, Cleanliness and
-- Service) are never modified.
-- Refuses when any review already stores a rating under one of the ids, because removing the
-- definition would silently drop those ratings from the public averages: switch the prompts off
-- in the app first (the saved answers stay in the reviews) and decide separately what to do.
DO $step4b2_attributes_rollback$
DECLARE
  v_ids CONSTANT text[] := ARRAY['food_quality','room_comfort'];
  v_used integer;
  v_deleted integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;

  SELECT pg_catalog.count(*) INTO v_used
  FROM public.reviews r
  JOIN public.entities e ON e.id = r.entity_id AND e.type = 'place'
  WHERE pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,attribute_ratings}') = 'object'
    AND r.metadata #> '{questionnaire,answers,attribute_ratings}' ?| v_ids;
  IF v_used > 0 THEN
    RAISE EXCEPTION 'Step 4B.2 rollback refused: % review(s) store these ratings; nothing was changed', v_used USING ERRCODE = '55000';
  END IF;

  DELETE FROM private_decision_engine.canonical_definitions d
  WHERE d.entity_type = 'place' AND d.field = 'attribute_ratings' AND d.kind = 'attribute'
    AND d.sentiment IS NULL AND d.emoji IS NULL
    AND (d.id, d.label, d.ordinal) IN (('food_quality','Food quality',3), ('room_comfort','Room comfort',4));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted NOT IN (0, 2) THEN
    RAISE EXCEPTION 'Step 4B.2 rollback stopped: % of 2 definitions matched; nothing was changed', v_deleted;
  END IF;
  RAISE NOTICE 'Step 4B.2 rollback removed % definitions', v_deleted;
END
$step4b2_attributes_rollback$;
```

## Test output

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
