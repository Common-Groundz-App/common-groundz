-- Phase 13 Step 4B.2 — two detailed-rating (attribute) definitions in the place vocabulary:
-- Food quality (Dining) and Room comfort (Lodging). Applied unchanged on 2026-12-21 after owner approval.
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
