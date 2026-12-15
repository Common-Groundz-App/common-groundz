#!/usr/bin/env bash
set -euo pipefail
# Isolated verification of the Step 3C.3 Checkpoint 1 draft (four skincare tags) and its rollback.
# Throwaway PostgreSQL under /tmp; never writes to the shared database.
# Optional real public data first: mkdir -p /tmp/step3b && python3 scripts/phase13/step3b/live-parity.py fetch
DIR=/tmp/step3c3s-pg; PORT=55437; OUT=/tmp/step3c3s; LIVE=/tmp/step3b; S=scripts/phase13/step3c3-skincare; mkdir -p "$OUT"
MIG=docs/phase13/step3c3-skincare-migration.sql; RB=docs/phase13/step3c3-skincare-rollback.sql
PGBIN=$(dirname "$(readlink -f "$(command -v initdb)")"); export PATH="$PGBIN:$PATH"
if ! [ -S "$DIR/socket/.s.PGSQL.$PORT" ]; then
  rm -rf "$DIR"; mkdir -p "$DIR/socket"; chown -R nobody "$DIR"
  setpriv --reuid=nobody --clear-groups initdb -D "$DIR/data" -E UTF8 --locale=en_US.utf8 -U nobody >/dev/null
  setpriv --reuid=nobody --clear-groups pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR/socket -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
fi
PSQL=(psql -X -q -h "$DIR/socket" -p "$PORT" -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS step3c3s_local' -c 'CREATE DATABASE step3c3s_local'
DB=("${PSQL[@]}" -d step3c3s_local)
q() { "${DB[@]}" -Atc "$1"; }
fns() { q "SELECT p.oid::regprocedure || ' ' || md5(p.prosrc) || ' ' || p.prosecdef || ' ' || coalesce(p.proconfig::text,'') || ' ' || coalesce(p.proacl::text,'') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private_decision_engine' OR p.proname IN ('get_entity_decision_signals','admin_set_decision_phrase_block','admin_list_decision_phrase_blocks','resolve_review_recommendation') ORDER BY 1"; }
defs() { q "SELECT entity_type||'|'||field||'|'||id||'|'||kind||'|'||label||'|'||coalesce(sentiment,'')||'|'||coalesce(emoji,'')||'|'||ordinal FROM private_decision_engine.canonical_definitions ORDER BY 1"; }
run() { "${DB[@]}" -f "$1" 2>&1 | rg -v 'NOTICE' | tail -3 | tr -s ' \n' ' '; echo; }
suites() { echo -n "  Phase 12B: "; run "$OUT/12b.sql"; echo -n "  Step 3B: "; run "$OUT/3b.sql"; echo -n "  Step 3B.1: "; run scripts/phase13/step3b1/assertions.sql; }
suiteprev() { echo -n "  Step 3C.2 Haircare: "; run "$OUT/haircare.sql"; echo -n "  Step 3C.2 Lodging: "; run scripts/phase13/step3c2-lodging/assertions.sql; }
signals() { q "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > "$1"; }
fails() { set +e; ERR=$("${DB[@]}" -1 -c "$1" -f $MIG 2>&1); RC=$?; set -e; echo "  $2 -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*' | cut -c1-150)"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$D0" ] || { echo "  UNEXPECTED"; exit 1; }; }
# Expectation edits already reviewed in Steps 3B and 3B.1 (see scripts/phase13/step3b1/run-local.sh).
sed "s|AND jsonb_array_length(c#>'{curated,liked,tags}')=1);|AND jsonb_array_length(c#>'{curated,liked,tags}')=2 AND c#>>'{curated,liked,tags,1,id}'='strong_acting' AND c#>>'{curated,liked,tags,1,reviewers}'='4');|;s|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=1);|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=2 AND v#>>'{curated,food_tags,tags,1,label}'='custom' AND v#>>'{curated,food_tags,tags,1,source}'='custom' AND v#>>'{curated,food_tags,tags,1,reviewers}'='1');|" scripts/phase12b/assertions.sql > "$OUT/12b.sql"
sed "s|VALUES ('food_tags','x')|VALUES ('bogus','x')|;s|('x',true,'food_tags')|('x',true,'bogus')|;s|jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|jsonb_array_length(c#>'{curated,food_tags,tags}')=2 AND c#>>'{curated,food_tags,tags,1,label}'='Smoky' AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|" scripts/phase13/step3b/assertions.sql > "$OUT/3b.sql"
# The Haircare suite pins the total it saw when it was written (342); Lodging has since added four place rows.
sed "s|canonical_definitions)=342|canonical_definitions)=346|" scripts/phase13/step3c2/assertions.sql > "$OUT/haircare.sql"

echo "== 1. Baseline: production state (Phase 12B + Step 3B + Step 3B.1 + Step 3C.1 + Step 3C.2 Haircare and Lodging as applied)"
"${DB[@]}" -f scripts/phase12b/local-bootstrap.sql -f scripts/phase13/step3b/local-bootstrap-extra.sql
"${DB[@]}" -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql >/dev/null
"${DB[@]}" -f docs/phase12b/decision-signals.sql >/dev/null
"${DB[@]}" -1 -f supabase/migrations/20261211074712_c6328d4e-8a27-4c18-a6ef-652e0d28b534.sql
"${DB[@]}" -1 -f supabase/migrations/20261211090032_1a26a192-bab9-4e31-a7c0-fa0b2696ab41.sql
"${DB[@]}" -1 -f supabase/migrations/20261213134027_27217187-941c-4f08-9961-5baf7921fcf2.sql
# The four live Beauty & Personal Care categories (same ids, slugs and types as the shared database).
"${DB[@]}" -c "CREATE TABLE public.categories(id uuid PRIMARY KEY, name text NOT NULL, slug text, entity_type public.entity_type, parent_id uuid)" -c "INSERT INTO public.categories VALUES ('ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff','Beauty & Personal Care','beauty-personal-care','product',NULL),('14ea47ee-08f9-4025-ae04-837d4420f46a','Skincare','skincare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff'),('3b249ad9-3781-40e5-be37-72abce650a4a','Haircare','haircare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff'),('123d6355-48e4-43c6-8876-347fe5024850','Personal Hygiene','personal-hygiene','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff')"
"${DB[@]}" -1 -f supabase/migrations/20261213173512_86586fc8-1d95-41c2-9fb1-1db807e10c2b.sql
"${DB[@]}" -1 -f supabase/migrations/20261214072619_75537c8f-fc6c-45dd-ae96-0c0a4b6a553e.sql
fns > "$OUT/fns-0.txt"; defs > "$OUT/defs-0.txt"; D0=$(defs | md5sum)
echo "definitions: $(wc -l < "$OUT/defs-0.txt") rows; aggregate_scope md5 $(q "SELECT md5(prosrc) FROM pg_proc WHERE oid='private_decision_engine.aggregate_scope(jsonb,text)'::regprocedure")"
suites; suiteprev
q "$(cat scripts/phase13/step3b1/parity-fixtures.sql)" > "$OUT/fx-0.json"
if [ -f "$LIVE/live.sql" ]; then "${DB[@]}" -f "$LIVE/live.sql"; signals "$OUT/live-0.json"; python3 - <<PY
import json; live=json.load(open('$LIVE/live-rpc.json')); loc=json.load(open('$OUT/live-0.json'))
bad=[i for i in live if live[i]!=loc[i]]; print(f'  live guest RPC == local baseline: {len(live)-len(bad)}/{len(live)} entities'); assert not bad
PY
fi

echo "== 2. Conflict guards on the baseline (each must fail and leave the definitions untouched)"
U="UPDATE private_decision_engine.canonical_definitions SET"; P="WHERE entity_type='product'"; K="WHERE id='14ea47ee-08f9-4025-ae04-837d4420f46a'"
I="INSERT INTO private_decision_engine.canonical_definitions(entity_type,field,id,kind,label,sentiment,emoji,ordinal) VALUES"
X="DELETE FROM private_decision_engine.canonical_definitions"
fails "$I ('product','liked','gentle_on_skin','tag','Kind to skin','positive','🌿',8)" "same id, different label"
fails "$I ('product','liked','gentle_on_skin','tag','Gentle on skin','neutral','🌿',8)" "same id, different sentiment"
fails "$I ('product','liked','gentle_on_skin','tag','Gentle on skin','positive','🌿',12)" "same id, different position"
fails "$I ('product','could_be_better','noticed_breakouts','tag','Noticed breakouts','negative','🔴',8)" "same id, different icon"
fails "$I ('product','could_be_better','experienced_irritation','tag','Caused irritation','negative','⚡',10)" "same id with the rejected wording"
fails "$I ('product','best_for','feels_greasy','tag','Oily skin','neutral','x',20)" "same id under another field"
fails "$U label='feels  GREASY' $P AND field='could_be_better' AND id='flimsy'" "existing tag with the same label"
fails "$U label='Experienced irritation' $P AND field='best_for' AND id='gifting'" "same label in another product field"
fails "$U ordinal=8 $P AND field='liked' AND id='durable'" "existing Highlight in the same position"
fails "$U ordinal=10 $P AND field='could_be_better' AND id='hard_to_clean'" "existing Watch-out in the same position"
fails "$U label='Works as promised' $P AND field='liked' AND id='works_as_described'" "reused Works as described relabelled"
fails "$X $P AND field='liked' AND id='good_texture'" "reused Good texture missing"
fails "$U sentiment='neutral' $P AND field='could_be_better' AND id='feels_drying'" "reused Feels drying changed sentiment"
fails "$U ordinal=12 $P AND field='could_be_better' AND id='poor_packaging'" "reused Poor packaging moved"
fails "INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('*','noticed breakouts','t')" "global block on a new label"
fails "INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('liked','gentle on skin','t')" "field block on a new label"
fails "DELETE FROM public.categories $K" "Skincare category missing"
fails "UPDATE public.categories SET slug='skin-and-hair' $K" "category id no longer Skincare"
fails "UPDATE public.categories SET entity_type='brand' $K" "Skincare category of another type"
set +e; "${DB[@]}" -1 -c "INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('best_for','feels greasy','t')" -c "UPDATE private_decision_engine.canonical_definitions SET label='Gentle on skin' WHERE entity_type='brand' AND field='liked' AND id='honest_claims'" -c "UPDATE public.categories SET slug='hair' WHERE id='3b249ad9-3781-40e5-be37-72abce650a4a'" -f $MIG -c "DO \$\$ BEGIN RAISE EXCEPTION 'probe ok'; END \$\$" 2>&1 | rg -o 'probe ok' | head -1 | sed 's/^/  a block in an unrelated field, the same label on another type or a change to another category does not stop it: /'; set -e
[ "$(defs | md5sum)" = "$D0" ] && echo "  definitions still equal the baseline"

echo "== 3. Apply the draft in one transaction"
"${DB[@]}" -1 -f $MIG
fns > "$OUT/fns-1.txt"; defs > "$OUT/defs-1.txt"
(diff "$OUT/defs-0.txt" "$OUT/defs-1.txt" || true) > "$OUT/defs.diff"
echo "added rows:"; rg '^>' "$OUT/defs.diff" | sed 's/^/  /'
echo "removed or changed rows: $(rg -c '^<' "$OUT/defs.diff" || echo 0)"
cmp -s "$OUT/fns-0.txt" "$OUT/fns-1.txt" && echo "every function (source, security, settings, grants) identical: $(wc -l < "$OUT/fns-1.txt") functions"
q "$(cat scripts/phase13/step3b1/parity-fixtures.sql)" > "$OUT/fx-1.json"; cmp -s "$OUT/fx-0.json" "$OUT/fx-1.json" && echo "synthetic outputs (14 non-food types, food, unknown type) byte-identical"
if [ -f "$LIVE/live.sql" ]; then signals "$OUT/live-1.json"; cmp -s "$OUT/live-0.json" "$OUT/live-1.json" && echo "real public data: all $(python3 -c "import json;print(len(json.load(open('$OUT/live-1.json'))))") entity outputs byte-identical"; fi
suites
echo -n "  Step 3C.3 Skincare: "; "${DB[@]}" -f $S/assertions.sql 2>&1 | rg -v 'NOTICE:  PASS' | tail -6 | tr -s ' \n' ' '; echo
q "SELECT jsonb_agg(to_jsonb(d)) FROM private_decision_engine.canonical_definitions d" > "$OUT/defs.json"
echo -n "app registry vs database: "; bun scripts/phase12b/check-database-parity.ts "$OUT/defs.json"
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applying is a no-op"

echo "== 4. Rollback"
if [ -f "$LIVE/live.sql" ]; then E=$(q "SELECT id FROM public.entities WHERE type='product' LIMIT 1")
  "${DB[@]}" -c "INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility) VALUES ('99999999-0000-0000-0000-000000000001','99999999-0000-0000-0000-000000000002','$E','product',4,'{\"questionnaire\":{\"answers\":{\"could_be_better\":{\"selected\":[\"experienced_irritation\"]}}}}','published','private')"
  set +e; ERR=$("${DB[@]}" -f $RB 2>&1); RC=$?; set -e
  echo "with one review storing a new tag -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*')"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "  refused, definitions and reviews untouched"
  "${DB[@]}" -c "DELETE FROM public.reviews WHERE id='99999999-0000-0000-0000-000000000001'"
fi
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
fns > "$OUT/fns-2.txt"; [ "$(defs | md5sum)" = "$D0" ] && cmp -s "$OUT/fns-0.txt" "$OUT/fns-2.txt" && echo "definitions and functions equal the baseline"
if [ -f "$LIVE/live.sql" ]; then signals "$OUT/live-2.json"; cmp -s "$OUT/live-0.json" "$OUT/live-2.json" && echo "real public data outputs equal the baseline"; "${DB[@]}" -c "TRUNCATE public.follows, public.review_updates, public.reviews, public.entities CASCADE"; fi
suites; suiteprev
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applied after rollback: identical to the first apply"
echo "== done"
