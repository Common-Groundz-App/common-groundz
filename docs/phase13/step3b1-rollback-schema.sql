-- Phase 13 Step 3B.1 ROLLBACK, part 2 (optional schema revert).
-- Restores the Step 3B admin field validation (source md5
-- 259d7ebcf6e4c910723588cd25d7aae4) and the Step 3B field constraint.
-- Fails closed and changes nothing while any food_tags block exists: this
-- script never deletes a moderation decision. Removing those blocks is a
-- separate, explicitly approved step (unblocking records it in the history).
-- Moderation history is never touched.
BEGIN;
LOCK TABLE private_decision_engine.blocked_phrases IN SHARE ROW EXCLUSIVE MODE;
DO $do$
DECLARE v_count bigint;
BEGIN
  SELECT count(*) INTO v_count FROM private_decision_engine.blocked_phrases WHERE field = 'food_tags';
  IF v_count > 0 THEN
    RAISE EXCEPTION 'Refusing schema rollback: % food_tags block(s) exist. Nothing was changed.', v_count
      USING ERRCODE = '55000';
  END IF;
END
$do$;
CREATE OR REPLACE FUNCTION public.admin_set_decision_phrase_block(
  p_phrase text, p_blocked boolean, p_field text DEFAULT NULL, p_reason text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  v_key text := private_decision_engine.phrase_key(p_phrase);
  v_field text := coalesce(p_field, '*');
  v_count integer;
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::public.app_role) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Admin privileges required' USING ERRCODE = '42501';
  END IF;
  IF p_blocked IS NULL OR v_field NOT IN ('*','liked','could_be_better','best_for')
     OR v_key IS NULL OR pg_catalog.char_length(v_key) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'Invalid phrase, field or action' USING ERRCODE = '22023';
  END IF;
  IF p_blocked THEN
    INSERT INTO private_decision_engine.blocked_phrases(field, normalized_phrase, reason, blocked_by)
    VALUES (v_field, v_key, nullif(pg_catalog.btrim(p_reason), ''), auth.uid())
    ON CONFLICT (field, normalized_phrase) DO NOTHING;
  ELSE
    DELETE FROM private_decision_engine.blocked_phrases
    WHERE field = v_field AND normalized_phrase = v_key;
  END IF;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$fn$;
ALTER TABLE private_decision_engine.blocked_phrases
  DROP CONSTRAINT blocked_phrases_field_check,
  ADD CONSTRAINT blocked_phrases_field_check
    CHECK (field IN ('*','liked','could_be_better','best_for'));
COMMIT;
