-- Phase 13 Step 3B ROLLBACK (run only if Step 3B must be undone).
-- Restores the two functions to the exact definitions installed before Step 3B
-- (source md5 8e4f90a75c4a86e08b948288814e61cb and 4e2c07fa482179581c572ab7290c67e0),
-- then removes the Step 3B objects. Owner and execution rights of the two
-- replaced functions are kept by CREATE OR REPLACE.
-- NOTE: dropping blocked_phrase_audit discards moderation history; export it first:
--   SELECT * FROM private_decision_engine.blocked_phrase_audit ORDER BY id;
BEGIN;
CREATE OR REPLACE FUNCTION private_decision_engine.aggregate_scope(p_rows jsonb, p_type text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $fn$
WITH roots AS MATERIALIZED (
  SELECT * FROM pg_catalog.jsonb_to_recordset(p_rows) AS r(
    reviewer uuid, rating integer, intent text, source text,
    answers jsonb, food_tags jsonb, update_count bigint)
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
  -- Unknown/custom/retired codes never become curated votes. Duplicate picks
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
), field_counts AS (
  -- Valid field respondent = a reviewer with >=1 recognized curated pick.
  -- Empty/custom-only/malformed fields are not curated-consensus respondents.
  SELECT field, count(DISTINCT reviewer) AS respondents FROM picks GROUP BY field
), tag_counts AS (
  SELECT field,id,count(DISTINCT reviewer) AS reviewers FROM picks GROUP BY field,id
), tag_groups AS (
  SELECT f.field, pg_catalog.jsonb_build_object(
    'respondents',coalesce(fc.respondents,0), 'display_eligible',coalesce(fc.respondents,0)>=3,
    'tags',coalesce((SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',d.id,'label',d.label,'sentiment',d.sentiment,'emoji',d.emoji,
      'reviewers',tc.reviewers,'display_eligible',fc.respondents>=3 AND tc.reviewers>=2
    ) ORDER BY tc.reviewers DESC,d.ordinal,d.id)
      FROM tag_counts tc JOIN private_decision_engine.canonical_definitions d
        ON d.entity_type=p_type AND d.field=tc.field AND d.id=tc.id
      WHERE tc.field=f.field), '[]'::jsonb)) AS payload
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

CREATE OR REPLACE FUNCTION public.get_entity_decision_signals(p_entity_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
WITH entity AS MATERIALIZED (
  -- Match public entity access: pending is visible too, rejected/deleted is not.
  SELECT e.id,e.type::text AS type FROM public.entities e
  WHERE e.id=p_entity_id AND e.is_deleted=false AND e.approval_status IN ('approved','pending')
), eligible AS MATERIALIZED (
  -- Existing partial unique index guarantees one linked root per reviewer/entity.
  SELECT r.*, e.type AS entity_type FROM public.reviews r JOIN entity e ON e.id=r.entity_id
  WHERE r.visibility='public'::public.recommendation_visibility AND r.status='published'
), root_rows AS MATERIALIZED (
  SELECT r.user_id AS reviewer,
    private_decision_engine.valid_integer_rating(pg_catalog.to_jsonb(coalesce(r.latest_rating,r.rating::numeric))) AS rating,
    private_decision_engine.extract_v1_answers(
      CASE WHEN r.category=r.entity_type THEN r.metadata->'questionnaire' ELSE NULL END,r.entity_type) AS answers,
    CASE WHEN r.entity_type='food' THEN r.metadata->'food_tags' ELSE NULL END AS food_tags,
    updates.update_count, intent.would_recommend,
    r.metadata->'questionnaire' AS envelope,r.category,r.entity_type
  FROM eligible r
  CROSS JOIN LATERAL (
    -- Updates have no independent status/deletion column; parent eligibility
    -- governs publication. Deleted updates are removed, not soft-deleted.
    SELECT count(*) AS update_count FROM public.review_updates u WHERE u.review_id=r.id AND u.user_id=r.user_id
  ) updates
  LEFT JOIN LATERAL (
    SELECT u.would_recommend FROM public.review_updates u
    WHERE u.review_id=r.id AND u.user_id=r.user_id AND u.would_recommend IN ('yes','maybe','no','auto')
    ORDER BY u.created_at DESC,u.id DESC LIMIT 1
  ) intent ON true
), resolved AS MATERIALIZED (
  SELECT r.*, public.resolve_review_recommendation(
    CASE WHEN r.category=r.entity_type THEN r.envelope ELSE NULL END,
    r.entity_type,r.would_recommend,r.rating::numeric) AS decision FROM root_rows r
), payloads AS (
  SELECT reviewer,pg_catalog.jsonb_build_object('reviewer',reviewer,'rating',rating,
    'intent',decision->>'intent','source',decision->>'source','answers',answers,'food_tags',food_tags,'update_count',update_count) AS row
  FROM resolved
), populations AS (
  SELECT coalesce(pg_catalog.jsonb_agg(p.row),'[]'::jsonb) AS community,
    coalesce(pg_catalog.jsonb_agg(p.row) FILTER (WHERE EXISTS (
      SELECT 1 FROM public.follows f WHERE f.follower_id=auth.uid() AND f.following_id=p.reviewer
    )),'[]'::jsonb) AS circle FROM payloads p
)
SELECT pg_catalog.jsonb_build_object('version',1,'entity_id',p_entity_id,
  'entity_eligible',EXISTS(SELECT 1 FROM entity),
  'community',private_decision_engine.aggregate_scope(populations.community,(SELECT type FROM entity)),
  'circle',CASE WHEN auth.uid() IS NULL THEN NULL ELSE private_decision_engine.aggregate_scope(populations.circle,(SELECT type FROM entity)) END
) FROM populations;
$fn$;

DROP FUNCTION public.admin_set_decision_phrase_block(text,boolean,text,text);
DROP FUNCTION public.admin_list_decision_phrase_blocks();
DROP TABLE private_decision_engine.blocked_phrases;
DROP TABLE private_decision_engine.blocked_phrase_audit;
DROP FUNCTION private_decision_engine.blocked_phrases_audit();
DROP FUNCTION private_decision_engine.blocked_phrase_audit_append_only();
DROP FUNCTION private_decision_engine.valid_custom_phrase(text);
DROP FUNCTION private_decision_engine.phrase_key(text);
DROP FUNCTION private_decision_engine.normalize_phrase(text);
COMMIT;
