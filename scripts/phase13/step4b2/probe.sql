-- Run before and after the draft: three reviewers of one place who already store the new ids.
SELECT private_decision_engine.aggregate_scope(jsonb_agg(jsonb_build_object(
  'reviewer',('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'rating',4,'intent','yes','source','review_explicit',
  'answers',answers,'food_tags',NULL,'update_count',0,'review_id',('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,
  'created_at','2026-01-01'::timestamptz + n*interval '1 day') ORDER BY n),'place')
FROM (VALUES
 (1,'{"would_recommend":"yes","liked":{"selected":["very_clean"]},"attribute_ratings":{"atmosphere":4,"cleanliness":5,"service":3,"food_quality":5}}'::jsonb),
 (2,'{"liked":{"selected":["very_clean"]},"attribute_ratings":{"room_comfort":4,"service":4}}'),
 (3,'{"attribute_ratings":{"food_quality":3,"room_comfort":5,"cleanliness":4}}')) r(n, answers);
