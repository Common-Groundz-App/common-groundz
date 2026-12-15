-- Run before and after the draft: what happens to reviews that TYPED one of the four labels.
-- 5 reviewers of one place; typed phrases in all three fields plus unrelated selections.
-- :block is 'none', or a blocked_phrases field ('*', 'could_be_better', 'best_for') for "too crowded".
BEGIN;
INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason)
SELECT :'block','too crowded','probe' WHERE :'block' <> 'none';
WITH r(n, answers) AS (VALUES
 (1,'{"liked":{"selected":["very_clean"],"custom":["Peaceful atmosphere","Lovely lake"]},"could_be_better":{"selected":["poor_upkeep"],"custom":["Too crowded"]},"best_for":{"selected":["family"],"custom":["Too crowded"]}}'::jsonb),
 (2,'{"liked":{"selected":["very_clean"],"custom":["peaceful  ATMOSPHERE","lovely lake"]},"could_be_better":{"custom":["too crowded","Poor facilities"]},"best_for":{"selected":["family"],"custom":["too crowded"]}}'),
 (3,'{"liked":{"custom":["Pleasant greenery"]},"could_be_better":{"selected":["poor_upkeep"],"custom":["TOO CROWDED","poor facilities"]},"best_for":{"selected":["kids"]}}'),
 (4,'{"liked":{"selected":["good_value"],"custom":["pleasant greenery"]},"could_be_better":{"custom":["Crowded"]}}'),
 (5,'{"liked":{"selected":["good_value"]},"could_be_better":{"selected":["overpriced"],"custom":["crowded"]}}'))
SELECT private_decision_engine.aggregate_scope(jsonb_agg(jsonb_build_object(
  'reviewer',('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'rating',4,'intent','yes','source','review_explicit',
  'answers',answers,'food_tags',NULL,'update_count',0,'review_id',('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,
  'created_at','2026-01-01'::timestamptz + n*interval '1 day') ORDER BY n),'place') FROM r;
ROLLBACK;
