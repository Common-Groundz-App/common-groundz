# Haircare tags — database change for approval

Nothing has been applied. This is the exact text that would run, unchanged.

## What it does

Adds seven tags to the product list, after the existing ones, so no existing tag moves:

| Section | Tag | Position |
|---|---|---|
| Highlights | 🌿 Gentle on scalp | 6th |
| Highlights | 🌸 Pleasant fragrance | 7th |
| Highlights | 🧴 Good texture | 8th |
| Watch-outs | 🌵 Feels drying | 5th |
| Watch-outs | 🌫️ Causes buildup | 6th |
| Watch-outs | 👃 Overpowering scent | 7th |
| Watch-outs | 📦 Poor packaging | 8th |

"Works as described" is reused as it is and is not touched. The icons were my choice; say if you want any changed.

## It stops and changes nothing if

- the Haircare category is missing, renamed, or no longer a product category;
- "Works as described" is missing or has changed;
- any of the seven ids already exists with a different label, section, sentiment or position;
- another product tag already has the same label or the same position;
- one of the seven labels is on the moderation blocklist.

One thing to know: food already has its own "Good texture" tag. Tags are kept per type, so the two never mix; it is not a conflict.

## Tested in a throwaway copy (live database untouched)

- 14 deliberate conflicts each stopped the change with nothing written.
- Applied: exactly 7 rows added, 0 changed or removed, all 12 summary functions identical.
- All 49 real public entity summaries byte-identical before and after.
- Earlier checks still pass (79 / 91 / 47), plus 15 new ones for these tags.
- App list and database list match: 342 definitions.
- Running it twice changes nothing. Undo refused while a review used a tag, then restored the exact starting state.

## The change

```sql
-- Phase 13 Step 3C.2 (Checkpoint 1) — seven haircare tags in the product vocabulary.
-- DRAFT: not applied. Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when the Haircare category is not the expected
-- one, when an existing definition conflicts with a new tag, or when an active phrase
-- block covers a new label; identical existing rows are accepted.
DO $step3c2$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"product","field":"liked","id":"gentle_on_scalp","kind":"tag","label":"Gentle on scalp","sentiment":"positive","emoji":"🌿","ordinal":5},
    {"entity_type":"product","field":"liked","id":"pleasant_fragrance","kind":"tag","label":"Pleasant fragrance","sentiment":"positive","emoji":"🌸","ordinal":6},
    {"entity_type":"product","field":"liked","id":"good_texture","kind":"tag","label":"Good texture","sentiment":"positive","emoji":"🧴","ordinal":7},
    {"entity_type":"product","field":"could_be_better","id":"feels_drying","kind":"tag","label":"Feels drying","sentiment":"negative","emoji":"🌵","ordinal":4},
    {"entity_type":"product","field":"could_be_better","id":"causes_buildup","kind":"tag","label":"Causes buildup","sentiment":"negative","emoji":"🌫️","ordinal":5},
    {"entity_type":"product","field":"could_be_better","id":"overpowering_scent","kind":"tag","label":"Overpowering scent","sentiment":"negative","emoji":"👃","ordinal":6},
    {"entity_type":"product","field":"could_be_better","id":"poor_packaging","kind":"tag","label":"Poor packaging","sentiment":"negative","emoji":"📦","ordinal":7}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

  -- The app offers these tags only for this category id; it must still be Haircare for products.
  IF NOT EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id = '3b249ad9-3781-40e5-be37-72abce650a4a'::uuid
      AND c.slug = 'haircare' AND c.entity_type::text = 'product'
  ) THEN
    RAISE EXCEPTION 'Step 3C.2 stopped: category 3b249ad9-3781-40e5-be37-72abce650a4a is not the product Haircare category' USING ERRCODE = '23503';
  END IF;

  -- The one reused tag must still mean what the app expects.
  IF NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.ordinal)
        = ('product', 'liked', 'works_as_described', 'tag', 'Works as described', 'positive', 2)
  ) THEN
    RAISE EXCEPTION 'Step 3C.2 stopped: the reused tag liked/works_as_described is missing or has changed' USING ERRCODE = '23503';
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
    RAISE EXCEPTION 'Step 3C.2 stopped: conflicting product definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.2 stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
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
  IF v_present <> 7 THEN
    RAISE EXCEPTION 'Step 3C.2 stopped: expected 7 registered tags, found %', v_present;
  END IF;
END
$step3c2$;
```

## The undo

```sql
-- Phase 13 Step 3C.2 (Checkpoint 1) — targeted rollback. NOT applied.
-- Removes only the seven haircare tag definitions, and only while they are exactly
-- as registered. Reviews, categories and every other definition are never modified.
-- Refuses when any product review already stores one of the ids, because removing
-- the definition would silently drop those selections from the public summaries:
-- switch the haircare suggestions off in the app first and decide separately what
-- to do with those reviews.
DO $step3c2_rollback$
DECLARE
  v_ids CONSTANT text[] := ARRAY['gentle_on_scalp','pleasant_fragrance','good_texture','feels_drying','causes_buildup','overpowering_scent','poor_packaging'];
  v_used integer;
  v_deleted integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;

  SELECT pg_catalog.count(*) INTO v_used
  FROM public.reviews r
  JOIN public.entities e ON e.id = r.entity_id AND e.type = 'product'
  WHERE pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers}') = 'object'
    AND ( (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,liked,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,liked,selected}' ?| v_ids)
       OR (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,could_be_better,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,could_be_better,selected}' ?| v_ids) );
  IF v_used > 0 THEN
    RAISE EXCEPTION 'Step 3C.2 rollback refused: % review(s) store these tags; nothing was changed', v_used USING ERRCODE = '55000';
  END IF;

  DELETE FROM private_decision_engine.canonical_definitions d
  WHERE d.entity_type = 'product' AND d.kind = 'tag'
    AND (d.field, d.id, d.label, d.sentiment, d.ordinal) IN (
      ('liked','gentle_on_scalp','Gentle on scalp','positive',5),
      ('liked','pleasant_fragrance','Pleasant fragrance','positive',6),
      ('liked','good_texture','Good texture','positive',7),
      ('could_be_better','feels_drying','Feels drying','negative',4),
      ('could_be_better','causes_buildup','Causes buildup','negative',5),
      ('could_be_better','overpowering_scent','Overpowering scent','negative',6),
      ('could_be_better','poor_packaging','Poor packaging','negative',7));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted NOT IN (0, 7) THEN
    RAISE EXCEPTION 'Step 3C.2 rollback stopped: % of 7 definitions matched; nothing was changed', v_deleted;
  END IF;
  RAISE NOTICE 'Step 3C.2 rollback removed % definitions', v_deleted;
END
$step3c2_rollback$;
```
