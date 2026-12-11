-- Step 3B.1 isolated verification; fixtures and assertions roll back.
BEGIN;
CREATE SCHEMA test_support;
CREATE TABLE test_support.results (name text PRIMARY KEY);
CREATE FUNCTION test_support.assert(p_name text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_name; END IF;
 INSERT INTO test_support.results VALUES(p_name);
 RAISE NOTICE 'PASS: %',p_name;
END $$;
CREATE FUNCTION test_support.state(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p_sql; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION test_support.uid(n int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION test_support.rid(n int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
-- One eligible root row of a food entity as get_entity_decision_signals passes it.
CREATE FUNCTION test_support.f(n int, food jsonb, answers jsonb DEFAULT '{}', created timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
 SELECT jsonb_build_object('reviewer',test_support.uid(n),'rating',4,'intent','yes','source','review_explicit','answers',answers,
  'food_tags',food,'update_count',0,'review_id',test_support.rid(n),'created_at',coalesce(created,'2026-01-01'::timestamptz + n*interval '1 day')) $$;
CREATE FUNCTION test_support.tag(scope jsonb, field text, label text) RETURNS jsonb LANGUAGE sql AS $$
 SELECT t FROM jsonb_array_elements(scope#>ARRAY['curated',field,'tags']) t WHERE t->>'label'=label $$;
CREATE FUNCTION test_support.labels(scope jsonb, field text) RETURNS text[] LANGUAGE sql AS $$
 SELECT coalesce(array_agg(t->>'label' ORDER BY o), '{}') FROM jsonb_array_elements(scope#>ARRAY['curated',field,'tags']) WITH ORDINALITY x(t,o) $$;
GRANT USAGE ON SCHEMA test_support TO anon,authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_support TO anon,authenticated;
GRANT SELECT,INSERT ON test_support.results TO anon,authenticated;

-- A. Flat-array reconciliation and per-reviewer dedupe ---------------------------------
DO $$ DECLARE c jsonb; rev jsonb; t jsonb; rows jsonb; BEGIN
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.f(1,'["Spicy","spicy","SPICY"]')),'food');
 t := c#>'{curated,food_tags,tags,0}';
 PERFORM test_support.assert('["Spicy","spicy","SPICY"]: one reviewer, one vote for the predefined Spicy tag, no typed tag',
  jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND t->>'id'='Spicy' AND t->>'label'='Spicy' AND t->>'reviewers'='1'
  AND t->>'source'='canonical' AND t->>'emoji' IS NOT NULL AND c#>>'{curated,food_tags,respondents}'='1' AND c::text !~ 'custom:');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.f(1,'["Garlicky","garlicky","GARLICKY"]')),'food');
 t := c#>'{curated,food_tags,tags,0}';
 PERFORM test_support.assert('["Garlicky","garlicky","GARLICKY"]: one typed descriptor, one vote, first spelling kept',
  jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND t->>'label'='Garlicky' AND t->>'reviewers'='1' AND t->>'source'='custom'
  AND c#>>'{curated,food_tags,respondents}'='1' AND t->>'display_eligible'='false');
 PERFORM test_support.assert('typed food descriptor id is the field-scoped full SHA-256 of UTF-8 text',
  t->>'id'='custom:food_tags:12146c5d0a441e6042c23f52271fddbec5e9c9fe19ae34462ea8ca40ccedaffa');
 PERFORM test_support.assert('typed food descriptor has no sentiment and no emoji, like predefined food tags',
  t->'sentiment'='null'::jsonb AND t->'emoji'='null'::jsonb AND (c#>'{curated,food_tags,tags,0}') ? 'sentiment'
  AND (SELECT bool_and(sentiment IS NULL) FROM private_decision_engine.canonical_definitions WHERE entity_type='food' AND field='food_tags'));
 -- Mixed predefined and typed entries across three reviewers.
 rows := jsonb_build_array(
  test_support.f(1,'["Spicy","Garlicky"]'),
  test_support.f(2,'["Savory","garlicky","Crispy patty"]'),
  test_support.f(3,'[" GARLICKY ","Creamy","  spicy\u00a0","Garlicky"]'));
 c := private_decision_engine.aggregate_scope(rows,'food');
 PERFORM test_support.assert('mixed: order is reviewers, then predefined order, then typed label',
  test_support.labels(c,'food_tags') = ARRAY['Garlicky','Spicy','Savory','Creamy','Crispy patty']);
 t := test_support.tag(c,'food_tags','Garlicky');
 PERFORM test_support.assert('mixed: recurring typed descriptor reaches the gates (3 respondents, 3 reviewers)',
  c#>>'{curated,food_tags,respondents}'='3' AND c#>>'{curated,food_tags,display_eligible}'='true' AND t->>'reviewers'='3' AND t->>'display_eligible'='true');
 PERFORM test_support.assert('mixed: label tie goes to the earliest review', test_support.tag(c,'food_tags','garlicky') IS NULL AND test_support.tag(c,'food_tags','GARLICKY') IS NULL);
 t := test_support.tag(c,'food_tags','Spicy');
 PERFORM test_support.assert('mixed: predefined tag typed with odd spacing/case still counts once for that tag',
  t->>'reviewers'='2' AND t->>'id'='Spicy' AND t->>'source'='canonical' AND t->>'display_eligible'='true');
 PERFORM test_support.assert('mixed: single-reviewer descriptors are returned but not display eligible',
  test_support.tag(c,'food_tags','Crispy patty')->>'reviewers'='1' AND test_support.tag(c,'food_tags','Crispy patty')->>'display_eligible'='false'
  AND test_support.tag(c,'food_tags','Savory')->>'display_eligible'='false' AND test_support.tag(c,'food_tags','Creamy')->>'display_eligible'='false');
 SELECT jsonb_agg(e ORDER BY o DESC) INTO rev FROM jsonb_array_elements(rows) WITH ORDINALITY x(e,o);
 PERFORM test_support.assert('deterministic across runs and input order', c = private_decision_engine.aggregate_scope(rows,'food') AND c = private_decision_engine.aggregate_scope(rev,'food'));
 PERFORM test_support.assert('no reviewer, review id or timestamp leaves the function', c::text !~ '(30000000-|20000000-|2026-01-0)' AND c::text !~ '"(reviewer|review_id|created_at)"');
END $$;

-- B. Denominators, thresholds, label choice, malformed input, isolation ------------------
DO $$ DECLARE c jsonb; b jsonb; BEGIN
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(1,'["Smoky"]'), test_support.f(2,'["smoky"]'), test_support.f(3,'["Buttery"]')),'food');
 PERFORM test_support.assert('typed-only food reviewers count as field respondents',
  c#>>'{curated,food_tags,respondents}'='3' AND c#>>'{curated,food_tags,display_eligible}'='true'
  AND test_support.tag(c,'food_tags','Smoky')->>'reviewers'='2' AND test_support.tag(c,'food_tags','Smoky')->>'display_eligible'='true'
  AND test_support.tag(c,'food_tags','Buttery')->>'display_eligible'='false');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.f(1,'["Smoky"]'), test_support.f(2,'["smoky"]')),'food');
 PERFORM test_support.assert('two reviewers but only two respondents: field gate keeps it hidden',
  test_support.tag(c,'food_tags','Smoky')->>'reviewers'='2' AND test_support.tag(c,'food_tags','Smoky')->>'display_eligible'='false' AND c#>>'{curated,food_tags,display_eligible}'='false');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(1,'["zesty","Zesty","zesty ","  zesty","ZESTY"]','{}','2026-03-01'), test_support.f(2,'["ZESTY"]','{}','2026-03-02'), test_support.f(3,'["ZESTY"]','{}','2026-03-03')),'food');
 PERFORM test_support.assert('repeating a spelling inside one review does not sway the label (one spelling per reviewer, then plurality)',
  test_support.labels(c,'food_tags') = ARRAY['ZESTY'] AND c#>>'{curated,food_tags,tags,0,reviewers}'='3');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(7,'["TIE"]','{}','2026-02-02'), test_support.f(4,'["tie"]','{}','2026-02-02'), test_support.f(9,'["Tie"]','{}','2026-02-02')),'food');
 PERFORM test_support.assert('equal use and time: lowest review id decides the label', test_support.labels(c,'food_tags') = ARRAY['tie']);
 -- Malformed shapes and elements never become descriptors or participation.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(1,'{"0":"Garlicky"}'), test_support.f(2,'"Garlicky"'), test_support.f(3,'5'), test_support.f(4,'null'), test_support.f(5,NULL), test_support.f(6,'true'),
  test_support.f(7,'[5,null,true,{"a":"Garlicky"},["Garlicky"],"","   ","\t\n","https://spam.com","www.spam.io","me@mail.co","call 98765 43210","<b>x</b>"]'),
  test_support.f(8,to_jsonb(ARRAY[repeat('x',41)])), test_support.f(9,'[]')),'food');
 PERFORM test_support.assert('malformed arrays, non-string elements, blanks and structurally invalid text are ignored',
  c#>>'{curated,food_tags,respondents}'='0' AND jsonb_array_length(c#>'{curated,food_tags,tags}')=0 AND c->>'total_reviews'='9');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(1,'["a"]'), test_support.f(2,to_jsonb(ARRAY['A', repeat('y',40)])), test_support.f(3,'["🔥","dine-in"]')),'food');
 PERFORM test_support.assert('existing validation is reused unchanged: 1 to 40 characters are valid',
  c#>>'{curated,food_tags,respondents}'='3' AND test_support.tag(c,'food_tags','a')->>'reviewers'='2'
  AND test_support.tag(c,'food_tags',repeat('y',40))->>'reviewers'='1' AND test_support.tag(c,'food_tags','dine-in')->>'reviewers'='1' AND test_support.tag(c,'food_tags','🔥')->>'reviewers'='1');
 -- Field isolation inside a food entity.
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.f(1,'["Smoky","Tender"]','{"liked":{"custom":["Smoky","Spicy"]},"best_for":{"custom":["Tender"]}}'),
  test_support.f(2,'["Smoky"]','{"liked":{"custom":["smoky"]}}')),'food');
 PERFORM test_support.assert('same words as a food descriptor and as a Highlight never merge',
  test_support.tag(c,'food_tags','Smoky')->>'reviewers'='2' AND test_support.tag(c,'liked','Smoky')->>'reviewers'='2'
  AND test_support.tag(c,'food_tags','Smoky')->>'id' LIKE 'custom:food_tags:%' AND test_support.tag(c,'liked','Smoky')->>'id' LIKE 'custom:liked:%'
  AND test_support.tag(c,'liked','Smoky')->>'sentiment'='positive' AND test_support.tag(c,'food_tags','Smoky')->'sentiment'='null'::jsonb
  AND test_support.tag(c,'best_for','Tender')->>'sentiment'='neutral');
 PERFORM test_support.assert('a predefined food name typed as a Highlight stays a typed Highlight; food tags are untouched by it',
  test_support.tag(c,'liked','Spicy')->>'source'='custom' AND test_support.tag(c,'food_tags','Spicy') IS NULL);
 -- Entity-type isolation: food_tags handed to a non-food type are never read.
 b := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.f(1,NULL,'{"liked":{"custom":["Calm"]}}'), test_support.f(2,NULL), test_support.f(3,NULL)),'place');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(test_support.f(1,'["Garlicky","Spicy"]','{"liked":{"custom":["Calm"]}}'), test_support.f(2,'["Garlicky"]'), test_support.f(3,'["garlicky"]')),'place');
 PERFORM test_support.assert('non-food entity types ignore food descriptors entirely', c = b AND NOT (c->'curated') ? 'food_tags' AND c::text !~* 'garlicky');
 PERFORM test_support.assert('only the food type has a food descriptor field',
  (SELECT array_agg(DISTINCT entity_type) FROM private_decision_engine.canonical_definitions WHERE field='food_tags') = ARRAY['food']);
END $$;

-- C. End to end through the public function ------------------------------------------------
INSERT INTO public.entities(id,type,approval_status,is_deleted) VALUES
 ('10000000-0000-0000-0000-000000000021','food','approved',false),
 ('10000000-0000-0000-0000-000000000022','place','approved',false),
 ('10000000-0000-0000-0000-000000000023','food','rejected',false);
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility,created_at)
SELECT test_support.rid(300+i), test_support.uid(300+i), '10000000-0000-0000-0000-000000000021', 'food', 4,
 jsonb_build_object('questionnaire',jsonb_build_object('version',1,'type','food','answers',jsonb_build_object('would_recommend','yes')),
  'food_tags', CASE WHEN i=1 THEN '["Garlicky","Spicy"]'::jsonb WHEN i=2 THEN '["garlicky"]'::jsonb WHEN i=3 THEN '["Garlicky"]'::jsonb WHEN i=6 THEN '["https://spam.com"]'::jsonb
   ELSE jsonb_build_array('Garlicky','SECRET-'||i) END),
 CASE WHEN i=5 THEN 'draft' ELSE 'published' END,
 (CASE WHEN i=4 THEN 'private' ELSE 'public' END)::public.recommendation_visibility, '2026-04-01'::timestamptz + i*interval '1 hour'
FROM generate_series(1,6) i;
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility)
SELECT test_support.rid(400+i+10*k::int), test_support.uid(400+i), e, 'food', 4,
 '{"questionnaire":{"version":1,"type":"food","answers":{"would_recommend":"yes"}},"food_tags":["Hiddenfood","Spicy"]}', 'published','public'
FROM generate_series(1,3) i, unnest(ARRAY['10000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000023']::uuid[]) WITH ORDINALITY x(e,k);
INSERT INTO public.follows VALUES (test_support.uid(900), test_support.uid(301)), (test_support.uid(900), test_support.uid(302)), (test_support.uid(900), test_support.uid(304));
DO $$ DECLARE v jsonb; p jsonb; BEGIN
 SET LOCAL ROLE anon;
 v := public.get_entity_decision_signals('10000000-0000-0000-0000-000000000021');
 PERFORM test_support.assert('guest: recurring typed food descriptor appears for a food entity, Circle is null',
  test_support.tag(v->'community','food_tags','Garlicky')->>'reviewers'='3' AND test_support.tag(v->'community','food_tags','Garlicky')->>'display_eligible'='true'
  AND v#>>'{community,curated,food_tags,respondents}'='3' AND v->'circle'='null'::jsonb);
 PERFORM test_support.assert('private and unpublished reviews never contribute; an invalid-only review is not a respondent',
  v::text !~ 'SECRET' AND v::text !~ 'spam' AND v#>>'{community,total_reviews}'='4');
 PERFORM test_support.assert('public payload exposes no reviewer, review id or timestamp', v::text !~ '(30000000-|20000000-|2026-04-01)' AND v::text !~ '"(reviewer|review_id|created_at)"');
 p := public.get_entity_decision_signals('10000000-0000-0000-0000-000000000022');
 PERFORM test_support.assert('place entity with food-category reviews shows no food descriptors (Step 3C territory)',
  NOT (p#>'{community,curated}') ? 'food_tags' AND p::text !~ 'Hiddenfood' AND p::text !~ 'Spicy' AND p#>>'{community,total_reviews}'='3');
 PERFORM test_support.assert('rejected food entity returns nothing', public.get_entity_decision_signals('10000000-0000-0000-0000-000000000023')->>'entity_eligible'='false'
  AND (public.get_entity_decision_signals('10000000-0000-0000-0000-000000000023'))::text !~ 'Hiddenfood');
 RESET ROLE; SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(900)::text, true);
 v := public.get_entity_decision_signals('10000000-0000-0000-0000-000000000021');
 PERFORM test_support.assert('Circle: only followed public reviewers; a followed private review is excluded',
  test_support.tag(v->'circle','food_tags','Garlicky')->>'reviewers'='2' AND v#>>'{circle,total_reviews}'='2' AND v#>>'{circle,curated,food_tags,display_eligible}'='false'
  AND test_support.tag(v->'circle','food_tags','Garlicky')->>'display_eligible'='false' AND v::text !~ 'SECRET'
  AND test_support.tag(v->'community','food_tags','Garlicky')->>'reviewers'='3');
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
END $$;

-- D. Blocklist on food descriptors -----------------------------------------------------------
INSERT INTO public.user_roles VALUES (test_support.uid(1),'admin'), (test_support.uid(2),'moderator');
DO $$ DECLARE c jsonb; b jsonb; l jsonb; rows jsonb; BEGIN
 rows := jsonb_build_array(
  test_support.f(1,'["Spicy","Garlicky"]','{"liked":{"custom":["Garlicky"]}}'),
  test_support.f(2,'["Spicy","garlicky"]','{"liked":{"custom":["Garlicky"]}}'),
  test_support.f(3,'["Garlicky"]'));
 b := private_decision_engine.aggregate_scope(rows,'food');
 SET LOCAL ROLE anon;
 PERFORM test_support.assert('guest cannot block a food descriptor', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'food_tags')$q$)='42501');
 RESET ROLE; SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(3)::text, true);
 PERFORM test_support.assert('ordinary user cannot block a food descriptor', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'food_tags')$q$)='42501');
 PERFORM set_config('request.jwt.claim.sub', test_support.uid(2)::text, true);
 PERFORM test_support.assert('moderator cannot block a food descriptor', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'food_tags')$q$)='42501');
 PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('admin: unknown fields are still rejected',
  test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'bogus')$q$)='22023'
  AND test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'FOOD_TAGS')$q$)='22023'
  AND test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'')$q$)='22023');
 PERFORM test_support.assert('admin blocks a food descriptor with the shared normalization',
  public.admin_set_decision_phrase_block(E'  GARLICKY \t', true, 'food_tags', 'test takedown') = true
  AND public.admin_set_decision_phrase_block('garlicky', true, 'food_tags') = false);
 RESET ROLE;
 c := private_decision_engine.aggregate_scope(rows,'food');
 PERFORM test_support.assert('blocked food descriptor disappears on the next read', test_support.tag(c,'food_tags','Garlicky') IS NULL AND c::text !~ 'custom:food_tags');
 PERFORM test_support.assert('blocking never changes respondents or other food tags',
  c#>'{curated,food_tags,respondents}' = b#>'{curated,food_tags,respondents}' AND c#>>'{curated,food_tags,respondents}'='3'
  AND c#>'{curated,food_tags,display_eligible}' = b#>'{curated,food_tags,display_eligible}'
  AND test_support.tag(c,'food_tags','Spicy') = test_support.tag(b,'food_tags','Spicy'));
 PERFORM test_support.assert('food-only block leaves the same words under Highlights alone', c#>'{curated,liked}' = b#>'{curated,liked}' AND test_support.tag(c,'liked','Garlicky')->>'reviewers'='2');
 PERFORM test_support.assert('everything outside curated is untouched by a block', (c - 'curated') = (b - 'curated'));
 SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('unblock food descriptor', public.admin_set_decision_phrase_block('Garlicky', false, 'food_tags') = true);
 PERFORM test_support.assert('all-fields block and a block naming a predefined food tag are accepted',
  public.admin_set_decision_phrase_block('garlicky', true) = true AND public.admin_set_decision_phrase_block('SPICY', true, 'food_tags') = true);
 RESET ROLE;
 c := private_decision_engine.aggregate_scope(rows,'food');
 PERFORM test_support.assert('all-fields block now also hides the typed food descriptor (and the Highlight)',
  c::text !~* 'garlicky' AND c#>>'{curated,food_tags,respondents}'='3' AND c#>>'{curated,liked,respondents}'='2');
 PERFORM test_support.assert('blocks never suppress predefined food tags', test_support.tag(c,'food_tags','Spicy') = test_support.tag(b,'food_tags','Spicy') AND test_support.tag(c,'food_tags','Spicy')->>'reviewers'='2');
 SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('unblock all', public.admin_set_decision_phrase_block('garlicky', false) = true AND public.admin_set_decision_phrase_block('spicy', false, 'food_tags') = true);
 l := public.admin_list_decision_phrase_blocks();
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM test_support.assert('unblocked descriptor returns unchanged', private_decision_engine.aggregate_scope(rows,'food') = b);
 PERFORM test_support.assert('history keeps every food block and unblock with the admin',
  jsonb_array_length(l->'blocked')=0 AND jsonb_array_length(l->'history')=6
  AND (SELECT array_agg((h->>'action')||':'||(h->>'field') ORDER BY (h->>'id')::int) FROM jsonb_array_elements(l->'history') h)
     = ARRAY['block:food_tags','unblock:food_tags','block:*','block:food_tags','unblock:*','unblock:food_tags']
  AND (SELECT bool_and(h->>'actor'=test_support.uid(1)::text) FROM jsonb_array_elements(l->'history') h));
 INSERT INTO private_decision_engine.blocked_phrases(field, normalized_phrase, reason) VALUES ('food_tags','direct entry','owner path');
 PERFORM test_support.assert('owner path accepts a food block; unknown fields and unnormalized text are still refused',
  (SELECT count(*) FROM private_decision_engine.blocked_phrase_audit WHERE field='food_tags' AND normalized_phrase='direct entry' AND action='block')=1
  AND test_support.state($q$INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase) VALUES ('bogus','x')$q$)='23514'
  AND test_support.state($q$INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase) VALUES ('food_tags','Not  Normal')$q$)='23514');
END $$;

-- E. Hardening and grants are unchanged by CREATE OR REPLACE --------------------------------
DO $$ BEGIN
 PERFORM test_support.assert('admin function is still a hardened definer owned by postgres',
  (SELECT prosecdef AND proconfig=ARRAY['search_path=""'] AND pg_get_userbyid(proowner)='postgres' FROM pg_proc
   WHERE oid='public.admin_set_decision_phrase_block(text,boolean,text,text)'::regprocedure));
 PERFORM test_support.assert('aggregation is still private, invoker, hardened',
  (SELECT NOT prosecdef AND proconfig=ARRAY['search_path=""'] AND pg_get_userbyid(proowner)='postgres' FROM pg_proc
   WHERE oid='private_decision_engine.aggregate_scope(jsonb,text)'::regprocedure));
 PERFORM test_support.assert('execution rights unchanged',
  has_function_privilege('anon','public.get_entity_decision_signals(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND NOT has_function_privilege('service_role','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','private_decision_engine.aggregate_scope(jsonb,text)','EXECUTE')
  AND NOT has_function_privilege('anon','private_decision_engine.aggregate_scope(jsonb,text)','EXECUTE')
  AND NOT has_table_privilege('authenticated','private_decision_engine.blocked_phrases','SELECT'));
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
