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
