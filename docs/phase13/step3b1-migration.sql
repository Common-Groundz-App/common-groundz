-- APPLIED 2026-12-11 as supabase/migrations/20261211090032_1a26a192-bab9-4e31-a7c0-fa0b2696ab41.sql (unchanged apart from this line). Phase 13 Step 3B.1: recurring reviewer-typed food descriptors.
-- Extends the Step 3B custom-phrase aggregation to metadata.food_tags (food
-- entities only) and lets the phrase blocklist target that field.
-- No stored review data changes. No new objects. get_entity_decision_signals,
-- the shared helpers (normalize_phrase, phrase_key, valid_custom_phrase), the
-- audit table and admin_list_decision_phrase_blocks are NOT touched.
-- Existing all-fields ('*') blocks now also hide matching typed food descriptors.

-- 1. Blocklist may target food descriptors -------------------------------------
ALTER TABLE private_decision_engine.blocked_phrases
  DROP CONSTRAINT blocked_phrases_field_check,
  ADD CONSTRAINT blocked_phrases_field_check
    CHECK (field IN ('*','liked','could_be_better','best_for','food_tags'));

-- 2. Admin block/unblock accepts the new field (only the field list changes) ----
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
  IF p_blocked IS NULL OR v_field NOT IN ('*','liked','could_be_better','best_for','food_tags')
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

-- 3. Aggregation: typed food descriptors join the existing custom-phrase path ---
-- Three edits to the Step 3B body: custom_fields, the custom_entries source
-- array, and a NULL sentiment for typed food descriptors (as predefined ones).
CREATE OR REPLACE FUNCTION private_decision_engine.aggregate_scope(p_rows jsonb, p_type text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $fn$
WITH roots AS MATERIALIZED (
  SELECT * FROM pg_catalog.jsonb_to_recordset(p_rows) AS r(
    reviewer uuid, rating integer, intent text, source text,
    answers jsonb, food_tags jsonb, update_count bigint,
    review_id uuid, created_at timestamptz)
), rec AS (
  SELECT count(*) AS total,
    count(*) FILTER (WHERE source IN ('review_explicit','timeline_explicit') AND intent='yes') AS yes,
    count(*) FILTER (WHERE source IN ('review_explicit','timeline_explicit') AND intent='maybe') AS maybe,
    count(*) FILTER (WHERE source IN ('review_explicit','timeline_explicit') AND intent='no') AS no,
    count(*) FILTER (WHERE source='rating_inferred' AND rating>=4) AS inferred_yes,
    count(*) FILTER (WHERE source='rating_inferred' AND rating<4) AS inferred_no,
    count(*) FILTER (WHERE source='rating_inferred' AND rating IS NULL) AS unknown
  FROM roots
), repeat_answers AS (
  SELECT r.answers->>'repeat_intent' AS intent FROM roots r
  JOIN private_decision_engine.canonical_definitions d
    ON d.entity_type=p_type AND d.field='repeat_intent'
    AND d.id=r.answers->>'repeat_intent' AND d.kind='choice'
  WHERE pg_catalog.jsonb_typeof(r.answers->'repeat_intent')='string'
), repeats AS (
  SELECT count(*) AS total, count(*) FILTER (WHERE intent='yes') AS yes,
    count(*) FILTER (WHERE intent='maybe') AS maybe, count(*) FILTER (WHERE intent='no') AS no
  FROM repeat_answers
), ratings AS (
  SELECT count(rating) AS respondents, pg_catalog.round(avg(rating),1) AS average,
    count(*) FILTER (WHERE rating=1) AS one, count(*) FILTER (WHERE rating=2) AS two,
    count(*) FILTER (WHERE rating=3) AS three, count(*) FILTER (WHERE rating=4) AS four,
    count(*) FILTER (WHERE rating=5) AS five,
    count(*) FILTER (WHERE update_count>0) AS reviews_with_updates,
    coalesce(sum(update_count),0) AS total_updates FROM roots
), fields AS (
  SELECT DISTINCT field FROM private_decision_engine.canonical_definitions WHERE entity_type=p_type AND kind='tag'
), picks AS MATERIALIZED (
  -- Curated picks: unknown/retired codes are ignored here. Duplicate picks
  -- from one reviewer count once. Food labels are stored case-insensitively.
  SELECT DISTINCT r.reviewer, d.field, d.id
  FROM roots r CROSS JOIN fields f
  CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
    CASE WHEN f.field='food_tags' THEN
      CASE WHEN pg_catalog.jsonb_typeof(r.food_tags)='array' THEN r.food_tags ELSE '[]'::jsonb END
    ELSE CASE WHEN pg_catalog.jsonb_typeof(r.answers->f.field)='object'
      AND pg_catalog.jsonb_typeof(r.answers->f.field->'selected')='array'
      THEN r.answers->f.field->'selected' ELSE '[]'::jsonb END END
  ) pick(value)
  JOIN private_decision_engine.canonical_definitions d ON d.entity_type=p_type AND d.field=f.field AND d.kind='tag'
    AND CASE WHEN f.field='food_tags' THEN pg_catalog.lower(pg_catalog.btrim(pick.value #>> '{}'))=pg_catalog.lower(d.id)
      ELSE pick.value #>> '{}' = d.id END
  WHERE pg_catalog.jsonb_typeof(pick.value)='string'
), custom_fields AS (
  -- Questionnaire observation fields, plus food descriptors (Step 3B.1). The
  -- food_tags field exists only for the food entity type, and the caller
  -- passes food_tags only for food entities.
  SELECT f.field FROM fields f WHERE f.field IN ('liked','could_be_better','best_for','food_tags')
), custom_entries AS MATERIALIZED (
  SELECT r.reviewer, r.review_id, r.created_at, f.field, pick.ord,
    private_decision_engine.normalize_phrase(pick.value #>> '{}') AS label
  FROM roots r CROSS JOIN custom_fields f
  -- Food descriptors are one flat array holding predefined and typed entries;
  -- predefined ones resolve to their curated tag below, exactly once.
  CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
    CASE WHEN f.field='food_tags' THEN
      CASE WHEN pg_catalog.jsonb_typeof(r.food_tags)='array' THEN r.food_tags ELSE '[]'::jsonb END
    WHEN pg_catalog.jsonb_typeof(r.answers->f.field)='object'
      AND pg_catalog.jsonb_typeof(r.answers->f.field->'custom')='array'
      THEN r.answers->f.field->'custom' ELSE '[]'::jsonb END
  ) WITH ORDINALITY pick(value, ord)
  WHERE pg_catalog.jsonb_typeof(pick.value)='string'
), custom_resolved AS MATERIALIZED (
  -- Structurally valid phrases only. A phrase equal to a curated label or code
  -- becomes that curated tag (first by ordinal, id), as the composer does.
  SELECT c.reviewer, c.review_id, c.created_at, c.field, c.ord, c.label, k.phrase_key, m.id AS canonical_id
  FROM custom_entries c
  CROSS JOIN LATERAL (SELECT pg_catalog.lower(c.label) AS phrase_key) k
  LEFT JOIN LATERAL (
    SELECT d.id FROM private_decision_engine.canonical_definitions d
    WHERE d.entity_type=p_type AND d.field=c.field AND d.kind='tag'
      AND (private_decision_engine.phrase_key(d.label)=k.phrase_key OR pg_catalog.lower(d.id)=k.phrase_key)
    ORDER BY d.ordinal, d.id LIMIT 1
  ) m ON true
  WHERE private_decision_engine.valid_custom_phrase(c.label)
), mentions AS MATERIALIZED (
  -- One row per reviewer, field and tag. UNION removes a curated pick that the
  -- same reviewer also typed, so nobody is counted twice.
  SELECT reviewer, field, id AS tag_id, 'canonical'::text AS source, NULL::text AS phrase_key FROM picks
  UNION
  SELECT reviewer, field, canonical_id, 'canonical', NULL FROM custom_resolved WHERE canonical_id IS NOT NULL
  UNION
  SELECT reviewer, field,
    'custom:' || field || ':' || pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(field || ':' || phrase_key, 'UTF8')), 'hex'),
    'custom', phrase_key
  FROM custom_resolved WHERE canonical_id IS NULL
), field_counts AS (
  -- Valid field respondent = a reviewer with >=1 curated pick or structurally
  -- valid custom phrase. Blocking a phrase hides it but never changes this count.
  SELECT field, count(DISTINCT reviewer) AS respondents FROM mentions GROUP BY field
), custom_reviewer_label AS (
  -- One representative spelling per reviewer and phrase (their first entry).
  SELECT DISTINCT ON (reviewer, field, phrase_key) reviewer, review_id, created_at, field, phrase_key, label
  FROM custom_resolved WHERE canonical_id IS NULL
  ORDER BY reviewer, field, phrase_key, ord, label COLLATE pg_catalog."C"
), custom_labels AS (
  -- Display label = spelling used by most reviewers; ties go to the earliest
  -- review, then lowest review id, then byte order.
  SELECT DISTINCT ON (field, phrase_key) field, phrase_key, label FROM (
    SELECT field, phrase_key, label, count(*) AS uses, min(created_at) AS first_at,
      min(review_id::text COLLATE pg_catalog."C") AS first_review
    FROM custom_reviewer_label GROUP BY field, phrase_key, label
  ) v
  ORDER BY field, phrase_key, uses DESC, first_at ASC NULLS LAST,
    first_review COLLATE pg_catalog."C" ASC NULLS LAST, label COLLATE pg_catalog."C" ASC
), tag_counts AS (
  SELECT m.field, m.tag_id AS id, d.label, d.sentiment, d.emoji, d.ordinal, ''::text AS sort_label,
    'canonical'::text AS source, count(DISTINCT m.reviewer) AS reviewers
  FROM mentions m JOIN private_decision_engine.canonical_definitions d
    ON d.entity_type=p_type AND d.field=m.field AND d.id=m.tag_id
  WHERE m.source='canonical'
  GROUP BY m.field, m.tag_id, d.label, d.sentiment, d.emoji, d.ordinal
  UNION ALL
  SELECT m.field, m.tag_id, l.label,
    CASE m.field WHEN 'liked' THEN 'positive' WHEN 'could_be_better' THEN 'negative' WHEN 'food_tags' THEN NULL ELSE 'neutral' END,
    NULL::text, NULL::integer, l.label, 'custom', count(DISTINCT m.reviewer)
  FROM mentions m JOIN custom_labels l ON l.field=m.field AND l.phrase_key=m.phrase_key
  WHERE m.source='custom' AND NOT EXISTS (
    SELECT 1 FROM private_decision_engine.blocked_phrases b
    WHERE b.field IN ('*', m.field) AND b.normalized_phrase=m.phrase_key)
  GROUP BY m.field, m.tag_id, l.label
), tag_groups AS (
  SELECT f.field, pg_catalog.jsonb_build_object(
    'respondents',coalesce(fc.respondents,0), 'display_eligible',coalesce(fc.respondents,0)>=3,
    'tags',coalesce((SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',tc.id,'label',tc.label,'sentiment',tc.sentiment,'emoji',tc.emoji,
      'reviewers',tc.reviewers,'display_eligible',fc.respondents>=3 AND tc.reviewers>=2,
      'source',tc.source
    ) ORDER BY tc.reviewers DESC,tc.ordinal NULLS LAST,tc.sort_label COLLATE pg_catalog."C",tc.id)
      FROM tag_counts tc WHERE tc.field=f.field), '[]'::jsonb)) AS payload
  FROM fields f LEFT JOIN field_counts fc ON fc.field=f.field
), attribute_values AS (
  SELECT d.id, private_decision_engine.valid_integer_rating(r.answers->'attribute_ratings'->d.id) AS rating
  FROM roots r JOIN private_decision_engine.canonical_definitions d
    ON d.entity_type=p_type AND d.field='attribute_ratings' AND d.kind='attribute'
  WHERE pg_catalog.jsonb_typeof(r.answers->'attribute_ratings')='object'
), attribute_counts AS (
  SELECT id,count(rating) AS respondents, pg_catalog.round(avg(rating),1) AS average
  FROM attribute_values GROUP BY id HAVING count(rating)>0
)
SELECT pg_catalog.jsonb_build_object(
  'total_reviews',rec.total,
  'recommendation',pg_catalog.jsonb_build_object(
    'yes',rec.yes,'maybe',rec.maybe,'no',rec.no,
    'explicit_respondents',rec.yes+rec.maybe+rec.no,
    'display_eligible',rec.yes+rec.maybe+rec.no>=3,
    'yes_rate',CASE WHEN rec.yes+rec.maybe+rec.no>=3 THEN pg_catalog.round(100.0*rec.yes/(rec.yes+rec.maybe+rec.no),1) ELSE NULL END,
    'inferred_yes',rec.inferred_yes,'inferred_no',rec.inferred_no,'unknown',rec.unknown),
  'repeat_intent',pg_catalog.jsonb_build_object(
    'applicable',EXISTS(SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type=p_type AND field='repeat_intent'),
    'yes',repeats.yes,'maybe',repeats.maybe,'no',repeats.no,'respondents',repeats.total,
    'display_eligible',repeats.total>=3,
    'yes_rate',CASE WHEN repeats.total>=3 THEN pg_catalog.round(100.0*repeats.yes/repeats.total,1) ELSE NULL END),
  'rating',pg_catalog.jsonb_build_object('respondents',ratings.respondents,'average',ratings.average,
    'distribution',pg_catalog.jsonb_build_object('1',ratings.one,'2',ratings.two,'3',ratings.three,'4',ratings.four,'5',ratings.five)),
  'timeline',pg_catalog.jsonb_build_object('reviews_with_updates',ratings.reviews_with_updates,'total_updates',ratings.total_updates),
  'curated',coalesce((SELECT pg_catalog.jsonb_object_agg(field,payload) FROM tag_groups),'{}'::jsonb),
  'attributes',coalesce((SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id',d.id,'label',d.label,'respondents',a.respondents,'average',a.average
  ) ORDER BY d.ordinal,d.id) FROM attribute_counts a JOIN private_decision_engine.canonical_definitions d
    ON d.entity_type=p_type AND d.field='attribute_ratings' AND d.id=a.id), '[]'::jsonb)
) FROM rec CROSS JOIN repeats CROSS JOIN ratings;
$fn$;
