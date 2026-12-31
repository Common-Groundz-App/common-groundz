-- A4 closeout: Journey quote protection. user_entity_journeys has 0 rows.

-- 1. Deleting a review unlinks its journeys on every deletion path.
ALTER TABLE public.user_entity_journeys
  DROP CONSTRAINT user_entity_journeys_source_review_id_fkey,
  ADD CONSTRAINT user_entity_journeys_source_review_id_fkey
    FOREIGN KEY (source_review_id) REFERENCES public.reviews(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_user_journeys_source_review
  ON public.user_entity_journeys (source_review_id);

-- 2. Table guard: a quote exists only with a published, Public source review
--    written by the journey's own user.
CREATE OR REPLACE FUNCTION public.user_entity_journeys_source_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.source_review_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.reviews r
    WHERE r.id = NEW.source_review_id
      AND r.user_id = NEW.user_id
      AND r.status = 'published'
      AND r.visibility = 'public'::public.recommendation_visibility
  ) THEN
    NEW.source_review_id := NULL;
  END IF;

  IF NEW.source_review_id IS NULL THEN
    NEW.evidence_text := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.user_entity_journeys_source_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS user_entity_journeys_source_guard ON public.user_entity_journeys;
CREATE TRIGGER user_entity_journeys_source_guard
  BEFORE INSERT OR UPDATE ON public.user_entity_journeys
  FOR EACH ROW EXECUTE FUNCTION public.user_entity_journeys_source_guard();

-- 3. Other people see a journey only while its source review is published and Public.
DROP POLICY IF EXISTS "Authenticated users can view all journeys for recommendations"
  ON public.user_entity_journeys;

CREATE POLICY "Signed-in users can view journeys with a public source review"
  ON public.user_entity_journeys
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = user_entity_journeys.source_review_id
        AND r.user_id = user_entity_journeys.user_id
        AND r.status = 'published'
        AND r.visibility = 'public'::public.recommendation_visibility
    )
  );

-- 4. Filtered list for backend readers (the service role bypasses row-level security).
CREATE OR REPLACE VIEW public.eligible_user_entity_journeys
WITH (security_invoker = on) AS
SELECT j.id,
       j.user_id,
       j.from_entity_id,
       j.to_entity_id,
       j.from_category,
       j.to_category,
       j.from_entity_type,
       j.to_entity_type,
       j.transition_type,
       j.from_sentiment,
       j.to_sentiment,
       j.evidence_text,
       j.source_review_id,
       j.confidence,
       j.created_at
FROM public.user_entity_journeys j
WHERE EXISTS (
  SELECT 1
  FROM public.reviews r
  WHERE r.id = j.source_review_id
    AND r.user_id = j.user_id
    AND r.status = 'published'
    AND r.visibility = 'public'::public.recommendation_visibility
);

REVOKE ALL ON public.eligible_user_entity_journeys FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.eligible_user_entity_journeys TO service_role;

-- 5. Version-checked save for extraction jobs.
CREATE OR REPLACE FUNCTION public.add_journey_from_review(
  p_review_id uuid,
  p_review_updated_at timestamp with time zone,
  p_to_entity_id uuid,
  p_from_category text,
  p_to_category text,
  p_transition_type text,
  p_from_sentiment integer,
  p_to_sentiment integer,
  p_confidence double precision,
  p_quote text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_review record;
  v_existing record;
BEGIN
  IF p_review_id IS NULL OR p_review_updated_at IS NULL OR p_to_entity_id IS NULL
     OR p_from_category IS NULL OR p_to_category IS NULL OR p_transition_type IS NULL THEN
    RAISE EXCEPTION 'journey_source_invalid' USING ERRCODE = '23514';
  END IF;

  -- Holds the review against concurrent edits until this save commits; an
  -- edit that got there first makes this find nothing.
  SELECT r.user_id, r.entity_id INTO v_review
  FROM public.reviews r
  WHERE r.id = p_review_id
    AND r.status = 'published'
    AND r.visibility = 'public'::public.recommendation_visibility
    AND r.updated_at = p_review_updated_at
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN 'stale';
  END IF;

  IF v_review.entity_id IS NULL OR v_review.entity_id = p_to_entity_id THEN
    RETURN 'skipped';
  END IF;

  SELECT j.id, j.source_review_id INTO v_existing
  FROM public.user_entity_journeys j
  WHERE j.user_id = v_review.user_id
    AND j.from_entity_id = v_review.entity_id
    AND j.to_entity_id = p_to_entity_id
  ORDER BY j.created_at, j.id
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.source_review_id IS NULL OR v_existing.source_review_id = p_review_id THEN
      UPDATE public.user_entity_journeys j
         SET source_review_id = p_review_id,
             evidence_text = p_quote,
             transition_type = p_transition_type,
             from_sentiment = p_from_sentiment,
             to_sentiment = p_to_sentiment,
             confidence = p_confidence
       WHERE j.id = v_existing.id;
      RETURN 'refreshed';
    END IF;
    RETURN 'unchanged';
  END IF;

  INSERT INTO public.user_entity_journeys (
    user_id, from_entity_id, to_entity_id, from_category, to_category,
    from_entity_type, to_entity_type, transition_type,
    from_sentiment, to_sentiment, evidence_text, source_review_id, confidence
  ) VALUES (
    v_review.user_id, v_review.entity_id, p_to_entity_id, p_from_category, p_to_category,
    p_from_category, p_to_category, p_transition_type,
    p_from_sentiment, p_to_sentiment, p_quote, p_review_id, p_confidence
  );
  RETURN 'inserted';
END;
$function$;

REVOKE ALL ON FUNCTION public.add_journey_from_review(uuid, timestamp with time zone, uuid, text, text, text, integer, integer, double precision, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_journey_from_review(uuid, timestamp with time zone, uuid, text, text, text, integer, integer, double precision, text) TO service_role;

-- 6. Review changes clear journey quotes in the same all-or-nothing step.
CREATE OR REPLACE FUNCTION public.reviews_invalidate_derived_data()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_still_eligible boolean := false;
  v_content_changed boolean := false;
  v_timeline_edit boolean := false;
  v_attempt integer;
BEGIN
  IF OLD.status IS DISTINCT FROM 'published'
     OR OLD.visibility IS DISTINCT FROM 'public'::public.recommendation_visibility THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_still_eligible := NEW.status = 'published'
                    AND NEW.visibility = 'public'::public.recommendation_visibility;
    v_content_changed := NEW.title IS DISTINCT FROM OLD.title
                      OR NEW.description IS DISTINCT FROM OLD.description
                      OR NEW.rating IS DISTINCT FROM OLD.rating;
    v_timeline_edit :=
      COALESCE(current_setting('app.review_system_write', true), 'off') = 'on'
      AND COALESCE(NEW.timeline_count, 0) <= COALESCE(OLD.timeline_count, 0);
    IF v_still_eligible AND NOT v_content_changed AND NOT v_timeline_edit THEN
      RETURN NULL;
    END IF;
  END IF;

  FOR v_attempt IN 1..3 LOOP
    BEGIN
      PERFORM public.derived_prune_relationship_sources(OLD.id);

      IF v_still_eligible THEN
        -- Edited but still Public: the copied quote is out of date; keep the link.
        UPDATE public.user_entity_journeys j
           SET evidence_text = NULL
         WHERE j.source_review_id = OLD.id
           AND j.evidence_text IS NOT NULL;
      ELSE
        -- Private, unpublished or deleted: unlink; the table guard clears the quote.
        UPDATE public.user_entity_journeys j
           SET source_review_id = NULL,
               evidence_text = NULL
         WHERE j.source_review_id = OLD.id;
      END IF;

      IF OLD.entity_id IS NOT NULL AND (OLD.has_timeline IS TRUE OR v_timeline_edit) THEN
        PERFORM public.derived_clear_entity_summary(OLD.entity_id);
      END IF;

      IF NOT v_still_eligible THEN
        PERFORM public.derived_clear_user_similarities(OLD.user_id);
      END IF;

      EXIT;
    EXCEPTION WHEN deadlock_detected OR lock_not_available THEN
      IF v_attempt = 3 THEN
        RAISE;
      END IF;
      PERFORM pg_sleep(0.05 * v_attempt);
    END;
  END LOOP;

  RETURN NULL;
END;
$function$;