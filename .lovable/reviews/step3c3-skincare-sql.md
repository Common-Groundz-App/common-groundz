# Skincare tags — database change for approval

Nothing has been applied. This is the exact text that would run, unchanged.

## What a skincare review would offer

- **Highlights:** Works as described, Gentle on skin, Good texture
- **Watch-outs:** Noticed breakouts, Feels greasy, Feels drying, Experienced irritation, Poor packaging
- **Best For:** unchanged (general product list)

## The four reused tags, checked in both places

Each one was compared between the app's tag list and the live database. They match exactly.

| Section | Tag | Position | Icon |
|---|---|---|---|
| Highlights | Works as described | 3rd | ✅ |
| Highlights | Good texture | 8th | 🧴 |
| Watch-outs | Feels drying | 5th | 🌵 |
| Watch-outs | Poor packaging | 8th | 📦 |

## What the change adds

Four tags on the product list, after the existing ones, so no existing tag moves:

| Section | Tag | Position |
|---|---|---|
| Highlights | 🌿 Gentle on skin | 9th |
| Watch-outs | 💥 Noticed breakouts | 9th |
| Watch-outs | 🛢️ Feels greasy | 10th |
| Watch-outs | ⚡ Experienced irritation | 11th |

Two icons repeat ones already used elsewhere on the product list: 🌿 is also on "Gentle on scalp" (haircare)
and 💥 is also on "Stopped working" (general). Neither pair is ever offered side by side, so I kept the icons
as proposed. Say if you want either changed before this is applied; afterwards it needs a second change.

## Similar existing tags I checked

- "Gentle on scalp" (haircare Highlight) — a different body area, kept separate; not offered for skincare.
- "Sensitive & gentle" (Best For) — describes who it suits, not what the reviewer noticed. Unchanged.
- "Causes buildup" (haircare Watch-out) — about hair residue; "Feels greasy" is about skin feel. Kept separate.
- "Too oily" exists only for food.
- "Caused irritation" was never registered. If someone types it, it stays their own phrase.

## It stops and changes nothing if

- the Skincare category is missing, renamed or no longer a product category;
- any of the four reused tags is missing or has changed;
- any of the four new ids already exists with a different label, section, sentiment, icon or position;
- another product tag already has the same label or the same position;
- one of the four labels is on the moderation blocklist.

## Which products get these suggestions

Only products in the Skincare category. Haircare keeps its own list. Beauty & Personal Care, Personal Hygiene,
Uncategorized and products with no category keep the general list. Today that is four products: minimalist
sunscreen, COSRX Oil-Free Ultra-Moisturizing Lotion, Madagascar Centella Poremizing Deep Cleansing Foam and
La Roche-Posay Anthelios UVMune sunscreen. None has a review yet.

## Tested in a throwaway copy (live database untouched)

- 19 deliberate conflicts each stopped the change with nothing written.
- Applied: exactly 4 rows added, 0 changed or removed, all 12 summary functions identical.
- All 49 real public entity summaries byte-identical before and after.
- Earlier checks still pass (79 / 91 / 47 / Haircare 15 / Lodging 18), plus 20 new ones for these tags.
- App list and database list match: 350 definitions.
- Running it twice changes nothing. Undo refused while a review used a tag, then restored the exact starting state.

## The change

```sql
-- Phase 13 Step 3C.3 (Checkpoint 1) — four skincare tags in the product vocabulary.
-- DRAFT: not applied. Additive data only: no function, table, grant or policy changes.
-- Fails as a whole (nothing inserted) when the Skincare category is not the expected
-- one, when a reused product tag is missing or has changed, when an existing definition
-- conflicts with a new tag, or when an active phrase block covers a new label;
-- identical existing rows are accepted.
DO $step3c3_skincare$
DECLARE
  v_wanted CONSTANT jsonb := '[
    {"entity_type":"product","field":"liked","id":"gentle_on_skin","kind":"tag","label":"Gentle on skin","sentiment":"positive","emoji":"🌿","ordinal":8},
    {"entity_type":"product","field":"could_be_better","id":"noticed_breakouts","kind":"tag","label":"Noticed breakouts","sentiment":"negative","emoji":"💥","ordinal":8},
    {"entity_type":"product","field":"could_be_better","id":"feels_greasy","kind":"tag","label":"Feels greasy","sentiment":"negative","emoji":"🛢️","ordinal":9},
    {"entity_type":"product","field":"could_be_better","id":"experienced_irritation","kind":"tag","label":"Experienced irritation","sentiment":"negative","emoji":"⚡","ordinal":10}
  ]';
  v_problem text;
  v_present integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE private_decision_engine.blocked_phrases IN SHARE MODE;

  -- The app offers these tags only for this category id; it must still be Skincare for products.
  IF NOT EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id = '14ea47ee-08f9-4025-ae04-837d4420f46a'::uuid
      AND c.slug = 'skincare' AND c.entity_type::text = 'product'
  ) THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: category 14ea47ee-08f9-4025-ae04-837d4420f46a is not the product Skincare category' USING ERRCODE = '23503';
  END IF;

  -- The four existing product tags that skincare reuses must still mean what the app expects.
  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s', r.field, r.id), '; ' ORDER BY r.field, r.id)
    INTO v_problem
  FROM (VALUES
    ('liked','works_as_described','Works as described','positive',2),
    ('liked','good_texture','Good texture','positive',7),
    ('could_be_better','feels_drying','Feels drying','negative',4),
    ('could_be_better','poor_packaging','Poor packaging','negative',7)
  ) AS r(field, id, label, sentiment, ordinal)
  WHERE NOT EXISTS (
    SELECT 1 FROM private_decision_engine.canonical_definitions d
    WHERE (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.ordinal)
        = ('product', r.field, r.id, 'tag', r.label, r.sentiment, r.ordinal));
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: a reused product tag is missing or has changed: %', v_problem USING ERRCODE = '23503';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s/%s/%s (%s)', d.field, d.id, d.label, c.why), '; ' ORDER BY d.field, d.id, c.why)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  JOIN private_decision_engine.canonical_definitions d ON d.entity_type = w.entity_type
  CROSS JOIN LATERAL (VALUES
    (d.field = w.field AND d.id = w.id
       AND (d.kind, d.label, d.sentiment, d.emoji, d.ordinal) IS DISTINCT FROM (w.kind, w.label, w.sentiment, w.emoji, w.ordinal),
     'same id, different definition'),
    (d.id = w.id AND d.field <> w.field, 'same id under another field'),
    (d.id <> w.id AND d.kind = 'tag' AND d.field IN ('liked','could_be_better','best_for')
       AND private_decision_engine.phrase_key(d.label) = private_decision_engine.phrase_key(w.label),
     'same label as ' || w.id),
    (d.field = w.field AND d.id <> w.id AND d.kind = 'tag' AND d.ordinal = w.ordinal, 'same position as ' || w.id)
  ) AS c(hit, why)
  WHERE c.hit;
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: conflicting product definitions: %', v_problem USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.string_agg(pg_catalog.format('%s:%s', b.field, b.normalized_phrase), '; ' ORDER BY b.field, b.normalized_phrase)
    INTO v_problem
  FROM pg_catalog.jsonb_to_recordset(v_wanted) AS w(field text, label text)
  JOIN private_decision_engine.blocked_phrases b
    ON b.field IN ('*', w.field) AND b.normalized_phrase = private_decision_engine.phrase_key(w.label);
  IF v_problem IS NOT NULL THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: a blocked phrase would become a predefined tag: %', v_problem USING ERRCODE = '23514';
  END IF;

  INSERT INTO private_decision_engine.canonical_definitions (entity_type, field, id, kind, label, sentiment, emoji, ordinal)
  SELECT w.entity_type, w.field, w.id, w.kind, w.label, w.sentiment, w.emoji, w.ordinal
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  ON CONFLICT (entity_type, field, id) DO NOTHING;

  SELECT pg_catalog.count(*) INTO v_present
  FROM pg_catalog.jsonb_to_recordset(v_wanted)
       AS w(entity_type text, field text, id text, kind text, label text, sentiment text, emoji text, ordinal integer)
  JOIN private_decision_engine.canonical_definitions d
    ON (d.entity_type, d.field, d.id, d.kind, d.label, d.sentiment, d.emoji, d.ordinal)
     = (w.entity_type, w.field, w.id, w.kind, w.label, w.sentiment, w.emoji, w.ordinal);
  IF v_present <> 4 THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare stopped: expected 4 registered tags, found %', v_present;
  END IF;
END
$step3c3_skincare$;
```

## The undo

```sql
-- Phase 13 Step 3C.3 (Checkpoint 1) — targeted rollback. NOT applied.
-- Removes only the four skincare tag definitions, and only while they are exactly
-- as registered. Reviews, categories and every other definition (including the four
-- reused product tags) are never modified.
-- Refuses when any product review already stores one of the ids, because removing
-- the definition would silently drop those selections from the public summaries:
-- switch the skincare suggestions off in the app first and decide separately what
-- to do with those reviews.
DO $step3c3_skincare_rollback$
DECLARE
  v_ids CONSTANT text[] := ARRAY['gentle_on_skin','noticed_breakouts','feels_greasy','experienced_irritation'];
  v_used integer;
  v_deleted integer;
BEGIN
  LOCK TABLE private_decision_engine.canonical_definitions IN SHARE ROW EXCLUSIVE MODE;

  SELECT pg_catalog.count(*) INTO v_used
  FROM public.reviews r
  JOIN public.entities e ON e.id = r.entity_id AND e.type = 'product'
  WHERE pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers}') = 'object'
    AND ( (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,liked,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,liked,selected}' ?| v_ids)
       OR (pg_catalog.jsonb_typeof(r.metadata #> '{questionnaire,answers,could_be_better,selected}') = 'array'
           AND r.metadata #> '{questionnaire,answers,could_be_better,selected}' ?| v_ids) );
  IF v_used > 0 THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare rollback refused: % review(s) store these tags; nothing was changed', v_used USING ERRCODE = '55000';
  END IF;

  DELETE FROM private_decision_engine.canonical_definitions d
  WHERE d.entity_type = 'product' AND d.kind = 'tag'
    AND (d.field, d.id, d.label, d.sentiment, d.ordinal) IN (
      ('liked','gentle_on_skin','Gentle on skin','positive',8),
      ('could_be_better','noticed_breakouts','Noticed breakouts','negative',8),
      ('could_be_better','feels_greasy','Feels greasy','negative',9),
      ('could_be_better','experienced_irritation','Experienced irritation','negative',10));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted NOT IN (0, 4) THEN
    RAISE EXCEPTION 'Step 3C.3 Skincare rollback stopped: % of 4 definitions matched; nothing was changed', v_deleted;
  END IF;
  RAISE NOTICE 'Step 3C.3 Skincare rollback removed % definitions', v_deleted;
END
$step3c3_skincare_rollback$;
```
