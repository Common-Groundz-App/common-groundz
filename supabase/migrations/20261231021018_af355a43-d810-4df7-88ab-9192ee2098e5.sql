-- 1. Semantic retrieval enforces current visibility and publication itself.
--    Empty search path, schema-qualified objects and the pgvector operator
--    addressed in its own schema (it lives in "extensions", which the previous
--    search path did not include, so these functions failed at run time).
CREATE OR REPLACE FUNCTION public.match_reviews(query_embedding extensions.vector, match_threshold double precision DEFAULT 0.7, match_count integer DEFAULT 10, filter_entity_id uuid DEFAULT NULL::uuid, filter_user_id uuid DEFAULT NULL::uuid, filter_category text DEFAULT NULL::text, min_rating numeric DEFAULT NULL::numeric)
 RETURNS TABLE(id uuid, title text, description text, rating integer, entity_id uuid, user_id uuid, category text, created_at timestamp with time zone, similarity double precision)
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.title,
    r.description,
    r.rating,
    r.entity_id,
    r.user_id,
    r.category,
    r.created_at,
    (1 - (r.embedding OPERATOR(extensions.<=>) query_embedding))::double precision AS similarity
  FROM public.reviews r
  WHERE r.embedding IS NOT NULL
    AND r.status = 'published'
    AND r.visibility = 'public'::public.recommendation_visibility
    AND (1 - (r.embedding OPERATOR(extensions.<=>) query_embedding)) > match_threshold
    AND (filter_entity_id IS NULL OR r.entity_id = filter_entity_id)
    AND (filter_user_id IS NULL OR r.user_id = filter_user_id)
    AND (filter_category IS NULL OR r.category = filter_category)
    AND (min_rating IS NULL OR r.rating >= min_rating)
  ORDER BY r.embedding OPERATOR(extensions.<=>) query_embedding
  LIMIT match_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_all_content(query_embedding extensions.vector, p_user_id uuid DEFAULT NULL::uuid, match_threshold double precision DEFAULT 0.7, results_per_type integer DEFAULT 5)
 RETURNS TABLE(content_type text, content_id uuid, title text, description text, similarity double precision, metadata jsonb)
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  RETURN QUERY
  WITH review_results AS (
    SELECT
      'review'::text AS content_type,
      r.id AS content_id,
      r.title,
      r.description,
      (1 - (r.embedding OPERATOR(extensions.<=>) query_embedding))::double precision AS similarity,
      jsonb_build_object(
        'rating', r.rating,
        'category', r.category,
        'entity_id', r.entity_id,
        'user_id', r.user_id
      ) AS metadata
    FROM public.reviews r
    WHERE r.embedding IS NOT NULL
      AND r.status = 'published'
      AND r.visibility = 'public'::public.recommendation_visibility
      AND (1 - (r.embedding OPERATOR(extensions.<=>) query_embedding)) > match_threshold
    ORDER BY r.embedding OPERATOR(extensions.<=>) query_embedding
    LIMIT results_per_type
  ),
  profile_results AS (
    SELECT
      'profile'::text AS content_type,
      p.id AS content_id,
      p.username AS title,
      p.bio AS description,
      (1 - (p.embedding OPERATOR(extensions.<=>) query_embedding))::double precision AS similarity,
      jsonb_build_object(
        'location', p.location,
        'avatar_url', p.avatar_url
      ) AS metadata
    FROM public.profiles p
    WHERE p.embedding IS NOT NULL
      AND p.deleted_at IS NULL
      AND (1 - (p.embedding OPERATOR(extensions.<=>) query_embedding)) > match_threshold
    ORDER BY p.embedding OPERATOR(extensions.<=>) query_embedding
    LIMIT results_per_type
  ),
  memory_results AS (
    -- Fail closed: memories are returned only for one named owner, never for
    -- everyone. The caller must pass the verified signed-in user's id.
    SELECT
      'memory'::text AS content_type,
      m.id AS content_id,
      m.memory_type AS title,
      m.memory_summary AS description,
      (1 - (m.embedding OPERATOR(extensions.<=>) query_embedding))::double precision AS similarity,
      jsonb_build_object(
        'importance_score', m.importance_score,
        'memory_type', m.memory_type
      ) AS metadata
    FROM public.user_conversation_memory m
    WHERE m.embedding IS NOT NULL
      AND p_user_id IS NOT NULL
      AND m.user_id = p_user_id
      AND (1 - (m.embedding OPERATOR(extensions.<=>) query_embedding)) > match_threshold
    ORDER BY m.embedding OPERATOR(extensions.<=>) query_embedding
    LIMIT results_per_type
  ),
  relationship_results AS (
    SELECT
      'relationship'::text AS content_type,
      pr.id AS content_id,
      pr.relationship_type AS title,
      pr.evidence_text AS description,
      (1 - (pr.embedding OPERATOR(extensions.<=>) query_embedding))::double precision AS similarity,
      jsonb_build_object(
        'entity_a_id', pr.entity_a_id,
        'entity_b_id', pr.entity_b_id,
        'confidence_score', pr.confidence_score
      ) AS metadata
    FROM public.product_relationships pr
    WHERE pr.embedding IS NOT NULL
      AND pr.confidence_score >= 0.6
      AND (1 - (pr.embedding OPERATOR(extensions.<=>) query_embedding)) > match_threshold
    ORDER BY pr.embedding OPERATOR(extensions.<=>) query_embedding
    LIMIT results_per_type
  )
  SELECT * FROM review_results
  UNION ALL
  SELECT * FROM profile_results
  UNION ALL
  SELECT * FROM memory_results
  UNION ALL
  SELECT * FROM relationship_results
  ORDER BY similarity DESC;
END;
$function$;

-- Both run with definer rights and return personal text: backend only.
REVOKE ALL ON FUNCTION public.match_reviews(extensions.vector, double precision, integer, uuid, uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_reviews(extensions.vector, double precision, integer, uuid, uuid, text, numeric) TO service_role;
REVOKE ALL ON FUNCTION public.search_all_content(extensions.vector, uuid, double precision, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_all_content(extensions.vector, uuid, double precision, integer) TO service_role;

-- 2. Embeddings are requested only for published, Public reviews.
CREATE OR REPLACE FUNCTION public.trigger_review_embedding()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  content TEXT;
  should_generate BOOLEAN := FALSE;
  became_eligible BOOLEAN := FALSE;
BEGIN
  -- Privacy: only published, Public reviews are ever sent for embedding.
  IF NEW.visibility IS DISTINCT FROM 'public'::public.recommendation_visibility
     OR NEW.status IS DISTINCT FROM 'published' THEN
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, skipped, skip_reason)
    VALUES ('reviews', NEW.id, 'review', TRUE, 'Not a published Public review');
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    became_eligible := OLD.visibility IS DISTINCT FROM NEW.visibility
                    OR OLD.status IS DISTINCT FROM NEW.status;
  END IF;

  -- Rate limiting: Skip if embedding was updated in last 5 minutes.
  -- Never applies to a review that has just become Public/published.
  IF NOT became_eligible AND
     NEW.embedding_updated_at IS NOT NULL AND 
     NEW.embedding_updated_at > (now() - interval '5 minutes') THEN
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, skipped, skip_reason)
    VALUES ('reviews', NEW.id, 'review', TRUE, 'Rate limited (5 min cooldown)');
    RETURN NEW;
  END IF;
  
  -- Build content from review fields (title + description ONLY, no body field)
  content := COALESCE(NEW.title, '') || ' ' || 
             COALESCE(NEW.description, '');
  content := trim(content);
  
  -- Determine if we should generate embedding
  IF TG_OP = 'INSERT' THEN
    should_generate := TRUE;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Generate if content changed, or the review has just become Public/published
    IF became_eligible OR
       COALESCE(OLD.title, '') IS DISTINCT FROM COALESCE(NEW.title, '') OR
       COALESCE(OLD.description, '') IS DISTINCT FROM COALESCE(NEW.description, '') THEN
      should_generate := TRUE;
    END IF;
  END IF;
  
  IF should_generate AND length(content) > 0 THEN
    -- Log the trigger event
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, content_length, skipped)
    VALUES ('reviews', NEW.id, 'review', length(content), FALSE);
    
    -- Call edge function asynchronously with correct 3-parameter signature.
    -- The function re-checks visibility and status before sending the text out.
    PERFORM public.generate_embedding_async(NEW.id, content, 'review');
    
    -- Update timestamp for rate limiting
    NEW.embedding_updated_at := now();
  ELSE
    -- Log skip reason
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, skipped, skip_reason)
    VALUES ('reviews', NEW.id, 'review', TRUE, 'No content change or empty content');
  END IF;
  
  RETURN NEW;
END;
$function$;

-- 3. Authoritative guard: a review that is not published + Public never holds an embedding,
--    so a late result from the asynchronous worker cannot be stored on it either.
--    Named to run after reviews_00_enforce_edit_window, which rejects client changes to
--    the embedding columns; this clears them on the owner's behalf when visibility changes.
CREATE OR REPLACE FUNCTION public.reviews_embedding_visibility_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.visibility IS DISTINCT FROM 'public'::public.recommendation_visibility
     OR NEW.status IS DISTINCT FROM 'published' THEN
    NEW.embedding := NULL;
    NEW.embedding_updated_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.reviews_embedding_visibility_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reviews_zz_embedding_visibility_guard ON public.reviews;
CREATE TRIGGER reviews_zz_embedding_visibility_guard
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_embedding_visibility_guard();

-- 4. Clear embeddings (and stray embedding dates) already stored on non-Public or
--    unpublished reviews, without touching updated_at or anything else on them.
--    One DO block: the trigger is switched back on in the same atomic step, and a
--    failure rolls the whole block back.
DO $$
DECLARE
  v_cleared integer;
BEGIN
  ALTER TABLE public.reviews DISABLE TRIGGER update_reviews_updated_at;
  UPDATE public.reviews
     SET embedding = NULL, embedding_updated_at = NULL
   WHERE (embedding IS NOT NULL OR embedding_updated_at IS NOT NULL)
     AND (visibility IS DISTINCT FROM 'public'::public.recommendation_visibility
          OR status IS DISTINCT FROM 'published');
  GET DIAGNOSTICS v_cleared = ROW_COUNT;
  ALTER TABLE public.reviews ENABLE TRIGGER update_reviews_updated_at;
  RAISE NOTICE 'Cleared embeddings on % ineligible review(s)', v_cleared;
END
$$;