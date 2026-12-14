-- Step 3C.2 Checkpoint 2 (Lodging) isolated verification (after the draft is applied); everything rolls back.
BEGIN;
CREATE SCHEMA test_support;
CREATE TABLE test_support.results (name text PRIMARY KEY);
CREATE FUNCTION test_support.assert(p_name text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_name; END IF;
 INSERT INTO test_support.results VALUES(p_name);
 RAISE NOTICE 'PASS: %',p_name;
END $$;
CREATE FUNCTION test_support.r(n int, answers jsonb) RETURNS jsonb LANGUAGE sql AS $$
 SELECT jsonb_build_object('reviewer',('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'rating',4,'intent','yes','source','review_explicit',
  'answers',answers,'food_tags',NULL,'update_count',0,'review_id',('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,
  'created_at','2026-01-01'::timestamptz + n*interval '1 day') $$;
CREATE FUNCTION test_support.tag(scope jsonb, field text, tag_id text) RETURNS jsonb LANGUAGE sql AS $$
 SELECT t FROM jsonb_array_elements(scope#>ARRAY['curated',field,'tags']) t WHERE t->>'id'=tag_id $$;
CREATE FUNCTION test_support.ids(scope jsonb, field text) RETURNS text[] LANGUAGE sql AS $$
 SELECT coalesce(array_agg(t->>'id' ORDER BY o), '{}') FROM jsonb_array_elements(scope#>ARRAY['curated',field,'tags']) WITH ORDINALITY x(t,o) $$;

DO $$ DECLARE c jsonb; t jsonb; BEGIN
 PERFORM test_support.assert('exactly four rows added: 346 definitions, 10 liked and 10 could_be_better place tags',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=346
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='liked')=10
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='could_be_better')=10);
 PERFORM test_support.assert('new ids exist exactly once, for place only, with the registered field, label, sentiment and position',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||label||'/'||sentiment||'/'||ordinal ORDER BY field,ordinal,entity_type)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('comfortable_rooms','quiet_rooms','noisy_rooms','dated_facilities'))
  = ARRAY['place/could_be_better/noisy_rooms/Noisy rooms/negative/8','place/could_be_better/dated_facilities/Dated facilities/negative/9',
          'place/liked/comfortable_rooms/Comfortable rooms/positive/8','place/liked/quiet_rooms/Quiet rooms/positive/9']);
 PERFORM test_support.assert('no maintenance duplicate: Poorly maintained is the only upkeep tag and no rejected id was registered',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND label ~* 'maint')=1
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE id IN ('maintenance_issues','quiet_stay','dated_rooms','cramped_rooms','poor_service','spotless_clean','great_location','courteous_staff','good_amenities','quiet_relaxing')));
 PERFORM test_support.assert('no two place tags share a label or a position within a field',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag'
              GROUP BY field, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag' AND field IN ('liked','could_be_better','best_for')
              GROUP BY private_decision_engine.phrase_key(label) HAVING count(*)>1));
 PERFORM test_support.assert('every earlier place definition is exactly as before',
  (SELECT array_agg(field||'/'||id||'/'||label||'/'||ordinal ORDER BY field,ordinal) FROM private_decision_engine.canonical_definitions
   WHERE entity_type='place' AND field IN ('liked','could_be_better') AND ordinal < 8)
  = ARRAY['could_be_better/hard_to_find/Hard to find/0','could_be_better/long_wait/Long wait/1','could_be_better/overpriced/Overpriced/2',
          'could_be_better/poor_upkeep/Poorly maintained/3','could_be_better/unhelpful_service/Unhelpful service/4','could_be_better/slow_service/Slow service/5',
          'could_be_better/bland_food/Bland food/6','could_be_better/small_portions/Small portions/7',
          'liked/great_ambience/Great ambience/0','liked/good_service/Good service/1','liked/very_clean/Very clean/2','liked/convenient_location/Convenient location/3',
          'liked/good_value/Good value/4','liked/helpful_staff/Helpful staff/5','liked/delicious_food/Delicious food/6','liked/generous_portions/Generous portions/7']);

 -- Selected ids are counted, gated and labelled like any predefined tag, alongside the reused ones.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["comfortable_rooms","very_clean"]},"could_be_better":{"selected":["noisy_rooms"]}}'),
  test_support.r(2,'{"liked":{"selected":["comfortable_rooms","very_clean"]},"could_be_better":{"selected":["noisy_rooms","poor_upkeep"]}}'),
  test_support.r(3,'{"liked":{"selected":["comfortable_rooms","quiet_rooms"]},"could_be_better":{"selected":["dated_facilities","poor_upkeep"]}}')),'place');
 t := test_support.tag(c,'liked','comfortable_rooms');
 PERFORM test_support.assert('three reviewers selecting comfortable_rooms: shown, predefined, labelled',
  t->>'reviewers'='3' AND t->>'display_eligible'='true' AND t->>'source'='canonical' AND t->>'label'='Comfortable rooms' AND t->>'sentiment'='positive');
 PERFORM test_support.assert('count first, then registered order: comfortable_rooms, very_clean, quiet_rooms',
  test_support.ids(c,'liked')=ARRAY['comfortable_rooms','very_clean','quiet_rooms']);
 PERFORM test_support.assert('could_be_better: poor_upkeep and noisy_rooms 2 shown, dated_facilities 1 hidden; respondents 3 in both fields',
  test_support.tag(c,'could_be_better','noisy_rooms')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','noisy_rooms')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','poor_upkeep')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','poor_upkeep')->>'label'='Poorly maintained'
  AND test_support.tag(c,'could_be_better','dated_facilities')->>'display_eligible'='false'
  AND c#>>'{curated,could_be_better,respondents}'='3' AND c#>>'{curated,liked,respondents}'='3');

 -- Typed text equal to a new label becomes the predefined tag; one vote per reviewer.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["noisy_rooms"],"custom":["Noisy rooms"]}}'),
  test_support.r(2,'{"could_be_better":{"custom":["NOISY   rooms","noisy rooms"]}}'),
  test_support.r(3,'{"could_be_better":{"custom":["Noisy rooms!"]}}')),'place');
 PERFORM test_support.assert('typed "Noisy rooms" merges into the predefined tag without a duplicate; a different phrase stays separate',
  test_support.tag(c,'could_be_better','noisy_rooms')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','noisy_rooms')->>'source'='canonical'
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='noisy rooms')=1
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='Noisy rooms!' AND x->>'source'='custom')=1
  AND c#>>'{curated,could_be_better,respondents}'='3');
 -- "Maintenance issues" was not registered: typed, it stays a reviewer's own phrase and never merges into Poorly maintained.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["poor_upkeep"],"custom":["Maintenance issues"]}}'),
  test_support.r(2,'{"could_be_better":{"selected":["poor_upkeep"],"custom":["maintenance issues"]}}')),'place');
 PERFORM test_support.assert('typed "Maintenance issues" stays a custom phrase beside Poorly maintained',
  test_support.tag(c,'could_be_better','poor_upkeep')->>'reviewers'='2'
  AND (SELECT x->>'source' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='maintenance issues')='custom');

 -- Field and type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["noisy_rooms"]},"could_be_better":{"selected":["comfortable_rooms"]},"best_for":{"selected":["quiet_rooms"]}}')),'place');
 PERFORM test_support.assert('a new id under the wrong field is not counted anywhere',
  c::text !~ 'noisy_rooms' AND c::text !~ 'comfortable_rooms' AND c::text !~ 'quiet_rooms');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["comfortable_rooms"]},"could_be_better":{"selected":["noisy_rooms"]}}')),'product');
 PERFORM test_support.assert('the new ids mean nothing on a product', c::text !~ 'comfortable_rooms' AND c::text !~ 'noisy_rooms');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["comfortable_rooms"]},"could_be_better":{"selected":["noisy_rooms"]}}')),'experience');
 PERFORM test_support.assert('the new ids mean nothing on an experience', c::text !~ 'comfortable_rooms' AND c::text !~ 'noisy_rooms');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food"]}}'),test_support.r(2,'{"liked":{"selected":["delicious_food"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food"]}}')),'place');
 PERFORM test_support.assert('dining tags from Step 3C.1 still count on a place',
  test_support.tag(c,'liked','delicious_food')->>'reviewers'='3' AND test_support.tag(c,'liked','delicious_food')->>'display_eligible'='true');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp"]}}'),test_support.r(2,'{"liked":{"selected":["gentle_on_scalp"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_scalp"]}}')),'product');
 PERFORM test_support.assert('haircare tags from Checkpoint 1 still count on a product',
  test_support.tag(c,'liked','gentle_on_scalp')->>'reviewers'='3' AND test_support.tag(c,'liked','gentle_on_scalp')->>'display_eligible'='true');

 -- Existing place tags and typed phrases behave as before.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["great_ambience"],"custom":["Lovely pool"]},"could_be_better":{"selected":["long_wait"],"custom":["pricey"]}}'),
  test_support.r(2,'{"liked":{"selected":["great_ambience"],"custom":["lovely pool"]},"could_be_better":{"custom":["Pricey"]}}'),
  test_support.r(3,'{"liked":{"selected":["great_ambience"],"custom":["Lovely pool"]}}')),'place');
 PERFORM test_support.assert('existing predefined and typed place tags unchanged',
  test_support.tag(c,'liked','great_ambience')->>'reviewers'='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE x->>'label'='Lovely pool')='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='pricey')='2'
  AND jsonb_array_length(c#>'{curated,liked,tags}')=2);

 -- Moderation: a block still hides a different typed phrase, and cannot hide a predefined tag.
 INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','lovely pool','t'),('*','quiet rooms','t');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["quiet_rooms"],"custom":["Lovely pool"]}}'),test_support.r(2,'{"liked":{"selected":["quiet_rooms"],"custom":["Lovely pool"]}}'),
  test_support.r(3,'{"liked":{"selected":["quiet_rooms"],"custom":["Lovely pool"]}}')),'place');
 PERFORM test_support.assert('a blocked typed phrase stays hidden and respondents stay 3',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='lovely pool' AND (x->>'display_eligible')::boolean)
  AND c#>>'{curated,liked,respondents}'='3');
 PERFORM test_support.assert('documented behaviour: a later block on the same words does not hide the predefined tag',
  test_support.tag(c,'liked','quiet_rooms')->>'display_eligible'='true');
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
