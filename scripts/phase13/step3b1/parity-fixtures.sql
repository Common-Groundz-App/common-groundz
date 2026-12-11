-- Read-only: one JSON object of aggregate_scope outputs, run before and after
-- Step 3B.1. Keys starting with "same:" must be byte-identical; "food:" may change.
WITH rows AS (SELECT jsonb_agg(jsonb_build_object('reviewer',('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'rating',1+i%5,
   'intent',(ARRAY['yes','maybe','no'])[1+i%3],'source',(ARRAY['review_explicit','timeline_explicit','rating_inferred'])[1+i%3],
   'answers',jsonb_build_object('repeat_intent',(ARRAY['yes','maybe','no'])[1+i%3],
     'liked',jsonb_build_object('custom',jsonb_build_array('Garlicky','Typed '||(i%2))),
     'could_be_better',jsonb_build_object('custom',jsonb_build_array('pricey')),
     'best_for',jsonb_build_object('custom',jsonb_build_array('Spicy'))),
   'food_tags',CASE WHEN canon THEN jsonb_build_array('Spicy','sweet',' Rich ',5,(ARRAY['Tangy','Creamy'])[1+i%2])
                    ELSE jsonb_build_array('Spicy','Garlicky','garlicky','Smoky '||(i%2)) END,
   'update_count',i%2,'review_id',('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'created_at','2026-01-01'::timestamptz+i*interval '1 day')) AS r, canon
  FROM generate_series(1,5) i, (VALUES (true),(false)) c(canon) GROUP BY canon)
SELECT jsonb_object_agg(k, v) FROM (
 SELECT 'same:'||t.entity_type||':typed-food-data' AS k, private_decision_engine.aggregate_scope(rows.r, t.entity_type) AS v
  FROM (SELECT DISTINCT entity_type FROM private_decision_engine.canonical_definitions WHERE entity_type<>'food'
        UNION SELECT unnest(ARRAY['others','no_such_type'])) t, rows WHERE NOT rows.canon
 UNION ALL SELECT 'same:food:predefined-only', private_decision_engine.aggregate_scope(rows.r,'food') FROM rows WHERE rows.canon
 UNION ALL SELECT 'food:typed', private_decision_engine.aggregate_scope(rows.r,'food') FROM rows WHERE NOT rows.canon) x;
