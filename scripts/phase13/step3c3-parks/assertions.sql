-- Step 3C.3 Checkpoint 2 (Parks & Gardens) isolated verification (after the draft is applied); everything rolls back.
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
 PERFORM test_support.assert('exactly four rows added: 354 definitions, 12 liked and 12 could_be_better place tags',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=354
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='liked')=12
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='could_be_better')=12);
 PERFORM test_support.assert('new ids exist exactly once, for place only, with the registered field, label, sentiment and position',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||label||'/'||sentiment||'/'||ordinal ORDER BY field,ordinal,entity_type)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('peaceful_atmosphere','pleasant_greenery','too_crowded','poor_facilities'))
  = ARRAY['place/could_be_better/too_crowded/Too crowded/negative/10','place/could_be_better/poor_facilities/Poor facilities/negative/11',
          'place/liked/peaceful_atmosphere/Peaceful atmosphere/positive/10','place/liked/pleasant_greenery/Pleasant greenery/positive/11']);
 PERFORM test_support.assert('no rejected id was registered; facilities and upkeep stay three separate place tags',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE id IN ('lush_greenery','limited_seating','scenic_views','good_walking_paths','difficult_parking','lack_of_shade'))
  AND (SELECT array_agg(id||'/'||label ORDER BY id) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND label ~* '(facilit|maint)')
      = ARRAY['dated_facilities/Dated facilities','poor_facilities/Poor facilities','poor_upkeep/Poorly maintained']);
 PERFORM test_support.assert('no two place tags share a label or a position within a field',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag'
              GROUP BY field, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag' AND field IN ('liked','could_be_better','best_for')
              GROUP BY private_decision_engine.phrase_key(label) HAVING count(*)>1));
 PERFORM test_support.assert('every earlier place definition is exactly as before',
  (SELECT array_agg(field||'/'||id||'/'||label||'/'||ordinal ORDER BY field,ordinal) FROM private_decision_engine.canonical_definitions
   WHERE entity_type='place' AND field IN ('liked','could_be_better') AND ordinal < 10)
  = ARRAY['could_be_better/hard_to_find/Hard to find/0','could_be_better/long_wait/Long wait/1','could_be_better/overpriced/Overpriced/2',
          'could_be_better/poor_upkeep/Poorly maintained/3','could_be_better/unhelpful_service/Unhelpful service/4','could_be_better/slow_service/Slow service/5',
          'could_be_better/bland_food/Bland food/6','could_be_better/small_portions/Small portions/7','could_be_better/noisy_rooms/Noisy rooms/8','could_be_better/dated_facilities/Dated facilities/9',
          'liked/great_ambience/Great ambience/0','liked/good_service/Good service/1','liked/very_clean/Very clean/2','liked/convenient_location/Convenient location/3',
          'liked/good_value/Good value/4','liked/helpful_staff/Helpful staff/5','liked/delicious_food/Delicious food/6','liked/generous_portions/Generous portions/7',
          'liked/comfortable_rooms/Comfortable rooms/8','liked/quiet_rooms/Quiet rooms/9']
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field NOT IN ('liked','could_be_better'))=14);

 -- Selected ids are counted, gated and labelled like any predefined tag, alongside the reused ones.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["peaceful_atmosphere","very_clean"]},"could_be_better":{"selected":["too_crowded"]}}'),
  test_support.r(2,'{"liked":{"selected":["peaceful_atmosphere","very_clean"]},"could_be_better":{"selected":["too_crowded","poor_upkeep"]}}'),
  test_support.r(3,'{"liked":{"selected":["peaceful_atmosphere","pleasant_greenery"]},"could_be_better":{"selected":["poor_facilities","poor_upkeep"]}}')),'place');
 t := test_support.tag(c,'liked','peaceful_atmosphere');
 PERFORM test_support.assert('three reviewers selecting peaceful_atmosphere: shown, predefined, labelled',
  t->>'reviewers'='3' AND t->>'display_eligible'='true' AND t->>'source'='canonical' AND t->>'label'='Peaceful atmosphere' AND t->>'sentiment'='positive');
 PERFORM test_support.assert('count first, then registered order: peaceful_atmosphere, very_clean, pleasant_greenery',
  test_support.ids(c,'liked')=ARRAY['peaceful_atmosphere','very_clean','pleasant_greenery']);
 PERFORM test_support.assert('could_be_better: poor_upkeep and too_crowded 2 shown, poor_facilities 1 hidden and separate from Poorly maintained; respondents 3 in both fields',
  test_support.tag(c,'could_be_better','too_crowded')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','too_crowded')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','poor_upkeep')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','poor_upkeep')->>'label'='Poorly maintained'
  AND test_support.tag(c,'could_be_better','poor_facilities')->>'reviewers'='1' AND test_support.tag(c,'could_be_better','poor_facilities')->>'display_eligible'='false'
  AND c#>>'{curated,could_be_better,respondents}'='3' AND c#>>'{curated,liked,respondents}'='3');

 -- Typed text equal to a new label becomes the predefined tag; one vote per reviewer.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["too_crowded"],"custom":["Too crowded"]}}'),
  test_support.r(2,'{"could_be_better":{"custom":["TOO   crowded","too crowded"]}}'),
  test_support.r(3,'{"could_be_better":{"custom":["Too crowded!","Crowded"]}}'),
  test_support.r(4,'{"could_be_better":{"custom":["crowded"]}}')),'place');
 PERFORM test_support.assert('typed "Too crowded" merges into the predefined tag without a duplicate; "Too crowded!" and "Crowded" stay separate typed phrases',
  test_support.tag(c,'could_be_better','too_crowded')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','too_crowded')->>'source'='canonical'
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='too crowded')=1
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='Too crowded!' AND x->>'source'='custom')=1
  AND (SELECT x->>'reviewers'||'/'||(x->>'source') FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='crowded')='2/custom'
  AND c#>>'{curated,could_be_better,respondents}'='4');
 -- Wording that was not registered stays the reviewer's own phrase and never merges into a neighbour.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["pleasant_greenery"],"custom":["Lush greenery"]},"could_be_better":{"selected":["poor_facilities","poor_upkeep"],"custom":["Limited seating"]}}'),
  test_support.r(2,'{"liked":{"selected":["pleasant_greenery"],"custom":["lush greenery"]},"could_be_better":{"selected":["poor_facilities"],"custom":["limited seating"]}}')),'place');
 PERFORM test_support.assert('typed "Lush greenery" and "Limited seating" stay custom beside Pleasant greenery and Poor facilities',
  test_support.tag(c,'liked','pleasant_greenery')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','poor_facilities')->>'reviewers'='2'
  AND test_support.tag(c,'could_be_better','poor_upkeep')->>'reviewers'='1'
  AND (SELECT x->>'source' FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='lush greenery')='custom'
  AND (SELECT x->>'source' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='limited seating')='custom');

 -- Field and type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["too_crowded"]},"could_be_better":{"selected":["peaceful_atmosphere"]},"best_for":{"selected":["pleasant_greenery","poor_facilities"]}}')),'place');
 PERFORM test_support.assert('a new id under the wrong field is not counted anywhere',
  c::text !~ 'too_crowded' AND c::text !~ 'peaceful_atmosphere' AND c::text !~ 'pleasant_greenery' AND c::text !~ 'poor_facilities');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["peaceful_atmosphere","pleasant_greenery"]},"could_be_better":{"selected":["too_crowded","poor_facilities"]}}')),'experience');
 PERFORM test_support.assert('the new ids mean nothing on an experience', c::text !~ 'peaceful_atmosphere' AND c::text !~ 'pleasant_greenery' AND c::text !~ 'too_crowded' AND c::text !~ 'poor_facilities');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["peaceful_atmosphere","pleasant_greenery"]},"could_be_better":{"selected":["too_crowded","poor_facilities"]}}')),'event');
 PERFORM test_support.assert('the new ids mean nothing on an event', c::text !~ 'peaceful_atmosphere' AND c::text !~ 'pleasant_greenery' AND c::text !~ 'too_crowded' AND c::text !~ 'poor_facilities');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["peaceful_atmosphere"]},"could_be_better":{"selected":["too_crowded"]}}')),'product');
 PERFORM test_support.assert('the new ids mean nothing on a product', c::text !~ 'peaceful_atmosphere' AND c::text !~ 'too_crowded');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food","comfortable_rooms"]},"could_be_better":{"selected":["noisy_rooms"]}}'),
  test_support.r(2,'{"liked":{"selected":["delicious_food","comfortable_rooms"]},"could_be_better":{"selected":["noisy_rooms"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food","comfortable_rooms"]},"could_be_better":{"selected":["noisy_rooms"]}}')),'place');
 PERFORM test_support.assert('dining and lodging tags still count on a place',
  test_support.tag(c,'liked','delicious_food')->>'reviewers'='3' AND test_support.tag(c,'liked','comfortable_rooms')->>'reviewers'='3'
  AND test_support.tag(c,'could_be_better','noisy_rooms')->>'display_eligible'='true');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp","gentle_on_skin"]}}'),test_support.r(2,'{"liked":{"selected":["gentle_on_scalp","gentle_on_skin"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_scalp","gentle_on_skin"]}}')),'product');
 PERFORM test_support.assert('haircare and skincare tags still count on a product',
  test_support.tag(c,'liked','gentle_on_scalp')->>'reviewers'='3' AND test_support.tag(c,'liked','gentle_on_skin')->>'display_eligible'='true');

 -- Existing place tags, Best For and typed phrases behave as before.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["great_ambience"],"custom":["Lovely lake"]},"could_be_better":{"selected":["long_wait"],"custom":["pricey"]},"best_for":{"selected":["family","kids"]}}'),
  test_support.r(2,'{"liked":{"selected":["great_ambience"],"custom":["lovely lake"]},"could_be_better":{"custom":["Pricey"]},"best_for":{"selected":["family"]}}'),
  test_support.r(3,'{"liked":{"selected":["great_ambience"],"custom":["Lovely lake"]},"best_for":{"selected":["family"]}}')),'place');
 PERFORM test_support.assert('existing predefined, Best For and typed place tags unchanged',
  test_support.tag(c,'liked','great_ambience')->>'reviewers'='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE x->>'label'='Lovely lake')='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='pricey')='2'
  AND test_support.tag(c,'best_for','family')->>'reviewers'='3'
  AND jsonb_array_length(c#>'{curated,liked,tags}')=2);

 -- Moderation.
 INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','lovely lake','t'),('best_for','too crowded','t'),('*','pleasant greenery','t');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["pleasant_greenery"],"custom":["Lovely lake"]},"could_be_better":{"custom":["Too crowded"]},"best_for":{"custom":["Too crowded"]}}'),
  test_support.r(2,'{"liked":{"selected":["pleasant_greenery"],"custom":["Lovely lake"]},"could_be_better":{"custom":["too crowded"]},"best_for":{"custom":["too crowded"]}}'),
  test_support.r(3,'{"liked":{"selected":["pleasant_greenery"],"custom":["Lovely lake"]},"could_be_better":{"selected":["too_crowded"]},"best_for":{"custom":["Too crowded"]}}')),'place');
 PERFORM test_support.assert('a blocked typed phrase stays hidden and respondents stay 3',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='lovely lake' AND (x->>'display_eligible')::boolean)
  AND c#>>'{curated,liked,respondents}'='3');
 PERFORM test_support.assert('a block on the same words in another field keeps hiding the typed phrase there; the predefined Watch-out still counts 3',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,best_for,tags}') x WHERE lower(x->>'label')='too crowded' AND (x->>'display_eligible')::boolean)
  AND test_support.tag(c,'could_be_better','too_crowded')->>'reviewers'='3' AND test_support.tag(c,'could_be_better','too_crowded')->>'source'='canonical'
  AND c#>>'{curated,best_for,respondents}'='3');
 PERFORM test_support.assert('documented behaviour: a later block on the same words does not hide the predefined tag',
  test_support.tag(c,'liked','pleasant_greenery')->>'display_eligible'='true');
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
