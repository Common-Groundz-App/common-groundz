-- Step 3B isolated verification; fixtures and assertions roll back.
BEGIN;
CREATE SCHEMA test_support;
CREATE TABLE test_support.results (name text PRIMARY KEY);
CREATE FUNCTION test_support.assert(p_name text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_name; END IF;
 INSERT INTO test_support.results VALUES(p_name);
 RAISE NOTICE 'PASS: %',p_name;
END $$;
-- SQLSTATE raised by a statement, or NULL when it succeeds.
CREATE FUNCTION test_support.state(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p_sql; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION test_support.uid(n int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION test_support.rid(n int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
-- One eligible root row as get_entity_decision_signals passes it to aggregate_scope.
CREATE FUNCTION test_support.r(n int, answers jsonb, created timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
 SELECT jsonb_build_object('reviewer',test_support.uid(n),'rating',4,'intent','yes','source','review_explicit','answers',answers,
  'food_tags',NULL,'update_count',0,'review_id',test_support.rid(n),'created_at',coalesce(created,'2026-01-01'::timestamptz + n*interval '1 day')) $$;
CREATE FUNCTION test_support.tag(scope jsonb, field text, label text) RETURNS jsonb LANGUAGE sql AS $$
 SELECT t FROM jsonb_array_elements(scope#>ARRAY['curated',field,'tags']) t WHERE t->>'label'=label $$;
GRANT USAGE ON SCHEMA test_support TO anon,authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_support TO anon,authenticated;
GRANT SELECT,INSERT ON test_support.results TO anon,authenticated;

-- A. Normalization, grouping key, structural validity, identifiers -----------------
DO $$ DECLARE x text; BEGIN
 PERFORM test_support.assert('whitespace: tabs, newlines, NBSP, ideographic and thin spaces collapse and trim',
  private_decision_engine.normalize_phrase(E'\t Quite \n\r' || U&'\00A0\2009' || ' place ' || U&'\3000') = 'Quite place');
 PERFORM test_support.assert('zero-width characters are removed', private_decision_engine.normalize_phrase(U&'Qui\200Bte\FEFF place') = 'Quite place');
 PERFORM test_support.assert('NFC: decomposed and composed forms become one', private_decision_engine.normalize_phrase(U&'Cafe\0301') = U&'Caf\00E9');
 PERFORM test_support.assert('casing and punctuation are preserved in the label', private_decision_engine.normalize_phrase('  Don''t   GO!  ') = 'Don''t GO!');
 PERFORM test_support.assert('case folding covers non-ASCII', private_decision_engine.phrase_key(U&'CAF\00C9  Vibes') = U&'caf\00E9 vibes');
 PERFORM test_support.assert('negation is never merged', private_decision_engine.phrase_key('not clean') <> private_decision_engine.phrase_key('clean'));
 PERFORM test_support.assert('spelling is never corrected', private_decision_engine.phrase_key('quite place') <> private_decision_engine.phrase_key('quiet place'));
 PERFORM test_support.assert('punctuation is never stripped', private_decision_engine.phrase_key('pricey!') <> private_decision_engine.phrase_key('pricey'));
 PERFORM test_support.assert('NULL stays NULL', private_decision_engine.normalize_phrase(NULL) IS NULL AND private_decision_engine.valid_custom_phrase(NULL) = false);
 FOREACH x IN ARRAY ARRAY['dine-in','check-in','co-working','cozy','24/7','<3','value > price','a','🔥','open 2020-2021','ಚೆನ್ನಾಗಿದೆ','@home','No. 1 chai',repeat('x',40)] LOOP
  PERFORM test_support.assert('structurally valid: '||x, private_decision_engine.valid_custom_phrase(private_decision_engine.normalize_phrase(x)));
 END LOOP;
 FOREACH x IN ARRAY ARRAY['','   ',repeat('x',41),'https://spam.com','HTTP://x.y','www.spam.io','visit spam.com now','deals.xyz/a','me@mail.co','call 98765 43210','+91-9876543210','(080) 4123-4567 9','<b>bold</b>','<script>x','a'||chr(7)||'b'] LOOP
  PERFORM test_support.assert('structurally invalid: '||replace(x,chr(7),'^G'), NOT private_decision_engine.valid_custom_phrase(private_decision_engine.normalize_phrase(x)));
 END LOOP;
END $$;

-- B. Kapoor-like place: curated + custom, collisions, per-reviewer dedupe ------------
DO $$ DECLARE c jsonb; rev jsonb; t jsonb; rows jsonb; BEGIN
 rows := jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["great_ambience"],"custom":["Quite place"]},"could_be_better":{"selected":["hard_to_find"],"custom":["pricey"]},"best_for":{"custom":["party"]}}'),
  test_support.r(2,'{"liked":{"custom":["quite  place","roomy","QUITE PLACE"]},"could_be_better":{"custom":["Pricey"]},"best_for":{"custom":["party","charging"]}}'),
  test_support.r(3,'{"liked":{"selected":["great_ambience","great_ambience"],"custom":[" Quite place ","GREAT   Ambience","great_ambience"]}}'));
 c := private_decision_engine.aggregate_scope(rows,'place');
 t := test_support.tag(c,'liked','Quite place');
 PERFORM test_support.assert('recurring custom phrase counted once per reviewer', t->>'reviewers'='3' AND t->>'display_eligible'='true');
 PERFORM test_support.assert('custom tag carries source, field sentiment and no emoji', t->>'source'='custom' AND t->>'sentiment'='positive' AND t->'emoji'='null'::jsonb);
 PERFORM test_support.assert('custom id is the field-scoped full SHA-256 of UTF-8 text',
  t->>'id'='custom:liked:144976b470facf01b297efe24d80583fb689366dce249c34ad938191bce8dd31');
 PERFORM test_support.assert('label is the spelling most reviewers used', test_support.tag(c,'liked','quite place') IS NULL AND test_support.tag(c,'liked','QUITE PLACE') IS NULL);
 t := test_support.tag(c,'liked','Great ambience');
 PERFORM test_support.assert('typed curated label/code merges into the curated tag without double counting',
  t->>'reviewers'='2' AND t->>'id'='great_ambience' AND t->>'source'='canonical' AND t->>'emoji' IS NOT NULL
  AND test_support.tag(c,'liked','GREAT Ambience') IS NULL AND test_support.tag(c,'liked','great_ambience') IS NULL);
 PERFORM test_support.assert('single mention is returned but not display eligible', test_support.tag(c,'liked','roomy')->>'reviewers'='1' AND test_support.tag(c,'liked','roomy')->>'display_eligible'='false');
 PERFORM test_support.assert('liked field: 3 respondents, 3 tags, ordered by reviewers',
  c#>>'{curated,liked,respondents}'='3' AND jsonb_array_length(c#>'{curated,liked,tags}')=3 AND c#>>'{curated,liked,tags,0,label}'='Quite place' AND c#>>'{curated,liked,tags,2,label}'='roomy');
 t := test_support.tag(c,'could_be_better','pricey');
 PERFORM test_support.assert('casing tie goes to the earliest review', t->>'reviewers'='2' AND test_support.tag(c,'could_be_better','Pricey') IS NULL);
 PERFORM test_support.assert('field gate still needs 3 respondents', c#>>'{curated,could_be_better,respondents}'='2' AND c#>>'{curated,could_be_better,display_eligible}'='false' AND t->>'display_eligible'='false');
 PERFORM test_support.assert('custom watch-out is negative, custom best-for is neutral', t->>'sentiment'='negative' AND test_support.tag(c,'best_for','party')->>'sentiment'='neutral');
 PERFORM test_support.assert('custom-only reviewers are field respondents', c#>>'{curated,best_for,respondents}'='2' AND test_support.tag(c,'best_for','party')->>'reviewers'='2');
 PERFORM test_support.assert('custom ids are field scoped', test_support.tag(c,'could_be_better','pricey')->>'id' LIKE 'custom:could_be_better:%' AND length(test_support.tag(c,'could_be_better','pricey')->>'id')=length('custom:could_be_better:')+64);
 -- Repeated run and reversed input order give byte-identical output.
 SELECT jsonb_agg(e ORDER BY o DESC) INTO rev FROM jsonb_array_elements(rows) WITH ORDINALITY x(e,o);
 PERFORM test_support.assert('deterministic across runs and input order', c = private_decision_engine.aggregate_scope(rows,'place') AND c = private_decision_engine.aggregate_scope(rev,'place'));
 PERFORM test_support.assert('no reviewer, review id or timestamp leaves the function', c::text !~ '(30000000-|20000000-|2026-01-0)' AND c::text !~ '"(reviewer|review_id|created_at)"');
END $$;

-- C. Field isolation, denominators, ordering, tie-breaks -----------------------------
DO $$ DECLARE c jsonb; BEGIN
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"custom":["Pricey"]},"could_be_better":{"custom":["Pricey"]}}'),
  test_support.r(2,'{"liked":{"custom":["Pricey"]}}'),
  test_support.r(3,'{"liked":{"custom":["other"]},"could_be_better":{"custom":["Pricey"]}}')),'place');
 PERFORM test_support.assert('same words under Highlights and Watch-outs never merge',
  test_support.tag(c,'liked','Pricey')->>'reviewers'='2' AND test_support.tag(c,'could_be_better','Pricey')->>'reviewers'='2'
  AND test_support.tag(c,'liked','Pricey')->>'id' <> test_support.tag(c,'could_be_better','Pricey')->>'id');
 PERFORM test_support.assert('three custom-only respondents make the field and a 2-reviewer phrase eligible',
  c#>>'{curated,liked,respondents}'='3' AND c#>>'{curated,liked,display_eligible}'='true' AND test_support.tag(c,'liked','Pricey')->>'display_eligible'='true' AND test_support.tag(c,'liked','other')->>'display_eligible'='false');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"custom":["ok"]}}'), test_support.r(2,'{"liked":{"custom":["ok"]}}'),
  test_support.r(3,'{"liked":{"custom":["https://spam.com","call 98765 43210","<b>x</b>",5,null,{"a":1},"   "]}}'),
  test_support.r(4,'{"liked":{"custom":"not-an-array"}}'), test_support.r(5,'{"liked":"bad"}')),'place');
 PERFORM test_support.assert('invalid, malformed and blank entries are neither shown nor counted as participation',
  c#>>'{curated,liked,respondents}'='2' AND jsonb_array_length(c#>'{curated,liked,tags}')=1 AND c#>>'{curated,liked,display_eligible}'='false');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["very_clean"],"custom":["zeta","Alpha"]}}'),
  test_support.r(2,'{"liked":{"selected":["very_clean","good_service"],"custom":["alpha","zeta"]}}'),
  test_support.r(3,'{"liked":{"selected":["good_service"]}}')),'place');
 PERFORM test_support.assert('ties: curated by ordinal first, then custom by label',
  (SELECT array_agg(t->>'label' ORDER BY o) FROM jsonb_array_elements(c#>'{curated,liked,tags}') WITH ORDINALITY x(t,o)) = ARRAY['Good service','Very clean','Alpha','zeta']);
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(7,'{"liked":{"custom":["TIE"]}}','2026-02-02'), test_support.r(4,'{"liked":{"custom":["tie"]}}','2026-02-02'),
  test_support.r(9,'{"liked":{"custom":["Tie"]}}','2026-02-02')),'place');
 PERFORM test_support.assert('equal use and time: lowest review id decides the label', test_support.tag(c,'liked','tie')->>'reviewers'='3');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"custom":["LOUD","loud","Loud"]}}','2026-03-03'), test_support.r(2,'{"liked":{"custom":["loud"]}}','2026-03-01'),
  test_support.r(3,'{"liked":{"custom":["LOUD"]}}','2026-03-02')),'place');
 PERFORM test_support.assert('one reviewer typing several casings gets one vote (their first)', test_support.tag(c,'liked','LOUD')->>'reviewers'='3');
 c := private_decision_engine.aggregate_scope(jsonb_build_array(
  test_support.r(1,'{"liked":{"custom":["Family"]},"best_for":{"custom":["FAMILY","a quick stop"],"selected":["family"]}}'),
  test_support.r(2,'{"best_for":{"custom":["Quick_Stop"]}}')),'place');
 PERFORM test_support.assert('curated matching is per field', test_support.tag(c,'liked','Family')->>'source'='custom'
  AND test_support.tag(c,'best_for','Family')->>'reviewers'='1' AND test_support.tag(c,'best_for','A quick stop')->>'reviewers'='2' AND jsonb_array_length(c#>'{curated,best_for,tags}')=2);
 c := private_decision_engine.aggregate_scope('[{"reviewer":"30000000-0000-0000-0000-000000000001","source":"rating_inferred","answers":{"liked":{"custom":["Smoky"]}},"food_tags":["Spicy","spicy","Smoky","smoky",5],"update_count":0,"review_id":"20000000-0000-0000-0000-000000000001","created_at":"2026-01-01T00:00:00Z"}]','food');
 PERFORM test_support.assert('food descriptors stay curated-only in Step 3B', jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND c#>>'{curated,food_tags,tags,0,id}'='Spicy' AND c#>>'{curated,food_tags,tags,0,reviewers}'='1' AND c#>>'{curated,food_tags,respondents}'='1');
 c := private_decision_engine.aggregate_scope('[{"reviewer":"30000000-0000-0000-0000-000000000001","source":"rating_inferred","answers":{"liked":{"custom":["works"]}},"update_count":0}]','place');
 PERFORM test_support.assert('rows without review id or timestamp still aggregate', test_support.tag(c,'liked','works')->>'reviewers'='1');
END $$;

-- D. End to end through the public function: privacy, scopes, eligibility ----------
INSERT INTO public.entities(id,type,approval_status,is_deleted) VALUES
 ('10000000-0000-0000-0000-000000000011','place','approved',false),
 ('10000000-0000-0000-0000-000000000012','place','rejected',false),
 ('10000000-0000-0000-0000-000000000013','place','approved',true);
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility,created_at)
SELECT test_support.rid(100+i), test_support.uid(100+i), '10000000-0000-0000-0000-000000000011',
 CASE WHEN i=6 THEN 'food' ELSE 'place' END, 4,
 jsonb_build_object('questionnaire',jsonb_build_object('version',1,'type','place','answers',jsonb_build_object('would_recommend','yes',
  'liked',jsonb_build_object('custom',jsonb_build_array(CASE WHEN i<=3 THEN 'Calm corner' ELSE 'SECRET-'||i END))))),
 CASE WHEN i=5 THEN 'draft' ELSE 'published' END,
 (CASE WHEN i=4 THEN 'private' ELSE 'public' END)::public.recommendation_visibility, '2026-04-01'::timestamptz + i*interval '1 hour'
FROM generate_series(1,6) i;
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility)
SELECT test_support.rid(200+i+10*k::int), test_support.uid(200+i), e, 'place', 4,
 '{"questionnaire":{"version":1,"type":"place","answers":{"would_recommend":"yes","liked":{"custom":["Hidden"]}}}}', 'published','public'
FROM generate_series(1,3) i, unnest(ARRAY['10000000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000013']::uuid[]) WITH ORDINALITY x(e,k);
INSERT INTO public.follows VALUES (test_support.uid(900), test_support.uid(101)), (test_support.uid(900), test_support.uid(102)), (test_support.uid(900), test_support.uid(104));
DO $$ DECLARE v jsonb; BEGIN
 SET LOCAL ROLE anon;
 v := public.get_entity_decision_signals('10000000-0000-0000-0000-000000000011');
 PERFORM test_support.assert('guest: public published custom phrase appears, Circle is null',
  test_support.tag(v->'community','liked','Calm corner')->>'reviewers'='3' AND v->'circle'='null'::jsonb AND v#>>'{community,curated,liked,respondents}'='3');
 PERFORM test_support.assert('private, unpublished and wrong-category reviews never contribute', v::text !~ 'SECRET' AND v#>>'{community,total_reviews}'='4');
 PERFORM test_support.assert('public payload exposes no reviewer, review id or timestamp', v::text !~ '(30000000-|20000000-|2026-04-01)' AND v::text !~ '"(reviewer|review_id|created_at)"');
 PERFORM test_support.assert('rejected and deleted entities return nothing', (public.get_entity_decision_signals('10000000-0000-0000-0000-000000000012'))::text !~ 'Hidden'
  AND (public.get_entity_decision_signals('10000000-0000-0000-0000-000000000013'))::text !~ 'Hidden'
  AND public.get_entity_decision_signals('10000000-0000-0000-0000-000000000012')->>'entity_eligible'='false');
 RESET ROLE; SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(900)::text, true);
 v := public.get_entity_decision_signals('10000000-0000-0000-0000-000000000011');
 PERFORM test_support.assert('Circle: only followed public reviewers, private follow excluded',
  test_support.tag(v->'circle','liked','Calm corner')->>'reviewers'='2' AND v#>>'{circle,total_reviews}'='2' AND v#>>'{circle,curated,liked,display_eligible}'='false'
  AND v::text !~ 'SECRET' AND test_support.tag(v->'community','liked','Calm corner')->>'reviewers'='3');
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
END $$;

-- E. Blocklist: authorization, suppression without denominator change, history -----
INSERT INTO public.user_roles VALUES (test_support.uid(1),'admin'), (test_support.uid(2),'moderator');
DO $$ DECLARE c jsonb; b jsonb; l jsonb; rows jsonb; BEGIN
 rows := jsonb_build_array(
  test_support.r(1,'{"liked":{"selected":["very_clean"],"custom":["Quite place"]},"could_be_better":{"custom":["Quite place"]}}'),
  test_support.r(2,'{"liked":{"selected":["very_clean"],"custom":["quite place"]},"could_be_better":{"custom":["Quite place"]}}'),
  test_support.r(3,'{"liked":{"custom":["Quite place"]}}'));
 b := private_decision_engine.aggregate_scope(rows,'place');
 SET LOCAL ROLE anon;
 PERFORM test_support.assert('guest cannot manage blocks', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true)$q$)='42501'
  AND test_support.state($q$SELECT public.admin_list_decision_phrase_blocks()$q$)='42501');
 RESET ROLE; SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM test_support.assert('signed-in role without an identity is refused', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true)$q$)='42501');
 PERFORM set_config('request.jwt.claim.sub', test_support.uid(3)::text, true);
 PERFORM test_support.assert('ordinary user is refused', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true)$q$)='42501'
  AND test_support.state($q$SELECT public.admin_list_decision_phrase_blocks()$q$)='42501');
 PERFORM set_config('request.jwt.claim.sub', test_support.uid(2)::text, true);
 PERFORM test_support.assert('moderator is refused', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true)$q$)='42501');
 PERFORM test_support.assert('clients cannot touch the tables or private helpers',
  test_support.state('SELECT 1 FROM private_decision_engine.blocked_phrases')='42501'
  AND test_support.state($q$INSERT INTO private_decision_engine.blocked_phrases(normalized_phrase) VALUES ('x')$q$)='42501'
  AND test_support.state($q$SELECT private_decision_engine.normalize_phrase('x')$q$)='42501');
 PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('admin: invalid field, action or phrase rejected',
  test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true,'food_tags')$q$)='22023'
  AND test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',NULL)$q$)='22023'
  AND test_support.state($q$SELECT public.admin_set_decision_phrase_block('   ',true)$q$)='22023'
  AND test_support.state($q$SELECT public.admin_set_decision_phrase_block(NULL,true)$q$)='22023');
 PERFORM test_support.assert('admin blocks with the shared normalization', public.admin_set_decision_phrase_block(E'  QUITE \t' || U&'\00A0' || 'Place ', true, 'liked', 'test takedown') = true);
 PERFORM test_support.assert('blocking twice changes nothing', public.admin_set_decision_phrase_block('quite place', true, 'liked') = false);
 RESET ROLE;
 c := private_decision_engine.aggregate_scope(rows,'place');
 PERFORM test_support.assert('blocked phrase disappears from that field on the next read', test_support.tag(c,'liked','Quite place') IS NULL AND c::text !~* 'custom:liked');
 PERFORM test_support.assert('blocking never changes respondents or other tags',
  c#>'{curated,liked,respondents}' = b#>'{curated,liked,respondents}' AND c#>>'{curated,liked,respondents}'='3'
  AND test_support.tag(c,'liked','Very clean') = test_support.tag(b,'liked','Very clean') AND test_support.tag(c,'liked','Very clean')->>'display_eligible'='true');
 PERFORM test_support.assert('field-scoped block leaves the other field alone', test_support.tag(c,'could_be_better','Quite place') = test_support.tag(b,'could_be_better','Quite place'));
 PERFORM test_support.assert('everything outside curated is untouched by a block', (c - 'curated') = (b - 'curated'));
 SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('all-fields block', public.admin_set_decision_phrase_block('Quite place', true) = true);
 PERFORM test_support.assert('blocking a curated label is accepted', public.admin_set_decision_phrase_block('Very Clean', true, 'liked') = true);
 RESET ROLE;
 c := private_decision_engine.aggregate_scope(rows,'place');
 PERFORM test_support.assert('all-fields block hides the phrase everywhere', c::text !~* 'quite place' AND c#>>'{curated,could_be_better,respondents}'='2');
 PERFORM test_support.assert('blocks never suppress curated tags', test_support.tag(c,'liked','Very clean') = test_support.tag(b,'liked','Very clean'));
 SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('unblock returns true once', public.admin_set_decision_phrase_block(' quite PLACE', false, 'liked') = true
  AND public.admin_set_decision_phrase_block('quite place', false, 'liked') = false AND public.admin_set_decision_phrase_block('quite place', false) = true
  AND public.admin_set_decision_phrase_block('very clean', false, 'liked') = true);
 l := public.admin_list_decision_phrase_blocks();
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM test_support.assert('unblocked phrase returns unchanged', private_decision_engine.aggregate_scope(rows,'place') = b);
 PERFORM test_support.assert('history keeps every block and unblock with the admin',
  jsonb_array_length(l->'blocked')=0 AND jsonb_array_length(l->'history')=6
  AND (SELECT array_agg(h->>'action' ORDER BY (h->>'id')::int) FROM jsonb_array_elements(l->'history') h) = ARRAY['block','block','block','unblock','unblock','unblock']
  AND (SELECT bool_and(h->>'actor'=test_support.uid(1)::text) FROM jsonb_array_elements(l->'history') h)
  AND l->'history'->5->>'reason'='test takedown' AND l->'history'->5->>'normalized_phrase'='quite place');
 PERFORM test_support.assert('history cannot be edited, deleted or truncated',
  test_support.state('UPDATE private_decision_engine.blocked_phrase_audit SET reason=''x''')='0A000'
  AND test_support.state('DELETE FROM private_decision_engine.blocked_phrase_audit')='0A000'
  AND test_support.state('TRUNCATE private_decision_engine.blocked_phrase_audit')='0A000');
 INSERT INTO private_decision_engine.blocked_phrases(field, normalized_phrase, reason) VALUES ('best_for','direct entry','owner path');
 PERFORM test_support.assert('owner-side entries are recorded too and cannot be edited in place',
  (SELECT count(*) FROM private_decision_engine.blocked_phrase_audit WHERE normalized_phrase='direct entry' AND action='block' AND actor IS NULL)=1
  AND test_support.state('UPDATE private_decision_engine.blocked_phrases SET reason=''y''')='0A000');
 PERFORM test_support.assert('stored blocks must be normalized and scoped',
  test_support.state($q$INSERT INTO private_decision_engine.blocked_phrases(normalized_phrase) VALUES ('Not  Normal')$q$)='23514'
  AND test_support.state($q$INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase) VALUES ('food_tags','x')$q$)='23514');
 -- A role check that returns NULL must refuse, not allow.
 CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS 'SELECT NULL::boolean';
 SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claim.sub', test_support.uid(1)::text, true);
 PERFORM test_support.assert('NULL role check fails closed', test_support.state($q$SELECT public.admin_set_decision_phrase_block('x',true)$q$)='42501'
  AND test_support.state($q$SELECT public.admin_list_decision_phrase_blocks()$q$)='42501');
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
END $$;

-- F. Hardening and grants ------------------------------------------------------------
DO $$ BEGIN
 PERFORM test_support.assert('admin functions and public reader are hardened definers',
  (SELECT bool_and(prosecdef AND proconfig=ARRAY['search_path=""'] AND pg_get_userbyid(proowner)='postgres') FROM pg_proc
   WHERE oid IN ('public.admin_set_decision_phrase_block(text,boolean,text,text)'::regprocedure,'public.admin_list_decision_phrase_blocks()'::regprocedure,'public.get_entity_decision_signals(uuid)'::regprocedure)));
 PERFORM test_support.assert('execution rights: reader for everyone, admin for signed-in only, helpers for nobody',
  has_function_privilege('anon','public.get_entity_decision_signals(uuid)','EXECUTE') AND has_function_privilege('authenticated','public.get_entity_decision_signals(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND NOT has_function_privilege('service_role','public.admin_set_decision_phrase_block(text,boolean,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','private_decision_engine.aggregate_scope(jsonb,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','private_decision_engine.valid_custom_phrase(text)','EXECUTE')
  AND NOT has_table_privilege('authenticated','private_decision_engine.blocked_phrases','SELECT')
  AND NOT has_table_privilege('service_role','private_decision_engine.blocked_phrase_audit','SELECT'));
END $$;
SELECT count(*) AS pass,0 AS fail FROM test_support.results;
ROLLBACK;
