-- Step 3C.1 isolated verification (after the draft is applied); everything rolls back.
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
 PERFORM test_support.assert('exactly five rows added: 335 definitions, 8 liked and 8 could_be_better place tags',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=335
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='liked')=8
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND field='could_be_better')=8);
 PERFORM test_support.assert('new ids exist for place only, once each, with the registered field, sentiment and position',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||label||'/'||sentiment||'/'||ordinal ORDER BY field,ordinal)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('delicious_food','generous_portions','slow_service','bland_food','small_portions'))
  = ARRAY['place/could_be_better/slow_service/Slow service/negative/5','place/could_be_better/bland_food/Bland food/negative/6',
          'place/could_be_better/small_portions/Small portions/negative/7','place/liked/delicious_food/Delicious food/positive/6',
          'place/liked/generous_portions/Generous portions/positive/7']);
 PERFORM test_support.assert('no two place tags share a label or a position within a field',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag'
              GROUP BY field, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='place' AND kind='tag' AND field IN ('liked','could_be_better','best_for')
              GROUP BY private_decision_engine.phrase_key(label) HAVING count(*)>1));

 -- Selected ids are counted, gated and labelled like any predefined tag.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food","very_clean"]},"could_be_better":{"selected":["slow_service"]}}'),
  test_support.r(2,'{"liked":{"selected":["delicious_food","very_clean"]},"could_be_better":{"selected":["slow_service","bland_food"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food","generous_portions"]},"could_be_better":{"selected":["small_portions"]}}')),'place');
 t := test_support.tag(c,'liked','delicious_food');
 PERFORM test_support.assert('three reviewers selecting delicious_food: shown, predefined, labelled',
  t->>'reviewers'='3' AND t->>'display_eligible'='true' AND t->>'source'='canonical' AND t->>'label'='Delicious food' AND t->>'sentiment'='positive');
 PERFORM test_support.assert('equal counts keep the registered order: very_clean before generous_portions; delicious_food leads on count',
  test_support.ids(c,'liked')=ARRAY['delicious_food','very_clean','generous_portions']);
 PERFORM test_support.assert('could_be_better: slow_service 2 shown, bland_food and small_portions 1 hidden; respondents 3',
  test_support.tag(c,'could_be_better','slow_service')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','slow_service')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','bland_food')->>'display_eligible'='false'
  AND test_support.tag(c,'could_be_better','small_portions')->>'display_eligible'='false'
  AND c#>>'{curated,could_be_better,respondents}'='3' AND c#>>'{curated,liked,respondents}'='3');

 -- Typed text equal to a new label becomes the predefined tag; one vote per reviewer.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food"],"custom":["Delicious food"]}}'),
  test_support.r(2,'{"liked":{"custom":["DELICIOUS   food","delicious food"]}}'),
  test_support.r(3,'{"liked":{"custom":["Delicious food!"]}}')),'place');
 PERFORM test_support.assert('typed "Delicious food" merges into the predefined tag without a duplicate; a different phrase stays separate',
  test_support.tag(c,'liked','delicious_food')->>'reviewers'='2' AND test_support.tag(c,'liked','delicious_food')->>'source'='canonical'
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='delicious food')=1
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE x->>'label'='Delicious food!' AND x->>'source'='custom')=1
  AND c#>>'{curated,liked,respondents}'='3');

 -- Field and type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["slow_service"]},"could_be_better":{"selected":["delicious_food"]},"best_for":{"selected":["bland_food"]}}')),'place');
 PERFORM test_support.assert('a new id under the wrong field is not counted anywhere',
  c::text !~ 'slow_service' AND c::text !~ 'delicious_food' AND c::text !~ 'bland_food');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food"]},"could_be_better":{"selected":["slow_service"]}}')),'product');
 PERFORM test_support.assert('the new ids mean nothing on another entity type', c::text !~ 'delicious_food' AND c::text !~ 'slow_service');

 -- Existing place tags and typed phrases behave as before.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["great_ambience"],"custom":["Quite place"]},"could_be_better":{"selected":["hard_to_find"],"custom":["pricey"]}}'),
  test_support.r(2,'{"liked":{"selected":["great_ambience"],"custom":["quite place"]},"could_be_better":{"custom":["Pricey"]}}'),
  test_support.r(3,'{"liked":{"selected":["great_ambience"],"custom":["Quite place"]}}')),'place');
 PERFORM test_support.assert('existing predefined and typed place tags unchanged',
  test_support.tag(c,'liked','great_ambience')->>'reviewers'='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE x->>'label'='Quite place')='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='pricey')='2'
  AND jsonb_array_length(c#>'{curated,liked,tags}')=2);

 -- A typed phrase blocked AFTER registration still cannot hide a predefined tag (blocks are custom-only by design).
 INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','delicious food','t');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food"]}}'),test_support.r(2,'{"liked":{"selected":["delicious_food"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food"]}}')),'place');
 PERFORM test_support.assert('documented behaviour: a later block on the same words does not hide the predefined tag',
  test_support.tag(c,'liked','delicious_food')->>'display_eligible'='true');
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
