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
