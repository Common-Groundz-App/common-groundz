# Step 3C.1 — the exact database change awaiting your approval

Adds five dining tags to the place vocabulary. Data only; stops without changing anything if it finds a conflict. Tested in an isolated copy: all earlier checks still pass and all 49 real entity summaries are byte-identical before and after.

```sql
-- Phase 13 Step 3C.1 (Checkpoint B) — five dining tags in the place vocabulary.
-- DRAFT: not applied. Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when an existing definition or an active
-- phrase block conflicts with a new tag; identical existing rows are accepted.
DO $step3c1$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"place","field":"liked","id":"delicious_food","kind":"tag","label":"Delicious food","sentiment":"positive","emoji":"😋","ordinal":6},
    {"entity_type":"place","field":"liked","id":"generous_portions","kind":"tag","label":"Generous portions","sentiment":"positive","emoji":"🍽️","ordinal":7},
    {"entity_type":"place","field":"could_be_better","id":"slow_service","kind":"tag","label":"Slow service","sentiment":"negative","emoji":"🐢","ordinal":5},
    {"entity_type":"place","field":"could_be_better","id":"bland_food","kind":"tag","label":"Bland food","sentiment":"negative","emoji":"😐","ordinal":6},
    {"entity_type":"place","field":"could_be_better","id":"small_portions","kind":"tag","label":"Small portions","sentiment":"negative","emoji":"🤏","ordinal":7}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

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
    RAISE EXCEPTION 'Step 3C.1 stopped: conflicting place definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.1 stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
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
  IF v_present <> 5 THEN
    RAISE EXCEPTION 'Step 3C.1 stopped: expected 5 registered tags, found %', v_present;
  END IF;
END
$step3c1$;
```

## Undo script

```sql
-- Phase 13 Step 3C.1 (Checkpoint B) — targeted rollback. NOT applied.
-- Removes only the five dining tag definitions, and only while they are exactly
-- as registered. Reviews are never modified. Refuses when any review already
-- stores one of the ids, because removing the definition would silently drop
-- those selections from the public summaries: switch the dining suggestions off
-- in the app first and decide separately what to do with those reviews.
DO $step3c1_rollback$
DECLARE
  v_ids CONSTANT text[] := ARRAY['delicious_food','generous_portions','slow_service','bland_food','small_portions'];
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
    RAISE EXCEPTION 'Step 3C.1 rollback refused: % review(s) store these tags; nothing was changed', v_used USING ERRCODE = '55000';
  END IF;

  DELETE FROM private_decision_engine.canonical_definitions d
  WHERE d.entity_type = 'place' AND d.kind = 'tag'
    AND (d.field, d.id, d.label, d.sentiment, d.ordinal) IN (
      ('liked','delicious_food','Delicious food','positive',6),
      ('liked','generous_portions','Generous portions','positive',7),
      ('could_be_better','slow_service','Slow service','negative',5),
      ('could_be_better','bland_food','Bland food','negative',6),
      ('could_be_better','small_portions','Small portions','negative',7));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted NOT IN (0, 5) THEN
    RAISE EXCEPTION 'Step 3C.1 rollback stopped: % of 5 definitions matched; nothing was changed', v_deleted;
  END IF;
  RAISE NOTICE 'Step 3C.1 rollback removed % definitions', v_deleted;
END
$step3c1_rollback$;
```
