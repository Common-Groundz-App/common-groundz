-- Local schema-subset verification; fixtures and assertions roll back.
BEGIN;
CREATE SCHEMA test_support;
CREATE TABLE test_support.results (name text PRIMARY KEY);
CREATE FUNCTION test_support.assert(p_name text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_name; END IF;
 INSERT INTO test_support.results VALUES(p_name);
 RAISE NOTICE 'PASS: %',p_name;
END $$;
GRANT USAGE ON SCHEMA test_support TO anon,authenticated;
GRANT EXECUTE ON FUNCTION test_support.assert(text,boolean) TO anon,authenticated;
GRANT SELECT,INSERT ON test_support.results TO anon,authenticated;

DO $$ DECLARE v jsonb; x jsonb; BEGIN
 FOR x IN SELECT value FROM jsonb_array_elements('[null,"4",true,{},[],0,6,2.5,-1,1000000000000000000000]'::jsonb) LOOP
  PERFORM test_support.assert('safe attribute rejects '||x::text,private_decision_engine.valid_integer_rating(x) IS NULL);
 END LOOP;
 FOR x IN SELECT value FROM jsonb_array_elements('[1,2,3,4,5,1.0]'::jsonb) LOOP
  PERFORM test_support.assert('safe attribute accepts '||x::text,private_decision_engine.valid_integer_rating(x)=(x::text)::numeric);
 END LOOP;
 PERFORM test_support.assert('valid envelope',private_decision_engine.extract_v1_answers('{"version":1,"type":"movie","answers":{"repeat_intent":"yes"}}','movie')->>'repeat_intent'='yes');
 FOR x IN SELECT value FROM jsonb_array_elements('[null,[],"bad",{"version":"1","type":"movie","answers":{}},{"version":999,"type":"movie","answers":{"repeat_intent":"yes"}},{"version":1,"type":"food","answers":{}},{"version":1,"type":"movie","answers":[]}]'::jsonb) LOOP
  PERFORM test_support.assert('invalid envelope '||x::text,private_decision_engine.extract_v1_answers(x,'movie')='{}'::jsonb);
 END LOOP;
END $$;

INSERT INTO public.entities(id,type,approval_status) VALUES
 ('10000000-0000-0000-0000-000000000001','movie','pending'),
 ('10000000-0000-0000-0000-000000000002','food','approved'),
 ('10000000-0000-0000-0000-000000000003','course','approved'),
 ('10000000-0000-0000-0000-000000000004','others','approved'),
 ('10000000-0000-0000-0000-000000000005','movie','rejected');
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,latest_rating,metadata,status,visibility)
SELECT ('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 ('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'10000000-0000-0000-0000-000000000001','movie',5,
 CASE i WHEN 1 THEN 2 WHEN 2 THEN 1 WHEN 3 THEN 5 WHEN 4 THEN 4 WHEN 5 THEN 0 ELSE 5 END,
 CASE WHEN i<=4 THEN jsonb_build_object('questionnaire',jsonb_build_object('version',1,'type','movie','answers',jsonb_build_object(
 'would_recommend',CASE WHEN i=3 THEN 'maybe' ELSE 'yes' END,
 'repeat_intent',CASE i WHEN 1 THEN 'yes' WHEN 3 THEN 'maybe' WHEN 4 THEN 'no' ELSE 'invalid' END,
 'liked',jsonb_build_object('selected',jsonb_build_array('compelling_story','compelling_story','retired'),'custom',jsonb_build_array('strong_acting')),
 'could_be_better',jsonb_build_object('selected',jsonb_build_array('poor_pacing')),
 'best_for',jsonb_build_object('selected',jsonb_build_array('movie_night')),
 'attribute_ratings',CASE i WHEN 1 THEN '{"story":5,"acting":"4","pacing":2.5}'::jsonb WHEN 3 THEN '{"story":3,"acting":6,"visuals":true}'::jsonb WHEN 4 THEN '{"story":4,"retired":5}'::jsonb ELSE '{}'::jsonb END)))
 WHEN i=5 THEN '{"questionnaire":{"version":999,"type":"movie","answers":{"would_recommend":"yes","repeat_intent":"yes","attribute_ratings":{"story":5},"liked":{"selected":["strong_acting"]}}}}'::jsonb
 ELSE '{}'::jsonb END,'published','public' FROM generate_series(1,6) i;
-- NULL history preserves No; Auto remains an event even after rating-only update.
INSERT INTO public.review_updates(id,review_id,user_id,would_recommend,rating,created_at)
SELECT ('40000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 ('20000000-0000-0000-0000-'||lpad(CASE WHEN i<=2 THEN '1' ELSE '2' END,12,'0'))::uuid,
 ('30000000-0000-0000-0000-'||lpad(CASE WHEN i<=2 THEN '1' ELSE '2' END,12,'0'))::uuid,
 CASE i WHEN 1 THEN 'no' WHEN 3 THEN 'auto' ELSE NULL END, CASE WHEN i=4 THEN 1 ELSE NULL END,
 '2026-01-01'::timestamptz + i * interval '1 day' FROM generate_series(1,4) i;
-- Ineligible roots would dramatically alter results if leaked.
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,latest_rating,metadata,status,visibility)
SELECT ('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 ('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'10000000-0000-0000-0000-000000000001','movie',1,1,
 '{"questionnaire":{"version":1,"type":"movie","answers":{"would_recommend":"no"}}}',
 CASE WHEN i=8 THEN 'draft' ELSE 'published' END,CASE WHEN i=7 THEN 'private'::public.recommendation_visibility ELSE 'public'::public.recommendation_visibility END FROM generate_series(7,8) i;
INSERT INTO public.follows SELECT '50000000-0000-0000-0000-000000000001', ('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid FROM unnest(ARRAY[1,3,4,7,8]) i;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$ DECLARE v jsonb; c jsonb; BEGIN
 PERFORM test_support.assert('actual anon role',current_user='anon');
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001'); c:=v->'community';
 PERFORM test_support.assert('guest circle null',v->'circle'='null'::jsonb);
 PERFORM test_support.assert('pending entity eligible',(v->>'entity_eligible')::boolean);
 PERFORM test_support.assert('eligible roots only',c->>'total_reviews'='6');
 PERFORM test_support.assert('latest No survives NULL',c#>>'{recommendation,no}'='1');
 PERFORM test_support.assert('Auto plus lower rating inferred No',c#>>'{recommendation,inferred_no}'='1');
 PERFORM test_support.assert('explicit yes',c#>>'{recommendation,yes}'='1');
 PERFORM test_support.assert('explicit maybe',c#>>'{recommendation,maybe}'='1');
 PERFORM test_support.assert('explicit denominator 3',c#>>'{recommendation,explicit_respondents}'='3');
 PERFORM test_support.assert('explicit rate 33.3',c#>>'{recommendation,yes_rate}'='33.3');
 PERFORM test_support.assert('invalid rating remains unknown',c#>>'{recommendation,unknown}'='1');
 PERFORM test_support.assert('historical inferred yes',c#>>'{recommendation,inferred_yes}'='1');
 PERFORM test_support.assert('populations reconcile',
 (c#>>'{recommendation,explicit_respondents}')::int+(c#>>'{recommendation,inferred_yes}')::int+(c#>>'{recommendation,inferred_no}')::int+(c#>>'{recommendation,unknown}')::int=(c->>'total_reviews')::int);
 PERFORM test_support.assert('repeat valid denominator',c#>>'{repeat_intent,respondents}'='3');
 PERFORM test_support.assert('repeat yes maybe no',c#>>'{repeat_intent,yes}'='1' AND c#>>'{repeat_intent,maybe}'='1' AND c#>>'{repeat_intent,no}'='1');
 PERFORM test_support.assert('rating average 3.4',c#>>'{rating,average}'='3.4');
 PERFORM test_support.assert('five rings distribution',c#>'{rating,distribution}'='{"1":1,"2":1,"3":0,"4":1,"5":2}'::jsonb);
 PERFORM test_support.assert('Timeline independent depth',c#>>'{timeline,total_updates}'='4' AND c#>>'{timeline,reviews_with_updates}'='2');
 PERFORM test_support.assert('curated duplicate isolation',c#>>'{curated,liked,tags,0,reviewers}'='4' AND jsonb_array_length(c#>'{curated,liked,tags}')=1);
 PERFORM test_support.assert('curated threshold',c#>>'{curated,liked,tags,0,display_eligible}'='true');
 PERFORM test_support.assert('tradeoffs included',c#>>'{curated,could_be_better,tags,0,id}'='poor_pacing');
 PERFORM test_support.assert('Best For included',c#>>'{curated,best_for,tags,0,id}'='movie_night');
 PERFORM test_support.assert('attributes safely averaged',c#>>'{attributes,0,id}'='story' AND c#>>'{attributes,0,respondents}'='3' AND c#>>'{attributes,0,average}'='4.0' AND jsonb_array_length(c->'attributes')=1);
 BEGIN PERFORM 1 FROM private_decision_engine.canonical_definitions; RAISE EXCEPTION 'private access unexpectedly permitted'; EXCEPTION WHEN insufficient_privilege THEN PERFORM test_support.assert('anon private vocabulary denied',true); END;
 BEGIN PERFORM private_decision_engine.extract_v1_answers('{}','movie'); RAISE EXCEPTION 'helper access unexpectedly permitted'; EXCEPTION WHEN insufficient_privilege THEN PERFORM test_support.assert('anon private helper denied',true); END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000001',true);
DO $$ DECLARE v jsonb; BEGIN
 PERFORM test_support.assert('actual authenticated role',current_user='authenticated');
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('Circle eligible public only',v#>>'{circle,total_reviews}'='3');
 PERFORM test_support.assert('Circle independent denominator and gate',v#>>'{circle,recommendation,explicit_respondents}'='3' AND v#>>'{circle,recommendation,display_eligible}'='true');
 PERFORM test_support.assert('Circle explicit rate',v#>>'{circle,recommendation,yes_rate}'='33.3');
 PERFORM test_support.assert('community unchanged by viewer',v#>>'{community,total_reviews}'='6');
 BEGIN PERFORM 1 FROM private_decision_engine.canonical_definitions; RAISE EXCEPTION 'private access unexpectedly permitted'; EXCEPTION WHEN insufficient_privilege THEN PERFORM test_support.assert('authenticated private vocabulary denied',true); END;
 PERFORM set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000002',true);
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('account switch empty Circle',v#>>'{circle,total_reviews}'='0' AND v#>'{circle,recommendation,yes_rate}'='null'::jsonb);
END $$;
RESET ROLE;

-- Exercise gates, malformed shapes, Food storage and nonapplicable course.
DO $$ DECLARE rows jsonb; v jsonb; i int; BEGIN
 rows:='[{"reviewer":"30000000-0000-0000-0000-000000000001","rating":4,"intent":"yes","source":"review_explicit","answers":{"repeat_intent":"yes","liked":{"selected":["compelling_story"]}},"update_count":0}]';
 v:=private_decision_engine.aggregate_scope(rows,'movie');
 PERFORM test_support.assert('one explicit no displayed rate',v#>'{recommendation,yes_rate}'='null'::jsonb);
 PERFORM test_support.assert('one repeat no displayed rate',v#>'{repeat_intent,yes_rate}'='null'::jsonb);
 PERFORM test_support.assert('one tag no display',v#>>'{curated,liked,tags,0,display_eligible}'='false');
 rows:=rows||jsonb_build_array(jsonb_set(rows->0,'{reviewer}','"30000000-0000-0000-0000-000000000002"'));
 v:=private_decision_engine.aggregate_scope(rows,'movie');
 PERFORM test_support.assert('two explicit no displayed rate',v#>'{recommendation,yes_rate}'='null'::jsonb);
 PERFORM test_support.assert('two repeat no displayed rate',v#>'{repeat_intent,yes_rate}'='null'::jsonb);
 PERFORM test_support.assert('two tags field below three',v#>>'{curated,liked,tags,0,reviewers}'='2' AND v#>>'{curated,liked,tags,0,display_eligible}'='false');
 rows:=rows||jsonb_build_array(jsonb_set(jsonb_set(rows->0,'{reviewer}','"30000000-0000-0000-0000-000000000003"'),'{answers,liked,selected}','["strong_acting"]'));
 v:=private_decision_engine.aggregate_scope(rows,'movie');
 PERFORM test_support.assert('three field two reviewers tag display',v#>>'{curated,liked,respondents}'='3' AND v#>>'{curated,liked,tags,0,display_eligible}'='true' AND v#>>'{curated,liked,tags,1,display_eligible}'='false');
 PERFORM test_support.assert('three explicit displayed rate',v#>>'{recommendation,yes_rate}'='100.0');
 PERFORM test_support.assert('three repeat displayed rate',v#>>'{repeat_intent,yes_rate}'='100.0');
 v:=private_decision_engine.aggregate_scope(rows,'course');
 PERFORM test_support.assert('course repeat not applicable',v#>>'{repeat_intent,applicable}'='false' AND v#>>'{repeat_intent,respondents}'='0');
 v:=private_decision_engine.aggregate_scope('[{"reviewer":"30000000-0000-0000-0000-000000000001","rating":null,"source":"rating_inferred","answers":{"liked":{"selected":false},"best_for":[],"attribute_ratings":"oops"},"food_tags":{},"update_count":0}]','food');
 PERFORM test_support.assert('malformed historical shapes safely ignored',v->'attributes'='[]'::jsonb AND v#>>'{curated,liked,respondents}'='0');
 v:=private_decision_engine.aggregate_scope('[{"reviewer":"30000000-0000-0000-0000-000000000001","source":"rating_inferred","answers":{},"food_tags":["Spicy","spicy","custom",5],"update_count":0}]','food');
 PERFORM test_support.assert('Food labels normalized distinct canonical only',v#>>'{curated,food_tags,tags,0,id}'='Spicy' AND v#>>'{curated,food_tags,tags,0,reviewers}'='1' AND jsonb_array_length(v#>'{curated,food_tags,tags}')=1);
 FOR i IN 2..4 LOOP
  v:=public.get_entity_decision_signals(('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid);
  PERFORM test_support.assert('empty entity '||i,v#>>'{community,total_reviews}'='0' AND v#>'{community,recommendation,yes_rate}'='null'::jsonb AND v#>'{community,attributes}'='[]'::jsonb);
 END LOOP;
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000005');
 PERFORM test_support.assert('rejected entity excluded',v->>'entity_eligible'='false' AND v#>>'{community,total_reviews}'='0');
 UPDATE public.entities SET is_deleted=true WHERE id='10000000-0000-0000-0000-000000000001';
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('deleted entity excluded',v->>'entity_eligible'='false' AND v#>>'{community,total_reviews}'='0');
 UPDATE public.entities SET is_deleted=false WHERE id='10000000-0000-0000-0000-000000000001';
 -- Lifecycle: removing Auto restores root; later explicit event overrides Auto.
 DELETE FROM public.review_updates WHERE id='40000000-0000-0000-0000-000000000003';
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('delete Auto restores root explicit',v#>>'{community,recommendation,yes}'='2' AND v#>>'{community,recommendation,inferred_no}'='0');
 UPDATE public.review_updates SET would_recommend='no' WHERE id='40000000-0000-0000-0000-000000000004';
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('edit timeline explicit supersedes root',v#>>'{community,recommendation,no}'='2');
 UPDATE public.reviews SET visibility='private' WHERE id='20000000-0000-0000-0000-000000000004';
 v:=public.get_entity_decision_signals('10000000-0000-0000-0000-000000000001');
 PERFORM test_support.assert('visibility immediately removes root',v#>>'{community,total_reviews}'='5');
 PERFORM test_support.assert('PUBLIC execute revoked',NOT has_function_privilege('unrelated','public.get_entity_decision_signals(uuid)','EXECUTE'));
 PERFORM test_support.assert('service role not an API caller',NOT has_function_privilege('service_role','public.get_entity_decision_signals(uuid)','EXECUTE'));
 PERFORM test_support.assert('hardened RPC',EXISTS(SELECT 1 FROM pg_proc WHERE oid='public.get_entity_decision_signals(uuid)'::regprocedure AND prosecdef AND proconfig=ARRAY['search_path=""']));
END $$;
DO $$ BEGIN IF (SELECT count(*) FROM test_support.results) <> 79 THEN RAISE EXCEPTION 'Expected 79 unique assertions'; END IF; END $$;
SELECT count(*) AS pass,0 AS fail,0 AS skip FROM test_support.results;
ROLLBACK;
