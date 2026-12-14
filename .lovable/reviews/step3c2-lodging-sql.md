# Lodging tags — database change for approval

Nothing has been applied. This is the exact text that would run, unchanged.

## Tag audit (done before writing this)

Every proposed lodging tag was compared with the 16 place tags that already exist.

| Proposed | Result |
|---|---|
| Maintenance issues | **Dropped.** Same meaning as the existing "Poorly maintained", which is reused instead. |
| Dated facilities | Kept as new. It means old or out of date, not badly looked after. |
| Quiet stay | Reworded to **Quiet rooms**, so it pairs with "Noisy rooms" and is not confused with the older place-wide "Quiet" tag kept on past reviews. |
| Comfortable rooms, Noisy rooms | Kept as new. Nothing existing means the same. |
| Spotless / Very clean, Location, Service, Value, Overpriced | Already exist. Reused as they are. |

## What a hotel review would offer

- **Highlights:** Comfortable rooms, Very clean, Convenient location, Good service, Quiet rooms, Good value
- **Watch-outs:** Noisy rooms, Dated facilities, Poorly maintained, Overpriced
- **Best For:** unchanged (general place list)

## What the change adds

Four tags on the place list, after the existing ones, so no existing tag moves:

| Section | Tag | Position |
|---|---|---|
| Highlights | 🛏️ Comfortable rooms | 9th |
| Highlights | 🌙 Quiet rooms | 10th |
| Watch-outs | 🔊 Noisy rooms | 9th |
| Watch-outs | 🕰️ Dated facilities | 10th |

The icons were my choice; say if you want any changed.

## It stops and changes nothing if

- any of the six reused tags (Good service, Very clean, Convenient location, Good value, Overpriced, Poorly maintained) is missing or has changed;
- any of the four ids already exists with a different label, section, sentiment, icon or position;
- another place tag already has the same label or the same position;
- one of the four labels is on the moderation blocklist.

## Which places get these suggestions

Only places the existing detection sees as purely a stay. A place that is also something else keeps the general suggestions, as today. With the current data: **Citrus Classic Bengaluru** would get lodging suggestions; **Mulberry Shades (resort with a spa)** stays general because it is listed as both a stay and a spa. The "Hotels & Stays" category is not used as evidence.

## Tested in a throwaway copy (live database untouched)

- 17 deliberate conflicts each stopped the change with nothing written.
- Applied: exactly 4 rows added, 0 changed or removed, all 12 summary functions identical.
- All 49 real public entity summaries byte-identical before and after.
- Earlier checks still pass (79 / 91 / 47 / Haircare 15), plus 18 new ones for these tags.
- App list and database list match: 346 definitions.
- Running it twice changes nothing. Undo refused while a review used a tag, then restored the exact starting state.

## The change

```sql
-- Phase 13 Step 3C.2 (Checkpoint 2) — four lodging tags in the place vocabulary.
-- DRAFT: not applied. Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when a reused place tag is missing or has changed,
-- when an existing definition conflicts with a new tag, or when an active phrase block
-- covers a new label; identical existing rows are accepted.
DO $step3c2_lodging$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"place","field":"liked","id":"comfortable_rooms","kind":"tag","label":"Comfortable rooms","sentiment":"positive","emoji":"🛏️","ordinal":8},
    {"entity_type":"place","field":"liked","id":"quiet_rooms","kind":"tag","label":"Quiet rooms","sentiment":"positive","emoji":"🌙","ordinal":9},
    {"entity_type":"place","field":"could_be_better","id":"noisy_rooms","kind":"tag","label":"Noisy rooms","sentiment":"negative","emoji":"🔊","ordinal":8},
    {"entity_type":"place","field":"could_be_better","id":"dated_facilities","kind":"tag","label":"Dated facilities","sentiment":"negative","emoji":"🕰️","ordinal":9}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

  -- The six existing place tags that lodging reuses must still mean what the app expects.
  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s', r.field, r.id), '; ' ORDER BY r.field, r.id)
    INTO v_problem
  FROM (VALUES
    ('liked','good_service','Good service','positive',1),
    ('liked','very_clean','Very clean','positive',2),
    ('liked','convenient_location','Convenient location','positive',3),
    ('liked','good_value','Good value','positive',4),
    ('could_be_better','overpriced','Overpriced','negative',2),
    ('could_be_better','poor_upkeep','Poorly maintained','negative',3)
  ) AS r(field, id, label, sentiment, ordinal)
  WHERE NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.ordinal)
        = ('place', r.field, r.id, 'tag', r.label, r.sentiment, r.ordinal));
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging stopped: a reused place tag is missing or has changed: %', v_problem USING ERRCODE = '23503';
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
    (d.id <> w.id AND d.kind = 'tag' AND d.field IN ('liked','could_be_better','best_for')
       AND private_decision_engine.phrase_key(d.label) = private_decision_engine.phrase_key(w.label),
     'same label as ' || w.id),
    (d.field = w.field AND d.id <> w.id AND d.kind = 'tag' AND d.ordinal = w.ordinal, 'same position as ' || w.id)
  ) AS c(hit, why)
  WHERE c.hit;
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging stopped: conflicting place definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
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
    ON (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.emoji, d.ordinal)
     = (w.entity_type, w.field, w.id, w.kind, w.label, w.sentiment, w.emoji, w.ordinal);
  IF v_present <> 4 THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging stopped: expected 4 registered tags, found %', v_present;
  END IF;
END
$step3c2_lodging$;
```

## The undo

```sql
-- Phase 13 Step 3C.2 (Checkpoint 2) — targeted rollback. NOT applied.
-- Removes only the four lodging tag definitions, and only while they are exactly
-- as registered. Reviews and every other definition are never modified.
-- Refuses when any place review already stores one of the ids, because removing
-- the definition would silently drop those selections from the public summaries:
-- switch the lodging suggestions off in the app first and decide separately what
-- to do with those reviews.
DO $step3c2_lodging_rollback$
DECLARE
  v_ids CONSTANT text[] := ARRAY['comfortable_rooms','quiet_rooms','noisy_rooms','dated_facilities'];
  v_used integer;
  v_deleted integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;

  SELECT pg_catalog.count(*) INTO v_used
  FROM public.reviews r
  JOIN public.entities e ON e.id = r.entity_id AND e.type = 'place'
  WHERE pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers}') = 'object'
    AND ( (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,liked,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,liked,selected}' ?| v_ids)
       OR (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,could_be_better,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,could_be_better,selected}' ?| v_ids) );
  IF v_used > 0 THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging rollback refused: % review(s) store these tags; nothing was changed', v_used USING ERRCODE = '55000';
  END IF;

  DELETE FROM private_decision_engine.canonical_definitions d
  WHERE d.entity_type = 'place' AND d.kind = 'tag'
    AND (d.field, d.id, d.label, d.sentiment, d.ordinal) IN (
      ('liked','comfortable_rooms','Comfortable rooms','positive',8),
      ('liked','quiet_rooms','Quiet rooms','positive',9),
      ('could_be_better','noisy_rooms','Noisy rooms','negative',8),
      ('could_be_better','dated_facilities','Dated facilities','negative',9));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted NOT IN (0, 4) THEN
    RAISE EXCEPTION 'Step 3C.2 Lodging rollback stopped: % of 4 definitions matched; nothing was changed', v_deleted;
  END IF;
  RAISE NOTICE 'Step 3C.2 Lodging rollback removed % definitions', v_deleted;
END
$step3c2_lodging_rollback$;
```
