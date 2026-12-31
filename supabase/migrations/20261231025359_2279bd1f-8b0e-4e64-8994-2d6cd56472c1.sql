-- A4 — Authorization & derived-data lifecycle hardening (final)

-- ===========================================================================
-- 1. Embedding worker: signed requests; the key never leaves the database
-- ===========================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'embedding_worker_secret') THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'embedding_worker_secret',
      'Signing key for database-triggered embedding requests'
    );
  END IF;
END $$;

-- The worker passes what it received; the signature is recomputed here.
CREATE OR REPLACE FUNCTION public.is_valid_embedding_request(
  p_record_id text,
  p_content_type text,
  p_content_sha256 text,
  p_timestamp text,
  p_signature text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret text;
  v_ts bigint;
BEGIN
  IF p_record_id IS NULL OR p_content_type IS NULL OR p_content_sha256 IS NULL
     OR p_timestamp IS NULL OR p_signature IS NULL OR p_signature = '' THEN
    RETURN false;
  END IF;

  IF p_timestamp !~ '^[0-9]{1,12}$' THEN
    RETURN false;
  END IF;
  v_ts := p_timestamp::bigint;
  IF abs(extract(epoch FROM now())::bigint - v_ts) > 900 THEN
    RETURN false;
  END IF;

  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'embedding_worker_secret';

  IF v_secret IS NULL OR v_secret = '' THEN
    RETURN false;
  END IF;

  RETURN encode(
    extensions.hmac(
      p_record_id || '|' || p_content_type || '|' || lower(p_content_sha256) || '|' || p_timestamp,
      v_secret,
      'sha256'
    ),
    'hex'
  ) = lower(p_signature);
END;
$$;

ALTER FUNCTION public.is_valid_embedding_request(text, text, text, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.is_valid_embedding_request(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_embedding_request(text, text, text, text, text) TO service_role;

DROP FUNCTION IF EXISTS public.generate_embedding_async(uuid, text, text);

CREATE OR REPLACE FUNCTION public.generate_embedding_async(
  record_id uuid,
  content_text text,
  content_type text,
  source jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret text;
  v_ts text := floor(extract(epoch FROM clock_timestamp()))::bigint::text;
  v_hash text;
  v_signature text;
  v_item jsonb;
BEGIN
  IF content_text IS NULL OR btrim(content_text) = '' THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'embedding_worker_secret';

  -- Never send an unsigned request: the worker only accepts backend callers.
  IF v_secret IS NULL OR v_secret = '' THEN
    RAISE WARNING 'generate_embedding_async: signing key missing, embedding skipped';
    RETURN;
  END IF;

  v_hash := encode(extensions.digest(content_text, 'sha256'), 'hex');
  v_signature := encode(
    extensions.hmac(
      record_id::text || '|' || content_type || '|' || v_hash || '|' || v_ts,
      v_secret,
      'sha256'
    ),
    'hex'
  );

  v_item := jsonb_build_object(
    'id', record_id::text,
    'content', content_text,
    'type', content_type
  );
  IF source IS NOT NULL THEN
    v_item := v_item || jsonb_build_object('source', source);
  END IF;

  PERFORM net.http_post(
    url := 'https://uyjtgybbktgapspodajy.supabase.co/functions/v1/generate-embeddings',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-embedding-timestamp', v_ts,
      'x-embedding-signature', v_signature
    ),
    body := jsonb_build_object('texts', jsonb_build_array(v_item))
  );
END;
$$;

ALTER FUNCTION public.generate_embedding_async(uuid, text, text, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.generate_embedding_async(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_embedding_async(uuid, text, text, jsonb) TO service_role;

-- Review embedding trigger: same rules; a text change always bypasses the
-- cooldown, and the request carries the text version the embedding belongs to.
CREATE OR REPLACE FUNCTION public.trigger_review_embedding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  content TEXT;
  should_generate BOOLEAN := FALSE;
  became_eligible BOOLEAN := FALSE;
  content_changed BOOLEAN := FALSE;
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
    content_changed := COALESCE(OLD.title, '') IS DISTINCT FROM COALESCE(NEW.title, '')
                    OR COALESCE(OLD.description, '') IS DISTINCT FROM COALESCE(NEW.description, '');
  END IF;

  -- Rate limiting: skip if the embedding was updated in the last 5 minutes.
  -- Never applies when the review has just become Public/published or its
  -- text changed (the old embedding has already been cleared).
  IF NOT became_eligible AND NOT content_changed AND
     NEW.embedding_updated_at IS NOT NULL AND
     NEW.embedding_updated_at > (now() - interval '5 minutes') THEN
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, skipped, skip_reason)
    VALUES ('reviews', NEW.id, 'review', TRUE, 'Rate limited (5 min cooldown)');
    RETURN NEW;
  END IF;

  content := COALESCE(NEW.title, '') || ' ' || COALESCE(NEW.description, '');
  content := trim(content);

  IF TG_OP = 'INSERT' THEN
    should_generate := TRUE;
  ELSIF TG_OP = 'UPDATE' THEN
    IF became_eligible OR content_changed THEN
      should_generate := TRUE;
    END IF;
  END IF;

  IF should_generate AND length(content) > 0 THEN
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, content_length, skipped)
    VALUES ('reviews', NEW.id, 'review', length(content), FALSE);

    -- The worker re-checks visibility and status before sending the text out,
    -- and the result is stored only if the review still has this exact text.
    PERFORM public.generate_embedding_async(
      NEW.id, content, 'review',
      jsonb_build_object('title', NEW.title, 'description', NEW.description)
    );

    NEW.embedding_updated_at := now();
  ELSE
    INSERT INTO public.embedding_trigger_log (table_name, record_id, content_type, skipped, skip_reason)
    VALUES ('reviews', NEW.id, 'review', TRUE, 'No content change or empty content');
  END IF;

  RETURN NEW;
END;
$$;

-- ===========================================================================
-- 2. Review row guard (trigger reviews_zz_embedding_visibility_guard keeps its
--    position after reviews_00_enforce_edit_window; BEFORE triggers always run
--    before the AFTER embedding trigger)
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.reviews_embedding_visibility_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_timeline_edit boolean := false;
BEGIN
  IF NEW.visibility IS DISTINCT FROM 'public'::public.recommendation_visibility
     OR NEW.status IS DISTINCT FROM 'published' THEN
    NEW.embedding := NULL;
    NEW.embedding_updated_at := NULL;
    NEW.ai_summary := NULL;
    NEW.ai_summary_last_generated_at := NULL;
    NEW.ai_summary_model_used := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Edited text: the stored embedding describes the old text.
    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description THEN
      NEW.embedding := NULL;
      NEW.embedding_updated_at := NULL;
    END IF;

    -- A timeline update was edited or removed (adding one is not an edit).
    v_timeline_edit :=
      COALESCE(current_setting('app.review_system_write', true), 'off') = 'on'
      AND COALESCE(NEW.timeline_count, 0) <= COALESCE(OLD.timeline_count, 0);

    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.rating IS DISTINCT FROM OLD.rating
       OR v_timeline_edit THEN
      NEW.ai_summary := NULL;
      NEW.ai_summary_last_generated_at := NULL;
      NEW.ai_summary_model_used := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Version-checked saves (backend only). The row lock taken by UPDATE makes the
-- check and the write one step.
CREATE OR REPLACE FUNCTION public.store_review_ai_summary(
  p_review_id uuid,
  p_summary text,
  p_model text,
  p_review_updated_at timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_review_id IS NULL OR p_review_updated_at IS NULL
     OR p_summary IS NULL OR btrim(p_summary) = '' THEN
    RETURN false;
  END IF;

  UPDATE public.reviews r
     SET ai_summary = p_summary,
         ai_summary_last_generated_at = now(),
         ai_summary_model_used = p_model
   WHERE r.id = p_review_id
     AND r.status = 'published'
     AND r.visibility = 'public'::public.recommendation_visibility
     AND r.updated_at = p_review_updated_at;

  RETURN FOUND;
END;
$$;

ALTER FUNCTION public.store_review_ai_summary(uuid, text, text, timestamptz) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.store_review_ai_summary(uuid, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_review_ai_summary(uuid, text, text, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.store_review_embedding(
  p_review_id uuid,
  p_embedding text,
  p_title text,
  p_description text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_review_id IS NULL OR p_embedding IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.reviews r
     SET embedding = p_embedding::extensions.vector,
         embedding_updated_at = now()
   WHERE r.id = p_review_id
     AND r.status = 'published'
     AND r.visibility = 'public'::public.recommendation_visibility
     AND r.title IS NOT DISTINCT FROM p_title
     AND r.description IS NOT DISTINCT FROM p_description;

  RETURN FOUND;
END;
$$;

ALTER FUNCTION public.store_review_embedding(uuid, text, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.store_review_embedding(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_review_embedding(uuid, text, text, text) TO service_role;

-- ===========================================================================
-- 3. Product relationships follow their source reviews
--    metadata.source_reviews = { "<review id>": { confidence, quote, user_id, updated_at } }
-- ===========================================================================

-- Read gate. A record that is not review-derived passes; a review-derived
-- record needs a non-empty, well-formed source list whose reviews are all
-- published and Public right now. Anything malformed fails closed.
CREATE OR REPLACE FUNCTION public.relationship_sources_eligible(p_metadata jsonb)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_metadata IS NULL
         OR NOT (p_metadata ? 'review_id' OR p_metadata ? 'source_reviews') THEN true
    WHEN jsonb_typeof(p_metadata->'source_reviews') IS DISTINCT FROM 'object'
         OR p_metadata->'source_reviews' = '{}'::jsonb THEN false
    ELSE NOT EXISTS (
      SELECT 1
      FROM jsonb_object_keys(p_metadata->'source_reviews') AS k(review_id)
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.reviews r
        WHERE r.id::text = k.review_id
          AND r.status = 'published'
          AND r.visibility = 'public'::public.recommendation_visibility
      )
    )
  END;
$$;

ALTER FUNCTION public.relationship_sources_eligible(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.relationship_sources_eligible(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.relationship_sources_eligible(jsonb) TO anon, authenticated, service_role;

ALTER POLICY "Anyone can view approved relationships" ON public.product_relationships
  USING ((confidence_score >= 0.6) AND public.relationship_sources_eligible(metadata));
ALTER POLICY "Public can view verified relationships" ON public.product_relationships
  USING ((confidence_score >= 0.8) AND public.relationship_sources_eligible(metadata));

-- Backend readers bypass row-level security, so they read through this view.
CREATE OR REPLACE VIEW public.eligible_product_relationships
WITH (security_invoker = on) AS
  SELECT pr.id, pr.entity_a_id, pr.entity_b_id, pr.relationship_type,
         pr.confidence_score, pr.consensus_count, pr.avg_confidence,
         pr.category, pr.created_at, pr.last_confirmed_at
  FROM public.product_relationships pr
  WHERE public.relationship_sources_eligible(pr.metadata);

REVOKE ALL ON public.eligible_product_relationships FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.eligible_product_relationships TO service_role;

-- Removes a review's contribution (and any contribution whose review is no
-- longer eligible). A relationship with nothing left is deleted. With NULL it
-- checks every relationship.
CREATE OR REPLACE FUNCTION public.derived_prune_relationship_sources(p_review_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  rec record;
  v_sources jsonb;
  v_changed integer := 0;
BEGIN
  FOR rec IN
    SELECT pr.id, pr.metadata, pr.metadata->'source_reviews' AS sources
    FROM public.product_relationships pr
    WHERE jsonb_typeof(pr.metadata->'source_reviews') = 'object'
      AND (p_review_id IS NULL OR (pr.metadata->'source_reviews') ? p_review_id::text)
    FOR UPDATE
  LOOP
    SELECT COALESCE(jsonb_object_agg(s.key, s.value), '{}'::jsonb) INTO v_sources
    FROM jsonb_each(rec.sources) s
    WHERE (p_review_id IS NULL OR s.key <> p_review_id::text)
      AND EXISTS (
        SELECT 1
        FROM public.reviews r
        WHERE r.id::text = s.key
          AND r.status = 'published'
          AND r.visibility = 'public'::public.recommendation_visibility
      );

    IF v_sources = rec.sources THEN
      CONTINUE;
    END IF;

    IF v_sources = '{}'::jsonb THEN
      DELETE FROM public.product_relationships WHERE id = rec.id;
    ELSE
      UPDATE public.product_relationships
         SET metadata = jsonb_set(rec.metadata, '{source_reviews}', v_sources)
       WHERE id = rec.id;
    END IF;
    v_changed := v_changed + 1;
  END LOOP;

  RETURN v_changed;
END;
$$;

ALTER FUNCTION public.derived_prune_relationship_sources(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.derived_prune_relationship_sources(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.derived_prune_relationship_sources(uuid) TO service_role;

-- Write guard. Every source review is re-checked on every write (share lock, so
-- a concurrent visibility change or delete waits); a new or changed
-- contribution must carry the review version it was read at; all review-derived
-- fields are recomputed from the sources.
CREATE OR REPLACE FUNCTION public.product_relationships_source_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new jsonb := '{}'::jsonb;
  v_old jsonb := '{}'::jsonb;
  v_clean jsonb := '{}'::jsonb;
  v_key text;
  v_val jsonb;
  v_uuid uuid;
  v_review record;
  v_conf numeric;
  v_expected text;
  v_primary text;
BEGIN
  IF jsonb_typeof(NEW.metadata->'source_reviews') = 'object' THEN
    v_new := NEW.metadata->'source_reviews';
  END IF;
  IF TG_OP = 'UPDATE' AND jsonb_typeof(OLD.metadata->'source_reviews') = 'object' THEN
    v_old := OLD.metadata->'source_reviews';
  END IF;

  IF v_new = '{}'::jsonb THEN
    -- Provenance cannot be stripped from review-derived evidence, and a row
    -- cannot claim a review origin without it.
    IF v_old <> '{}'::jsonb
       OR COALESCE(NEW.metadata, '{}'::jsonb) ? 'review_id'
       OR COALESCE(NEW.metadata, '{}'::jsonb) ? 'source_reviews' THEN
      RAISE EXCEPTION 'relationship_source_required' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  FOR v_key, v_val IN SELECT s.key, s.value FROM jsonb_each(v_new) s LOOP
    BEGIN
      v_uuid := v_key::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'relationship_source_not_eligible' USING ERRCODE = '23514';
    END;

    SELECT r.id, r.user_id, r.updated_at INTO v_review
    FROM public.reviews r
    WHERE r.id = v_uuid
      AND r.status = 'published'
      AND r.visibility = 'public'::public.recommendation_visibility
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'relationship_source_not_eligible' USING ERRCODE = '23514';
    END IF;

    IF NOT (v_old ? v_key) OR (v_old->v_key) IS DISTINCT FROM v_val THEN
      IF jsonb_typeof(v_val) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'relationship_source_invalid' USING ERRCODE = '23514';
      END IF;
      v_expected := v_val->>'updated_at';
      IF v_expected IS NULL OR v_expected::timestamptz IS DISTINCT FROM v_review.updated_at THEN
        RAISE EXCEPTION 'relationship_source_changed' USING ERRCODE = '23514';
      END IF;
      v_conf := (v_val->>'confidence')::numeric;
      IF v_conf IS NULL OR v_conf < 0 OR v_conf > 1 THEN
        RAISE EXCEPTION 'relationship_source_invalid' USING ERRCODE = '23514';
      END IF;
      v_val := v_val || jsonb_build_object('user_id', v_review.user_id);
    END IF;

    v_clean := v_clean || jsonb_build_object(v_review.id::text, v_val);
  END LOOP;

  v_primary := NEW.metadata->>'review_id';
  IF v_primary IS NULL OR NOT (v_clean ? v_primary) THEN
    SELECT k INTO v_primary FROM jsonb_object_keys(v_clean) AS k ORDER BY k LIMIT 1;
  END IF;

  NEW.metadata := NEW.metadata
    || jsonb_build_object('source_reviews', v_clean, 'review_id', v_primary);

  SELECT count(*)::integer, avg((s.value->>'confidence')::double precision)
    INTO NEW.consensus_count, NEW.avg_confidence
  FROM jsonb_each(v_clean) s;
  NEW.confirmation_count := NEW.consensus_count;
  NEW.confidence_score := COALESCE((v_clean->v_primary->>'confidence')::numeric, NEW.confidence_score);
  NEW.evidence_text := v_clean->v_primary->>'quote';
  NEW.discovered_from_user_id := (v_clean->v_primary->>'user_id')::uuid;

  -- The embedding describes the quote; drop it when the quote changes.
  IF TG_OP = 'UPDATE' AND NEW.evidence_text IS DISTINCT FROM OLD.evidence_text THEN
    NEW.embedding := NULL;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.product_relationships_source_guard() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.product_relationships_source_guard() FROM PUBLIC, anon, authenticated;

-- Adds one review's contribution in a single step (backend only).
CREATE OR REPLACE FUNCTION public.add_relationship_source(
  p_entity_a_id uuid,
  p_entity_b_id uuid,
  p_relationship_type text,
  p_category text,
  p_review_id uuid,
  p_review_updated_at timestamptz,
  p_confidence numeric,
  p_quote text,
  p_extra jsonb DEFAULT '{}'::jsonb
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing record;
  v_entry jsonb;
BEGIN
  IF p_entity_a_id IS NULL OR p_entity_b_id IS NULL OR p_relationship_type IS NULL
     OR p_review_id IS NULL OR p_review_updated_at IS NULL OR p_confidence IS NULL THEN
    RAISE EXCEPTION 'relationship_source_invalid' USING ERRCODE = '23514';
  END IF;

  v_entry := jsonb_build_object(
    'confidence', p_confidence,
    'quote', p_quote,
    'updated_at', p_review_updated_at
  );

  SELECT pr.id, pr.metadata INTO v_existing
  FROM public.product_relationships pr
  WHERE pr.entity_a_id = p_entity_a_id
    AND pr.entity_b_id = p_entity_b_id
    AND pr.relationship_type = p_relationship_type
  FOR UPDATE;

  IF FOUND THEN
    IF jsonb_typeof(v_existing.metadata->'source_reviews') = 'object'
       AND (v_existing.metadata->'source_reviews') ? p_review_id::text THEN
      RETURN 'unchanged';
    END IF;

    UPDATE public.product_relationships pr
       SET metadata = jsonb_set(
             COALESCE(pr.metadata, '{}'::jsonb),
             '{source_reviews}',
             (CASE WHEN jsonb_typeof(pr.metadata->'source_reviews') = 'object'
                   THEN pr.metadata->'source_reviews' ELSE '{}'::jsonb END)
               || jsonb_build_object(p_review_id::text, v_entry)
           ),
           last_confirmed_at = now()
     WHERE pr.id = v_existing.id;
    RETURN 'updated';
  END IF;

  INSERT INTO public.product_relationships (
    entity_a_id, entity_b_id, relationship_type, category, confidence_score, metadata
  ) VALUES (
    p_entity_a_id, p_entity_b_id, p_relationship_type, p_category, p_confidence,
    COALESCE(p_extra, '{}'::jsonb) || jsonb_build_object(
      'review_id', p_review_id::text,
      'source_reviews', jsonb_build_object(p_review_id::text, v_entry)
    )
  );
  RETURN 'inserted';
END;
$$;

ALTER FUNCTION public.add_relationship_source(uuid, uuid, text, text, uuid, timestamptz, numeric, text, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.add_relationship_source(uuid, uuid, text, text, uuid, timestamptz, numeric, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_relationship_source(uuid, uuid, text, text, uuid, timestamptz, numeric, text, jsonb) TO service_role;

-- Existing rows: record their source in the new shape (before the guard exists).
DROP TRIGGER IF EXISTS product_relationships_source_guard ON public.product_relationships;

UPDATE public.product_relationships pr
   SET metadata = pr.metadata || jsonb_build_object(
         'source_reviews',
         jsonb_build_object(
           pr.metadata->>'review_id',
           jsonb_strip_nulls(jsonb_build_object(
             'confidence', pr.confidence_score,
             'quote', pr.evidence_text,
             'user_id', pr.discovered_from_user_id,
             'updated_at', (SELECT r.updated_at FROM public.reviews r
                             WHERE r.id::text = pr.metadata->>'review_id')
           ))
         )
       )
 WHERE pr.metadata ? 'review_id'
   AND jsonb_typeof(pr.metadata->'source_reviews') IS DISTINCT FROM 'object';

CREATE TRIGGER product_relationships_source_guard
  BEFORE INSERT OR UPDATE ON public.product_relationships
  FOR EACH ROW EXECUTE FUNCTION public.product_relationships_source_guard();

-- Semantic search: same rules as before, plus the relationship source gate.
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
      AND public.relationship_sources_eligible(pr.metadata)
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

REVOKE ALL ON FUNCTION public.search_all_content(extensions.vector, uuid, double precision, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_all_content(extensions.vector, uuid, double precision, integer) TO service_role;

-- ===========================================================================
-- 4. Entity AI summary and similarity cache
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.derived_clear_entity_summary(p_entity_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.entities e
     SET ai_dynamic_review_summary = NULL,
         ai_dynamic_review_summary_last_generated_at = NULL,
         ai_dynamic_review_summary_model_used = NULL
   WHERE e.id = p_entity_id
     AND (e.ai_dynamic_review_summary IS NOT NULL
          OR e.ai_dynamic_review_summary_last_generated_at IS NOT NULL
          OR e.ai_dynamic_review_summary_model_used IS NOT NULL);
$$;

ALTER FUNCTION public.derived_clear_entity_summary(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.derived_clear_entity_summary(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.derived_clear_entity_summary(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.derived_clear_user_similarities(p_user_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.user_similarities s
   WHERE s.user_a_id = p_user_id OR s.user_b_id = p_user_id;
$$;

ALTER FUNCTION public.derived_clear_user_similarities(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.derived_clear_user_similarities(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.derived_clear_user_similarities(uuid) TO service_role;

-- Stored only if every source review is still eligible and unchanged (share
-- lock, re-check, then write). A concurrent review change either waits for
-- this write and then clears it, or is seen by the re-check.
CREATE OR REPLACE FUNCTION public.store_entity_ai_summary(
  p_entity_id uuid,
  p_summary text,
  p_model text,
  p_sources jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ok integer;
BEGIN
  IF p_entity_id IS NULL
     OR p_summary IS NULL OR btrim(p_summary) = ''
     OR jsonb_typeof(p_sources) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_sources) = 0 THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.reviews r
  WHERE r.id IN (SELECT (x->>'id')::uuid FROM jsonb_array_elements(p_sources) x)
  FOR SHARE;

  SELECT count(*) INTO v_ok
  FROM jsonb_array_elements(p_sources) x
  JOIN public.reviews r ON r.id = (x->>'id')::uuid
  WHERE r.entity_id = p_entity_id
    AND r.status = 'published'
    AND r.visibility = 'public'::public.recommendation_visibility
    AND r.updated_at = (x->>'updated_at')::timestamptz;

  IF v_ok <> jsonb_array_length(p_sources) THEN
    RETURN false;
  END IF;

  UPDATE public.entities e
     SET ai_dynamic_review_summary = p_summary,
         ai_dynamic_review_summary_last_generated_at = now(),
         ai_dynamic_review_summary_model_used = p_model
   WHERE e.id = p_entity_id;

  RETURN FOUND;
END;
$$;

ALTER FUNCTION public.store_entity_ai_summary(uuid, text, text, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.store_entity_ai_summary(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_entity_ai_summary(uuid, text, text, jsonb) TO service_role;

-- ===========================================================================
-- 5. Invalidate shared derived data when a published Public review is edited,
--    made Private, unpublished or deleted, or one of its timeline updates is
--    edited or removed. All-or-nothing: this runs inside the review change, so
--    if it cannot complete the review change is rolled back too. Lock
--    conflicts are retried up to three times.
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.reviews_invalidate_derived_data()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

ALTER FUNCTION public.reviews_invalidate_derived_data() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reviews_invalidate_derived_data() FROM PUBLIC, anon, authenticated;

-- Named to run after the existing review triggers, including the Mux ones.
DROP TRIGGER IF EXISTS zzz_reviews_invalidate_derived_data ON public.reviews;
CREATE TRIGGER zzz_reviews_invalidate_derived_data
  AFTER UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_invalidate_derived_data();

-- ===========================================================================
-- 6. One-time cleanup, guarded: exactly the one stale relationship goes,
--    otherwise the whole migration is rolled back
-- ===========================================================================
DO $$
DECLARE
  v_before integer;
  v_after integer;
  v_changed integer;
BEGIN
  SELECT count(*) INTO v_before FROM public.product_relationships;
  v_changed := public.derived_prune_relationship_sources(NULL);
  SELECT count(*) INTO v_after FROM public.product_relationships;

  IF v_before - v_after <> 1
     OR v_changed <> 1
     OR EXISTS (SELECT 1 FROM public.product_relationships
                 WHERE id = 'ff17c580-94dc-4d0a-bcbf-76bf549357bb')
     OR NOT EXISTS (SELECT 1 FROM public.product_relationships
                     WHERE id = '845e94e7-7696-4f5e-9e91-183af789c974') THEN
    RAISE EXCEPTION 'A4 cleanup expected to remove exactly one stale relationship (removed %, changed %)',
      v_before - v_after, v_changed;
  END IF;
END $$;