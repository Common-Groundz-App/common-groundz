-- Step 3C.2 Checkpoint 1 isolated verification (after the draft is applied); everything rolls back.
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
 PERFORM test_support.assert('exactly seven rows added: 342 definitions, 8 liked and 8 could_be_better product tags',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=342
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='liked')=8
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='could_be_better')=8);
 PERFORM test_support.assert('new ids exist once each for product with the registered field, label, sentiment and position; the only other use is the older food tag good_texture, unchanged',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||label||'/'||sentiment||'/'||ordinal ORDER BY field,ordinal,entity_type)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('gentle_on_scalp','pleasant_fragrance','good_texture','feels_drying','causes_buildup','overpowering_scent','poor_packaging'))
  = ARRAY['product/could_be_better/feels_drying/Feels drying/negative/4','product/could_be_better/causes_buildup/Causes buildup/negative/5',
          'product/could_be_better/overpowering_scent/Overpowering scent/negative/6','product/could_be_better/poor_packaging/Poor packaging/negative/7',
          'food/liked/good_texture/Good texture/positive/5','product/liked/gentle_on_scalp/Gentle on scalp/positive/5',
          'product/liked/pleasant_fragrance/Pleasant fragrance/positive/6','product/liked/good_texture/Good texture/positive/7']);
 PERFORM test_support.assert('no two product tags share a label or a position within a field',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND kind='tag'
              GROUP BY field, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND kind='tag' AND field IN ('liked','could_be_better','best_for')
              GROUP BY private_decision_engine.phrase_key(label) HAVING count(*)>1));
 PERFORM test_support.assert('every earlier product definition is exactly as before',
  (SELECT array_agg(field||'/'||id||'/'||label||'/'||ordinal ORDER BY field,ordinal) FROM private_decision_engine.canonical_definitions
   WHERE entity_type='product' AND field IN ('liked','could_be_better') AND ordinal < CASE field WHEN 'liked' THEN 5 ELSE 4 END)
  = ARRAY['could_be_better/stopped_working/Stopped working/0','could_be_better/flimsy/Feels flimsy/1','could_be_better/not_as_described/Not as described/2',
          'could_be_better/hard_to_clean/Hard to clean/3','liked/solid_build/Solid build/0','liked/easy_to_use/Easy to use/1',
          'liked/works_as_described/Works as described/2','liked/durable/Durable/3','liked/great_design/Great design/4']);

 -- Selected ids are counted, gated and labelled like any predefined tag.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp","works_as_described"]},"could_be_better":{"selected":["feels_drying"]}}'),
  test_support.r(2,'{"liked":{"selected":["gentle_on_scalp","works_as_described"]},"could_be_better":{"selected":["feels_drying","causes_buildup"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_scalp","pleasant_fragrance","good_texture"]},"could_be_better":{"selected":["overpowering_scent","poor_packaging"]}}')),'product');
 t := test_support.tag(c,'liked','gentle_on_scalp');
 PERFORM test_support.assert('three reviewers selecting gentle_on_scalp: shown, predefined, labelled',
  t->>'reviewers'='3' AND t->>'display_eligible'='true' AND t->>'source'='canonical' AND t->>'label'='Gentle on scalp' AND t->>'sentiment'='positive');
 PERFORM test_support.assert('count first, then registered order: gentle_on_scalp, works_as_described, pleasant_fragrance, good_texture',
  test_support.ids(c,'liked')=ARRAY['gentle_on_scalp','works_as_described','pleasant_fragrance','good_texture']);
 PERFORM test_support.assert('could_be_better: feels_drying 2 shown, the other three 1 hidden; respondents 3 in both fields',
  test_support.tag(c,'could_be_better','feels_drying')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','feels_drying')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','causes_buildup')->>'display_eligible'='false'
  AND test_support.tag(c,'could_be_better','overpowering_scent')->>'display_eligible'='false'
  AND test_support.tag(c,'could_be_better','poor_packaging')->>'display_eligible'='false'
  AND c#>>'{curated,could_be_better,respondents}'='3' AND c#>>'{curated,liked,respondents}'='3');

 -- Typed text equal to a new label becomes the predefined tag; one vote per reviewer.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["causes_buildup"],"custom":["Causes buildup"]}}'),
  test_support.r(2,'{"could_be_better":{"custom":["CAUSES   buildup","causes buildup"]}}'),
  test_support.r(3,'{"could_be_better":{"custom":["Causes buildup!"]}}')),'product');
 PERFORM test_support.assert('typed "Causes buildup" merges into the predefined tag without a duplicate; a different phrase stays separate',
  test_support.tag(c,'could_be_better','causes_buildup')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','causes_buildup')->>'source'='canonical'
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='causes buildup')=1
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='Causes buildup!' AND x->>'source'='custom')=1
  AND c#>>'{curated,could_be_better,respondents}'='3');

 -- Field and type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["feels_drying"]},"could_be_better":{"selected":["gentle_on_scalp"]},"best_for":{"selected":["good_texture"]}}')),'product');
 PERFORM test_support.assert('a new id under the wrong field is not counted anywhere',
  c::text !~ 'feels_drying' AND c::text !~ 'gentle_on_scalp' AND c::text !~ 'good_texture');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp"]},"could_be_better":{"selected":["feels_drying"]}}')),'place');
 PERFORM test_support.assert('the new ids mean nothing on a place', c::text !~ 'gentle_on_scalp' AND c::text !~ 'feels_drying');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp"]},"could_be_better":{"selected":["feels_drying"]}}')),'brand');
 PERFORM test_support.assert('the new ids mean nothing on a brand', c::text !~ 'gentle_on_scalp' AND c::text !~ 'feels_drying');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food"]}}'),test_support.r(2,'{"liked":{"selected":["delicious_food"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food"]}}')),'place');
 PERFORM test_support.assert('dining tags from Step 3C.1 still count on a place',
  test_support.tag(c,'liked','delicious_food')->>'reviewers'='3' AND test_support.tag(c,'liked','delicious_food')->>'display_eligible'='true');

 -- Existing product tags and typed phrases behave as before.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["easy_to_use"],"custom":["Smells nice"]},"could_be_better":{"selected":["flimsy"],"custom":["pricey"]}}'),
  test_support.r(2,'{"liked":{"selected":["easy_to_use"],"custom":["smells nice"]},"could_be_better":{"custom":["Pricey"]}}'),
  test_support.r(3,'{"liked":{"selected":["easy_to_use"],"custom":["Smells nice"]}}')),'product');
 PERFORM test_support.assert('existing predefined and typed product tags unchanged',
  test_support.tag(c,'liked','easy_to_use')->>'reviewers'='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE x->>'label'='Smells nice')='3'
  AND (SELECT x->>'reviewers' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='pricey')='2'
  AND jsonb_array_length(c#>'{curated,liked,tags}')=2);

 -- Moderation: a block still hides a different typed phrase, and cannot hide a predefined tag.
 INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','smells nice','t'),('*','pleasant fragrance','t');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["pleasant_fragrance"],"custom":["Smells nice"]}}'),test_support.r(2,'{"liked":{"selected":["pleasant_fragrance"],"custom":["Smells nice"]}}'),
  test_support.r(3,'{"liked":{"selected":["pleasant_fragrance"],"custom":["Smells nice"]}}')),'product');
 PERFORM test_support.assert('a blocked typed phrase stays hidden and respondents stay 3',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='smells nice' AND (x->>'display_eligible')::boolean)
  AND c#>>'{curated,liked,respondents}'='3');
 PERFORM test_support.assert('documented behaviour: a later block on the same words does not hide the predefined tag',
  test_support.tag(c,'liked','pleasant_fragrance')->>'display_eligible'='true');
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
