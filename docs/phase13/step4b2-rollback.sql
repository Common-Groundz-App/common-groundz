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
