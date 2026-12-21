-- Step 4B.2 isolated verification (after the draft is applied); everything rolls back.
BEGIN;
CREATE SCHEMA test_support;
CREATE FUNCTION test_support.assert(p_name text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_name; END IF;
 RAISE NOTICE 'PASS: %',p_name;
END $$;
CREATE FUNCTION test_support.r(n int, answers jsonb) RETURNS jsonb LANGUAGE sql AS $$
 SELECT jsonb_build_object('reviewer',('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'rating',4,'intent','yes','source','review_explicit',
  'answers',answers,'food_tags',NULL,'update_count',0,'review_id',('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,
  'created_at','2026-01-01'::timestamptz + n*interval '1 day') $$;
CREATE FUNCTION test_support.attrs(scope jsonb) RETURNS text[] LANGUAGE sql AS $$
 SELECT coalesce(array_agg((a->>'id')||'/'||(a->>'label')||'/'||(a->>'respondents')||'/'||(a->>'average') ORDER BY o), '{}')
 FROM jsonb_array_elements(scope->'attributes') WITH ORDINALITY x(a,o) $$;

DO $$ DECLARE c jsonb; BEGIN
 PERFORM test_support.assert('exactly two rows added: 356 definitions, 44 attributes, 5 place attributes',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=356
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE kind='attribute')=44
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='attribute_ratings')=5);
 PERFORM test_support.assert('new ids exist exactly once, for place only, with the same metadata shape as every other attribute',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||kind||'/'||label||'/'||ordinal||'/'||(sentiment IS NULL)||'/'||(emoji IS NULL) ORDER BY ordinal)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('food_quality','room_comfort'))
  = ARRAY['place/attribute_ratings/food_quality/attribute/Food quality/3/true/true','place/attribute_ratings/room_comfort/attribute/Room comfort/4/true/true']
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE kind='attribute' AND (sentiment IS NOT NULL OR emoji IS NOT NULL OR field<>'attribute_ratings')));
 PERFORM test_support.assert('the three earlier place attributes are exactly as before and no position or label repeats',
  (SELECT array_agg(id||'/'||label||'/'||ordinal ORDER BY ordinal) FROM private_decision_engine.canonical_definitions
   WHERE entity_type='place' AND field='attribute_ratings' AND ordinal<3) = ARRAY['atmosphere/Atmosphere/0','cleanliness/Cleanliness/1','service/Service/2']
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE kind='attribute' GROUP BY entity_type, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE kind='attribute' GROUP BY entity_type, lower(label) HAVING count(*)>1));

 -- Dining: four details, each with its own respondent count; one respondent is enough.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"attribute_ratings":{"food_quality":5,"service":4,"cleanliness":5,"atmosphere":4}}'),
  test_support.r(2,'{"attribute_ratings":{"food_quality":4,"service":3}}'),
  test_support.r(3,'{"attribute_ratings":{"atmosphere":5}}')),'place');
 PERFORM test_support.assert('Food quality is averaged beside the existing details, in registered order, with independent counts',
  test_support.attrs(c)=ARRAY['atmosphere/Atmosphere/2/4.5','cleanliness/Cleanliness/1/5.0','service/Service/2/3.5','food_quality/Food quality/2/4.5']);
 -- Lodging, including an older review that rated Atmosphere before the place became a hotel.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"attribute_ratings":{"atmosphere":4,"cleanliness":5,"service":3}}'),
  test_support.r(2,'{"attribute_ratings":{"room_comfort":5,"cleanliness":4,"service":4}}'),
  test_support.r(3,'{"attribute_ratings":{"room_comfort":4,"atmosphere":4,"cleanliness":5,"service":3}}')),'place');
 PERFORM test_support.assert('Room comfort is averaged; the earlier Atmosphere ratings keep counting and nothing is remapped',
  test_support.attrs(c)=ARRAY['atmosphere/Atmosphere/2/4.0','cleanliness/Cleanliness/3/4.7','service/Service/3/3.3','room_comfort/Room comfort/2/4.5']);
 -- Parks: nothing new; an older Service rating still counts in the data (the Overview decides what to show).
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"attribute_ratings":{"atmosphere":5,"cleanliness":4,"service":2}}'),
  test_support.r(2,'{"attribute_ratings":{"atmosphere":4,"cleanliness":4}}')),'place');
 PERFORM test_support.assert('a park keeps Atmosphere, Cleanliness and an older Service rating in the data',
  test_support.attrs(c)=ARRAY['atmosphere/Atmosphere/2/4.5','cleanliness/Cleanliness/2/4.0','service/Service/1/2.0']);
 -- Validity.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"attribute_ratings":{"food_quality":0,"room_comfort":6}}'),
  test_support.r(2,'{"attribute_ratings":{"food_quality":"5","room_comfort":4.5}}'),
  test_support.r(3,'{"attribute_ratings":{"food_quality":null,"room_comfort":[5]}}'),
  test_support.r(4,'{"attribute_ratings":["food_quality"]}'),
  test_support.r(5,'{"attribute_ratings":{"food_quality":3}}')),'place');
 PERFORM test_support.assert('malformed values are ignored exactly like the existing attributes; only the valid integer counts',
  test_support.attrs(c)=ARRAY['food_quality/Food quality/1/3.0'] AND c->>'total_reviews'='5');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.r(1,'{"attribute_ratings":{"service":4}}')),'place');
 PERFORM test_support.assert('an unrated new detail does not appear', test_support.attrs(c)=ARRAY['service/Service/1/4.0']);
 -- Type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.r(1,'{"attribute_ratings":{"food_quality":5,"room_comfort":5,"taste_flavor":4}}')),'food');
 PERFORM test_support.assert('the new ids mean nothing on a food item', test_support.attrs(c)=ARRAY['taste_flavor/Taste & flavor/1/4.0']);
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.r(1,'{"attribute_ratings":{"food_quality":5,"room_comfort":5,"atmosphere":4}}')),'event');
 PERFORM test_support.assert('the new ids mean nothing on an event', test_support.attrs(c)=ARRAY['atmosphere/Atmosphere/1/4.0']);
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.r(1,'{"attribute_ratings":{"food_quality":5,"room_comfort":5,"quality":4}}')),'product');
 PERFORM test_support.assert('the new ids mean nothing on a product', test_support.attrs(c)=ARRAY['quality/Quality/1/4.0']);
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.r(1,'{"attribute_ratings":{"food_quality":5,"room_comfort":5}}')),'others');
 PERFORM test_support.assert('the new ids mean nothing on others', test_support.attrs(c)='{}');
 -- Tags are untouched by attribute rows.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food","comfortable_rooms","food_quality"]},"attribute_ratings":{"food_quality":5}}'),
  test_support.r(2,'{"liked":{"selected":["delicious_food","comfortable_rooms"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food","comfortable_rooms"]}}')),'place');
 PERFORM test_support.assert('an attribute id is never a tag; dining and lodging tags still count',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,liked,tags}') t WHERE t->>'id'='food_quality')
  AND (SELECT t->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') t WHERE t->>'id'='delicious_food')='3'
  AND (SELECT t->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') t WHERE t->>'id'='comfortable_rooms')='3');
END $$;
SELECT 'Step 4B.2: all assertions passed' AS result;
ROLLBACK;
