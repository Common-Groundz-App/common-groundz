-- Phase 13 Step 3C.3 (Checkpoint 1) — four skincare tags in the product vocabulary.
-- APPLIED unchanged 2026-12-15 (owner-approved). Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when the Skincare category is not the expected
-- one, when a reused product tag is missing or has changed, when an existing definition
-- conflicts with a new tag, or when an active phrase block covers a new label;
-- identical existing rows are accepted.
DO $step3c3_skincare$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"product","field":"liked","id":"gentle_on_skin","kind":"tag","label":"Gentle on skin","sentiment":"positive","emoji":"🌿","ordinal":8},
    {"entity_type":"product","field":"could_be_better","id":"noticed_breakouts","kind":"tag","label":"Noticed breakouts","sentiment":"negative","emoji":"💥","ordinal":8},
    {"entity_type":"product","field":"could_be_better","id":"feels_greasy","kind":"tag","label":"Feels greasy","sentiment":"negative","emoji":"🛢️","ordinal":9},
    {"entity_type":"product","field":"could_be_better","id":"experienced_irritation","kind":"tag","label":"Experienced irritation","sentiment":"negative","emoji":"⚡","ordinal":10}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

  -- The app offers these tags only for this category id; it must still be Skincare for products.
  IF NOT EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id = '14ea47ee-08f9-4025-ae04-837d4420f46a'::uuid
      AND c.slug = 'skincare' AND c.entity_type::text = 'product'
  ) THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: category 14ea47ee-08f9-4025-ae04-837d4420f46a is not the product Skincare category' USING ERRCODE = '23503';
  END IF;

  -- The four existing product tags that skincare reuses must still mean what the app expects.
  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s', r.field, r.id), '; ' ORDER BY r.field, r.id)
    INTO v_problem
  FROM (VALUES
    ('liked','works_as_described','Works as described','positive',2),
    ('liked','good_texture','Good texture','positive',7),
    ('could_be_better','feels_drying','Feels drying','negative',4),
    ('could_be_better','poor_packaging','Poor packaging','negative',7)
  ) AS r(field, id, label, sentiment, ordinal)
  WHERE NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.ordinal)
        = ('product', r.field, r.id, 'tag', r.label, r.sentiment, r.ordinal));
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: a reused product tag is missing or has changed: %', v_problem USING ERRCODE = '23503';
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
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: conflicting product definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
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
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: expected 4 registered tags, found %', v_present;
  END IF;
END
$step3c3_skincare$;
