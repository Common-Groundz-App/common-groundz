-- Step 3C.3 Checkpoint 1 (Skincare) isolated verification (after the draft is applied); everything rolls back.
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
 PERFORM test_support.assert('exactly four rows added: 350 definitions, 9 liked and 11 could_be_better product tags',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions)=350
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='liked')=9
  AND (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='could_be_better')=11);
 PERFORM test_support.assert('new ids exist exactly once, for product only, with the registered field, label, sentiment, icon and position',
  (SELECT array_agg(entity_type||'/'||field||'/'||id||'/'||label||'/'||sentiment||'/'||emoji||'/'||ordinal ORDER BY field,ordinal,entity_type)
   FROM private_decision_engine.canonical_definitions WHERE id IN ('gentle_on_skin','noticed_breakouts','feels_greasy','experienced_irritation'))
  = ARRAY['product/could_be_better/noticed_breakouts/Noticed breakouts/negative/💥/8','product/could_be_better/feels_greasy/Feels greasy/negative/🛢️/9',
          'product/could_be_better/experienced_irritation/Experienced irritation/negative/⚡/10','product/liked/gentle_on_skin/Gentle on skin/positive/🌿/8']);
 PERFORM test_support.assert('no rejected wording or id was registered',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions
              WHERE id IN ('caused_irritation','irritating','absorbs_well','causes_breakouts','caused_breakouts','clean_ingredients')
                 OR (entity_type='product' AND lower(label) IN ('caused irritation','irritating','absorbs well','causes breakouts'))));
 PERFORM test_support.assert('no two product tags share a label or a position within a field',
  NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND kind='tag'
              GROUP BY field, ordinal HAVING count(*)>1)
  AND NOT EXISTS (SELECT 1 FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND kind='tag' AND field IN ('liked','could_be_better','best_for')
              GROUP BY private_decision_engine.phrase_key(label) HAVING count(*)>1));
 PERFORM test_support.assert('every earlier product definition, including the four reused ones, is exactly as before',
  (SELECT array_agg(field||'/'||id||'/'||label||'/'||sentiment||'/'||ordinal ORDER BY field,ordinal) FROM private_decision_engine.canonical_definitions
   WHERE entity_type='product' AND field IN ('liked','could_be_better') AND ordinal < 8)
  = ARRAY['could_be_better/stopped_working/Stopped working/negative/0','could_be_better/flimsy/Feels flimsy/negative/1','could_be_better/not_as_described/Not as described/negative/2',
          'could_be_better/hard_to_clean/Hard to clean/negative/3','could_be_better/feels_drying/Feels drying/negative/4','could_be_better/causes_buildup/Causes buildup/negative/5',
          'could_be_better/overpowering_scent/Overpowering scent/negative/6','could_be_better/poor_packaging/Poor packaging/negative/7',
          'liked/solid_build/Solid build/positive/0','liked/easy_to_use/Easy to use/positive/1','liked/works_as_described/Works as described/positive/2','liked/durable/Durable/positive/3',
          'liked/great_design/Great design/positive/4','liked/gentle_on_scalp/Gentle on scalp/positive/5','liked/pleasant_fragrance/Pleasant fragrance/positive/6','liked/good_texture/Good texture/positive/7']);
 PERFORM test_support.assert('Best For is untouched: the same product audience tags as before, none of them new',
  (SELECT count(*) FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='best_for'
     AND id IN ('gentle_on_skin','noticed_breakouts','feels_greasy','experienced_irritation'))=0
  AND (SELECT label FROM private_decision_engine.canonical_definitions WHERE entity_type='product' AND field='best_for' AND id='sensitive_gentle')='Sensitive & gentle');

 -- Selected ids are counted, gated and labelled like any predefined tag, alongside the reused ones.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_skin","works_as_described"]},"could_be_better":{"selected":["noticed_breakouts"]}}'),
  test_support.r(2,'{"liked":{"selected":["gentle_on_skin","works_as_described"]},"could_be_better":{"selected":["noticed_breakouts","feels_greasy"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_skin","good_texture"]},"could_be_better":{"selected":["experienced_irritation","feels_drying","poor_packaging"]}}')),'product');
 t := test_support.tag(c,'liked','gentle_on_skin');
 PERFORM test_support.assert('three reviewers selecting gentle_on_skin: shown, predefined, labelled',
  t->>'reviewers'='3' AND t->>'display_eligible'='true' AND t->>'source'='canonical' AND t->>'label'='Gentle on skin' AND t->>'sentiment'='positive');
 PERFORM test_support.assert('count first, then registered order: gentle_on_skin, works_as_described, good_texture',
  test_support.ids(c,'liked')=ARRAY['gentle_on_skin','works_as_described','good_texture']);
 PERFORM test_support.assert('could_be_better: noticed_breakouts 2 shown, the other four 1 hidden; respondents 3 in both fields',
  test_support.tag(c,'could_be_better','noticed_breakouts')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','noticed_breakouts')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','noticed_breakouts')->>'label'='Noticed breakouts'
  AND test_support.tag(c,'could_be_better','feels_greasy')->>'display_eligible'='false'
  AND test_support.tag(c,'could_be_better','experienced_irritation')->>'display_eligible'='false'
  AND test_support.tag(c,'could_be_better','experienced_irritation')->>'label'='Experienced irritation'
  AND test_support.tag(c,'could_be_better','feels_drying')->>'reviewers'='1'
  AND test_support.tag(c,'could_be_better','poor_packaging')->>'reviewers'='1'
  AND c#>>'{curated,could_be_better,respondents}'='3' AND c#>>'{curated,liked,respondents}'='3');

 -- Typed text equal to a new label becomes the predefined tag; one vote per reviewer.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["experienced_irritation"],"custom":["Experienced irritation"]}}'),
  test_support.r(2,'{"could_be_better":{"custom":["EXPERIENCED   irritation","experienced irritation"]}}'),
  test_support.r(3,'{"could_be_better":{"custom":["Experienced irritation!"]}}')),'product');
 PERFORM test_support.assert('typed "Experienced irritation" merges into the predefined tag without a duplicate; a different phrase stays separate',
  test_support.tag(c,'could_be_better','experienced_irritation')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','experienced_irritation')->>'source'='canonical'
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='experienced irritation')=1
  AND (SELECT count(*) FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE x->>'label'='Experienced irritation!' AND x->>'source'='custom')=1
  AND c#>>'{curated,could_be_better,respondents}'='3');
 -- The earlier wording was not registered: typed, it stays the reviewer's own phrase and never merges.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"could_be_better":{"selected":["experienced_irritation"],"custom":["Caused irritation"]}}'),
  test_support.r(2,'{"could_be_better":{"selected":["experienced_irritation"],"custom":["caused irritation"]}}'),
  test_support.r(3,'{"could_be_better":{"selected":["feels_greasy"],"custom":["Too greasy"]}}')),'product');
 PERFORM test_support.assert('typed "Caused irritation" and "Too greasy" stay custom phrases beside the predefined tags',
  test_support.tag(c,'could_be_better','experienced_irritation')->>'reviewers'='2'
  AND (SELECT x->>'source' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='caused irritation')='custom'
  AND (SELECT x->>'source' FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='too greasy')='custom'
  AND test_support.tag(c,'could_be_better','feels_greasy')->>'reviewers'='1');

 -- Field and type isolation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["noticed_breakouts"]},"could_be_better":{"selected":["gentle_on_skin"]},"best_for":{"selected":["feels_greasy","experienced_irritation"]}}')),'product');
 PERFORM test_support.assert('a new id under the wrong field is not counted anywhere',
  c::text !~ 'noticed_breakouts' AND c::text !~ 'gentle_on_skin' AND c::text !~ 'feels_greasy' AND c::text !~ 'experienced_irritation');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_skin"]},"could_be_better":{"selected":["noticed_breakouts","feels_greasy","experienced_irritation"]}}')),'place');
 PERFORM test_support.assert('the new ids mean nothing on a place', c::text !~ 'gentle_on_skin' AND c::text !~ 'noticed_breakouts' AND c::text !~ 'feels_greasy' AND c::text !~ 'experienced_irritation');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_skin"]},"could_be_better":{"selected":["noticed_breakouts","feels_greasy","experienced_irritation"]}}')),'brand');
 PERFORM test_support.assert('the new ids mean nothing on a brand', c::text !~ 'gentle_on_skin' AND c::text !~ 'noticed_breakouts' AND c::text !~ 'feels_greasy' AND c::text !~ 'experienced_irritation');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_skin"]},"could_be_better":{"selected":["feels_greasy"]}}')),'food');
 PERFORM test_support.assert('the new ids mean nothing on a food', c::text !~ 'gentle_on_skin' AND c::text !~ 'feels_greasy');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_scalp"]},"could_be_better":{"selected":["causes_buildup"]}}'),test_support.r(2,'{"liked":{"selected":["gentle_on_scalp"]},"could_be_better":{"selected":["causes_buildup"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_scalp"]},"could_be_better":{"selected":["causes_buildup"]}}')),'product');
 PERFORM test_support.assert('haircare tags from Step 3C.2 still count on a product',
  test_support.tag(c,'liked','gentle_on_scalp')->>'reviewers'='3' AND test_support.tag(c,'liked','gentle_on_scalp')->>'display_eligible'='true'
  AND test_support.tag(c,'could_be_better','causes_buildup')->>'reviewers'='3');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["delicious_food","comfortable_rooms"]}}'),test_support.r(2,'{"liked":{"selected":["delicious_food","comfortable_rooms"]}}'),
  test_support.r(3,'{"liked":{"selected":["delicious_food","comfortable_rooms"]}}')),'place');
 PERFORM test_support.assert('dining and lodging tags still count on a place',
  test_support.tag(c,'liked','delicious_food')->>'reviewers'='3' AND test_support.tag(c,'liked','comfortable_rooms')->>'reviewers'='3'
  AND test_support.tag(c,'liked','comfortable_rooms')->>'display_eligible'='true');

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
 INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','smells nice','t'),('*','gentle on skin','t'),('could_be_better','burned my face','t');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["gentle_on_skin"],"custom":["Smells nice"]},"could_be_better":{"selected":["experienced_irritation"],"custom":["Burned my face"]}}'),
  test_support.r(2,'{"liked":{"selected":["gentle_on_skin"],"custom":["Smells nice"]},"could_be_better":{"selected":["experienced_irritation"],"custom":["burned my face"]}}'),
  test_support.r(3,'{"liked":{"selected":["gentle_on_skin"],"custom":["Smells nice"]},"could_be_better":{"selected":["experienced_irritation"],"custom":["Burned my face"]}}')),'product');
 PERFORM test_support.assert('blocked typed phrases stay hidden in both fields and respondents stay 3',
  NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,liked,tags}') x WHERE lower(x->>'label')='smells nice' AND (x->>'display_eligible')::boolean)
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c#>'{curated,could_be_better,tags}') x WHERE lower(x->>'label')='burned my face' AND (x->>'display_eligible')::boolean)
  AND test_support.tag(c,'could_be_better','experienced_irritation')->>'display_eligible'='true'
  AND c#>>'{curated,liked,respondents}'='3' AND c#>>'{curated,could_be_better,respondents}'='3');
 PERFORM test_support.assert('documented behaviour: a later block on the same words does not hide the predefined tag',
  test_support.tag(c,'liked','gentle_on_skin')->>'display_eligible'='true');
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
