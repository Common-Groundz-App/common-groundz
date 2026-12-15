-- Phase 13 Step 3C.3 (Checkpoint 2) — four parks & gardens tags in the place vocabulary.
-- Applied unchanged on 2026-12-15 after owner approval. Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when a reused place tag is missing or has changed,
-- when an existing definition conflicts with a new tag, or when an active phrase block
-- covers a new label; identical existing rows are accepted.
DO $step3c3_parks$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"place","field":"liked","id":"peaceful_atmosphere","kind":"tag","label":"Peaceful atmosphere","sentiment":"positive","emoji":"🕊️","ordinal":10},
    {"entity_type":"place","field":"liked","id":"pleasant_greenery","kind":"tag","label":"Pleasant greenery","sentiment":"positive","emoji":"🌳","ordinal":11},
    {"entity_type":"place","field":"could_be_better","id":"too_crowded","kind":"tag","label":"Too crowded","sentiment":"negative","emoji":"👥","ordinal":10},
    {"entity_type":"place","field":"could_be_better","id":"poor_facilities","kind":"tag","label":"Poor facilities","sentiment":"negative","emoji":"🚻","ordinal":11}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

  -- The six existing place tags that parks & gardens reuse must still mean what the app expects.
  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s', r.field, r.id), '; ' ORDER BY r.field, r.id)
    INTO v_problem
  FROM (VALUES
    ('liked','very_clean','Very clean','positive',2),
    ('liked','convenient_location','Convenient location','positive',3),
    ('liked','good_value','Good value','positive',4),
    ('could_be_better','hard_to_find','Hard to find','negative',0),
    ('could_be_better','overpriced','Overpriced','negative',2),
    ('could_be_better','poor_upkeep','Poorly maintained','negative',3)
  ) AS r(field, id, label, sentiment, ordinal)
  WHERE NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.ordinal)
        = ('place', r.field, r.id, 'tag', r.label, r.sentiment, r.ordinal));
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Parks stopped: a reused place tag is missing or has changed: %', v_problem USING ERRCODE = '23503';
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
    RAISE EXCEPTION 'Step 3C.3 Parks stopped: conflicting place definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Parks stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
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
    RAISE EXCEPTION 'Step 3C.3 Parks stopped: expected 4 registered tags, found %', v_present;
  END IF;
END
$step3c3_parks$;
