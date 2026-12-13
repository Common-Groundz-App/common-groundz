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
