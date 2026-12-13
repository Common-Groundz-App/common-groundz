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
