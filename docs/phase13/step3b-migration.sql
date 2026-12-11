-- APPLIED 2026-12-11 as supabase/migrations/20261211074712_c6328d4e-8a27-4c18-a6ef-652e0d28b534.sql (kept as the reviewed reference).
-- Phase 13 Step 3B: custom observation aggregation (liked / could_be_better /
-- best_for) plus a phrase blocklist with append-only history.
-- No stored review data changes. food_tags aggregation is untouched (Step 3B.1).

-- 1. Shared text helpers -----------------------------------------------------
-- One normalization for custom phrases, canonical labels and blocklist entries:
-- NFC, zero-width characters removed, every whitespace run (including tabs,
-- newlines and Unicode spaces such as NBSP) collapsed to one space, then trimmed.
CREATE FUNCTION private_decision_engine.normalize_phrase(p_text text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $fn$
  SELECT pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.regexp_replace(pg_catalog.normalize(p_text, 'NFC'), '[\u200B\u2060\uFEFF]', '', 'g'),
    '[\t\n\v\f\r \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+', ' ', 'g'), ' ');
$fn$;

-- Case-insensitive grouping key. Spelling, punctuation and negation are kept.
CREATE FUNCTION private_decision_engine.phrase_key(p_text text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $fn$
  SELECT pg_catalog.lower(private_decision_engine.normalize_phrase(p_text));
$fn$;

-- STRUCTURAL validity only (not a judgement that a phrase is appropriate).
-- Mirrors the composer contract (non-blank, at most 40 characters) and rejects
-- links, e-mail addresses, phone-like digit runs, markup and control characters.
CREATE FUNCTION private_decision_engine.valid_custom_phrase(p_clean text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $fn$
  SELECT coalesce(
    pg_catalog.char_length(p_clean) BETWEEN 1 AND 40
    AND p_clean !~ '[\u0001-\u001F\u007F-\u009F]'
    AND p_clean !~* '(https?://|www\.)'
    AND p_clean !~* '[a-z0-9-]{2,}\.(com|net|org|io|app|xyz|info|biz)(/|\M)'
    AND p_clean !~ '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
    AND p_clean !~ '[0-9]([ ().-]?[0-9]){8,}'
    AND p_clean !~ '<[A-Za-z/!][^>]*>', false);
$fn$;

-- 2. Blocklist (current state) and append-only history ------------------------
-- Scope: a phrase is blocked for one field, or for all three fields ('*').
-- It suppresses CUSTOM phrases only; the curated vocabulary is managed in the
-- canonical registry, so a phrase equal to a curated label is not affected.
CREATE TABLE private_decision_engine.blocked_phrases (
  field text NOT NULL DEFAULT '*' CHECK (field IN ('*','liked','could_be_better','best_for')),
  normalized_phrase text NOT NULL CHECK (
    normalized_phrase = private_decision_engine.phrase_key(normalized_phrase)
    AND pg_catalog.char_length(normalized_phrase) BETWEEN 1 AND 40),
  reason text,
  blocked_by uuid,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (field, normalized_phrase)
);
CREATE TABLE private_decision_engine.blocked_phrase_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action text NOT NULL CHECK (action IN ('block','unblock')),
  field text NOT NULL,
  normalized_phrase text NOT NULL,
  reason text,
  actor uuid,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
ALTER TABLE private_decision_engine.blocked_phrases OWNER TO postgres;
ALTER TABLE private_decision_engine.blocked_phrase_audit OWNER TO postgres;
ALTER TABLE private_decision_engine.blocked_phrases ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_decision_engine.blocked_phrase_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private_decision_engine.blocked_phrases FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON private_decision_engine.blocked_phrase_audit FROM PUBLIC, anon, authenticated, service_role;

-- Every block/unblock is recorded whichever path made it; history is never lost.
CREATE FUNCTION private_decision_engine.blocked_phrases_audit()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO private_decision_engine.blocked_phrase_audit(action, field, normalized_phrase, reason, actor)
    VALUES ('block', NEW.field, NEW.normalized_phrase, NEW.reason, NEW.blocked_by);
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO private_decision_engine.blocked_phrase_audit(action, field, normalized_phrase, reason, actor)
    VALUES ('unblock', OLD.field, OLD.normalized_phrase, OLD.reason, auth.uid());
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Blocked phrases cannot be edited; unblock and block again'
    USING ERRCODE = '0A000';
END;
$fn$;
CREATE TRIGGER blocked_phrases_audit_ins_del AFTER INSERT OR DELETE ON private_decision_engine.blocked_phrases
  FOR EACH ROW EXECUTE FUNCTION private_decision_engine.blocked_phrases_audit();
CREATE TRIGGER blocked_phrases_no_update BEFORE UPDATE ON private_decision_engine.blocked_phrases
  FOR EACH ROW EXECUTE FUNCTION private_decision_engine.blocked_phrases_audit();

CREATE FUNCTION private_decision_engine.blocked_phrase_audit_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN
  RAISE EXCEPTION 'Moderation history is append-only' USING ERRCODE = '0A000';
END;
$fn$;
CREATE TRIGGER blocked_phrase_audit_append_only BEFORE UPDATE OR DELETE ON private_decision_engine.blocked_phrase_audit
  FOR EACH ROW EXECUTE FUNCTION private_decision_engine.blocked_phrase_audit_append_only();
CREATE TRIGGER blocked_phrase_audit_no_truncate BEFORE TRUNCATE ON private_decision_engine.blocked_phrase_audit
  FOR EACH STATEMENT EXECUTE FUNCTION private_decision_engine.blocked_phrase_audit_append_only();

-- 3. Admin-only management (fail closed: a NULL role check is a refusal) --------
CREATE FUNCTION public.admin_set_decision_phrase_block(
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

CREATE FUNCTION public.admin_list_decision_phrase_blocks()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::public.app_role) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Admin privileges required' USING ERRCODE = '42501';
  END IF;
  RETURN pg_catalog.jsonb_build_object(
    'blocked', coalesce((SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(b) ORDER BY b.created_at DESC, b.field, b.normalized_phrase)
      FROM private_decision_engine.blocked_phrases b), '[]'::jsonb),
    'history', coalesce((SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(a) ORDER BY a.id DESC)
      FROM private_decision_engine.blocked_phrase_audit a), '[]'::jsonb));
END;
$fn$;

-- 4. Aggregation: curated picks plus recurring custom phrases ---------------------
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
  -- Step 3B scope: questionnaire observation fields only (never food_tags).
  SELECT f.field FROM fields f WHERE f.field IN ('liked','could_be_better','best_for')
), custom_entries AS MATERIALIZED (
  SELECT r.reviewer, r.review_id, r.created_at, f.field, pick.ord,
    private_decision_engine.normalize_phrase(pick.value #>> '{}') AS label
  FROM roots r CROSS JOIN custom_fields f
  CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
    CASE WHEN pg_catalog.jsonb_typeof(r.answers->f.field)='object'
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
    CASE m.field WHEN 'liked' THEN 'positive' WHEN 'could_be_better' THEN 'negative' ELSE 'neutral' END,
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

-- 5. Pass review id and creation time (label tie-breaks only; never returned) ---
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
  SELECT r.user_id AS reviewer, r.id AS review_id, r.created_at AS review_created_at,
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
    'intent',decision->>'intent','source',decision->>'source','answers',answers,'food_tags',food_tags,'update_count',update_count,
    'review_id',review_id,'created_at',review_created_at) AS row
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

-- 6. Ownership and execution rights ---------------------------------------------
ALTER FUNCTION private_decision_engine.normalize_phrase(text) OWNER TO postgres;
ALTER FUNCTION private_decision_engine.phrase_key(text) OWNER TO postgres;
ALTER FUNCTION private_decision_engine.valid_custom_phrase(text) OWNER TO postgres;
ALTER FUNCTION private_decision_engine.blocked_phrases_audit() OWNER TO postgres;
ALTER FUNCTION private_decision_engine.blocked_phrase_audit_append_only() OWNER TO postgres;
ALTER FUNCTION private_decision_engine.aggregate_scope(jsonb,text) OWNER TO postgres;
ALTER FUNCTION public.get_entity_decision_signals(uuid) OWNER TO postgres;
ALTER FUNCTION public.admin_set_decision_phrase_block(text,boolean,text,text) OWNER TO postgres;
ALTER FUNCTION public.admin_list_decision_phrase_blocks() OWNER TO postgres;
REVOKE ALL ON FUNCTION private_decision_engine.normalize_phrase(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private_decision_engine.phrase_key(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private_decision_engine.valid_custom_phrase(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private_decision_engine.blocked_phrases_audit() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private_decision_engine.blocked_phrase_audit_append_only() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private_decision_engine.aggregate_scope(jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.get_entity_decision_signals(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_entity_decision_signals(uuid) TO anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_set_decision_phrase_block(text,boolean,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.admin_list_decision_phrase_blocks() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_decision_phrase_block(text,boolean,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_decision_phrase_blocks() TO authenticated;
