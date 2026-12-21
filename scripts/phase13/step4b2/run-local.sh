#!/usr/bin/env bash
set -euo pipefail
# Isolated verification of the Step 4B.2 draft (Food quality and Room comfort place attributes) and its rollback.
# Throwaway PostgreSQL under /tmp; never writes to the shared database.
# Optional real public data first: mkdir -p /tmp/step3b && python3 scripts/phase13/step3b/live-parity.py fetch
DIR=/tmp/step4b2-pg; PORT=55439; OUT=/tmp/step4b2; LIVE=/tmp/step3b; S=scripts/phase13/step4b2; mkdir -p "$OUT"
MIG=docs/phase13/step4b2-migration.sql; RB=docs/phase13/step4b2-rollback.sql
PGBIN=$(dirname "$(readlink -f "$(command -v initdb)")"); export PATH="$PGBIN:$PATH"
if ! [ -S "$DIR/socket/.s.PGSQL.$PORT" ]; then
  rm -rf "$DIR"; mkdir -p "$DIR/socket"; chown -R nobody "$DIR"
  setpriv --reuid=nobody --clear-groups initdb -D "$DIR/data" -E UTF8 --locale=en_US.utf8 -U nobody >/dev/null
  setpriv --reuid=nobody --clear-groups pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR/socket -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
fi
PSQL=(psql -X -q -h "$DIR/socket" -p "$PORT" -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS step4b2_local' -c 'CREATE DATABASE step4b2_local'
DB=("${PSQL[@]}" -d step4b2_local)
q() { "${DB[@]}" -Atc "$1"; }
fns() { q "SELECT p.oid::regprocedure || ' ' || md5(p.prosrc) || ' ' || p.prosecdef || ' ' || coalesce(p.proconfig::text,'') || ' ' || coalesce(p.proacl::text,'') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private_decision_engine' OR (n.nspname='public' AND p.proname='get_entity_decision_signals') ORDER BY 1"; }
defs() { q "SELECT entity_type||'|'||field||'|'||id||'|'||kind||'|'||label||'|'||coalesce(sentiment,'NULL')||'|'||coalesce(emoji,'NULL')||'|'||ordinal FROM private_decision_engine.canonical_definitions ORDER BY 1"; }
run() { "${DB[@]}" -f "$1" 2>&1 | rg -v 'NOTICE' | tail -3 | tr -s ' \n' ' '; echo; }
signals() { q "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > "$1"; }
fails() { set +e; ERR=$("${DB[@]}" -1 -c "$1" -f $MIG 2>&1); RC=$?; set -e; echo "  $2 -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*' | cut -c1-170)"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$D0" ] || { echo "  UNEXPECTED"; exit 1; }; }
# Earlier suites pin the totals they saw when written (354 definitions, 14 other place rows); $1 is the total to expect now.
prev() { local n=$1
  sed "s|canonical_definitions)=354|canonical_definitions)=$n|;s|field NOT IN ('liked','could_be_better'))=14)|field NOT IN ('liked','could_be_better'))=$((n-340)))|" scripts/phase13/step3c3-parks/assertions.sql > "$OUT/parks.sql"
  echo -n "  Step 3B.1: "; run scripts/phase13/step3b1/assertions.sql
  echo -n "  Step 3C.3 Parks: "; run "$OUT/parks.sql"; }

echo "== 1. Baseline: production state (Phase 12B + Steps 3B, 3B.1, 3C.1, 3C.2, 3C.3 as applied)"
"${DB[@]}" -f scripts/phase12b/local-bootstrap.sql -f scripts/phase13/step3b/local-bootstrap-extra.sql
"${DB[@]}" -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql >/dev/null
"${DB[@]}" -f docs/phase12b/decision-signals.sql >/dev/null
"${DB[@]}" -1 -f supabase/migrations/20261211074712_c6328d4e-8a27-4c18-a6ef-652e0d28b534.sql
"${DB[@]}" -1 -f supabase/migrations/20261211090032_1a26a192-bab9-4e31-a7c0-fa0b2696ab41.sql
"${DB[@]}" -1 -f supabase/migrations/20261213134027_27217187-941c-4f08-9961-5baf7921fcf2.sql
"${DB[@]}" -c "CREATE TABLE public.categories(id uuid PRIMARY KEY, name text NOT NULL, slug text, entity_type public.entity_type, parent_id uuid)" -c "INSERT INTO public.categories VALUES ('ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff','Beauty & Personal Care','beauty-personal-care','product',NULL),('3b249ad9-3781-40e5-be37-72abce650a4a','Haircare','haircare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff'),('14ea47ee-08f9-4025-ae04-837d4420f46a','Skincare','skincare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff')"
"${DB[@]}" -1 -f supabase/migrations/20261213173512_86586fc8-1d95-41c2-9fb1-1db807e10c2b.sql
"${DB[@]}" -1 -f supabase/migrations/20261214072619_75537c8f-fc6c-45dd-ae96-0c0a4b6a553e.sql
"${DB[@]}" -1 -f supabase/migrations/20261215062544_0c847676-77d4-463b-a4a1-e6231cb7391c.sql
"${DB[@]}" -1 -f supabase/migrations/20261215072002_bde3761a-b001-44c7-879d-501b5931a326.sql
fns > "$OUT/fns-0.txt"; defs > "$OUT/defs-0.txt"; D0=$(defs | md5sum)
echo "definitions: $(wc -l < "$OUT/defs-0.txt") rows, $(rg -c '\|attribute\|' "$OUT/defs-0.txt") attributes"
q "SELECT jsonb_agg(to_jsonb(d)) FROM private_decision_engine.canonical_definitions d" > "$OUT/defs-0.json"
echo -n "app registry (gate off) vs baseline: "; bun scripts/phase12b/check-database-parity.ts "$OUT/defs-0.json"
prev 354
"${DB[@]}" -At -f $S/probe.sql > "$OUT/probe-0.json"
if [ -f "$LIVE/live.sql" ]; then "${DB[@]}" -f "$LIVE/live.sql"; signals "$OUT/live-0.json"; python3 - <<PY
import json; live=json.load(open('$LIVE/live-rpc.json')); loc=json.load(open('$OUT/live-0.json'))
bad=[i for i in live if live[i]!=loc[i]]; print(f'  live guest RPC == local baseline: {len(live)-len(bad)}/{len(live)} entities'); assert not bad
PY
fi

echo "== 2. Conflict guards on the baseline (each must fail and leave the definitions untouched)"
U="UPDATE private_decision_engine.canonical_definitions SET"; P="WHERE entity_type='place' AND field='attribute_ratings'"
I="INSERT INTO private_decision_engine.canonical_definitions(entity_type,field,id,kind,label,sentiment,emoji,ordinal) VALUES"
X="DELETE FROM private_decision_engine.canonical_definitions"
fails "$I ('place','attribute_ratings','food_quality','attribute','Food',NULL,NULL,3)" "same id, different label"
fails "$I ('place','attribute_ratings','room_comfort','attribute','Room comfort',NULL,NULL,7)" "same id, different position"
fails "$I ('place','attribute_ratings','food_quality','attribute','Food quality','none',NULL,3)" "same id, sentiment set"
fails "$I ('place','attribute_ratings','room_comfort','attribute','Room comfort',NULL,'🛏️',4)" "same id, icon set"
fails "$I ('place','attribute_ratings','food_quality','tag','Food quality',NULL,NULL,3)" "same id, different kind"
fails "$I ('place','liked','room_comfort','tag','Room comfort','positive','🛏️',30)" "same id under another field"
fails "$I ('place','attribute_ratings','rooms','attribute','room  COMFORT',NULL,NULL,9)" "another attribute with the same label"
fails "$I ('place','attribute_ratings','value','attribute','Value',NULL,NULL,3)" "another attribute in the same position"
fails "$U label='Ambience' $P AND id='atmosphere'" "existing Atmosphere relabelled"
fails "$X $P AND id='cleanliness'" "existing Cleanliness missing"
fails "$U ordinal=5 $P AND id='service'" "existing Service moved"
fails "$U sentiment='positive' $P AND id='service'" "existing Service given a sentiment"
set +e; "${DB[@]}" -1 -c "$I ('food','attribute_ratings','food_quality','attribute','Food quality',NULL,NULL,9),('place','liked','tasty_food_quality','tag','Food quality','positive','🍽️',40)" -f $MIG -c "DO \$\$ BEGIN RAISE EXCEPTION 'probe ok'; END \$\$" 2>&1 | rg -o 'probe ok' | head -1 | sed 's/^/  the same id on another type, or a tag with the same words, does not stop it: /'; set -e
[ "$(defs | md5sum)" = "$D0" ] && echo "  definitions still equal the baseline"

echo "== 3. Apply the draft in one transaction"
"${DB[@]}" -1 -f $MIG
fns > "$OUT/fns-1.txt"; defs > "$OUT/defs-1.txt"
(diff "$OUT/defs-0.txt" "$OUT/defs-1.txt" || true) > "$OUT/defs.diff"
echo "added rows:"; rg '^>' "$OUT/defs.diff" | sed 's/^/  /'
echo "removed or changed rows: $(rg -c '^<' "$OUT/defs.diff" || echo 0)"
cmp -s "$OUT/fns-0.txt" "$OUT/fns-1.txt" && echo "every function (source, security, settings, grants) identical: $(wc -l < "$OUT/fns-1.txt") functions"
if [ -f "$LIVE/live.sql" ]; then signals "$OUT/live-1.json"; cmp -s "$OUT/live-0.json" "$OUT/live-1.json" && echo "real public data: all $(python3 -c "import json;print(len(json.load(open('$OUT/live-1.json'))))") entity outputs byte-identical"; fi
prev 356
echo -n "  Step 4B.2: "; "${DB[@]}" -f $S/assertions.sql 2>&1 | rg -v 'NOTICE:  PASS' | tail -4 | tr -s ' \n' ' '; echo
echo "  Step 4B.2 assertions passed: $("${DB[@]}" -f $S/assertions.sql 2>&1 | rg -c 'NOTICE:  PASS')"
q "SELECT jsonb_agg(to_jsonb(d)) FROM private_decision_engine.canonical_definitions d" > "$OUT/defs-1.json"
echo -n "app registry (new attributes switched on) vs database: "; bun scripts/phase12b/check-database-parity.ts "$OUT/defs-1.json" --activated
set +e; OUTP=$(bun scripts/phase12b/check-database-parity.ts "$OUT/defs-1.json" 2>&1); RC=$?; set -e
echo "app registry (gate still off) vs database -> exit $RC (expected to differ until the app is switched on in Step 4B.3)"
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applying is a no-op"

echo "== 3b. Reviews that already store the new ids: before vs after (3 reviewers, one place)"
"${DB[@]}" -At -f $S/probe.sql > "$OUT/probe-1.json"
python3 - <<PY
import json
b=json.load(open('$OUT/probe-0.json')); a=json.load(open('$OUT/probe-1.json'))
row=lambda s: ', '.join(f"{x['label']} {x['average']} ({x['respondents']})" for x in s['attributes'])
print('  before:', row(b)); print('  after: ', row(a))
strip=lambda s: {**s, 'attributes':[x for x in s['attributes'] if x['id'] not in ('food_quality','room_comfort')]}
assert strip(a)==b and strip(b)==b; print('  everything else (existing details, tags, respondents, ratings, recommendation, repeat intent) identical')
PY

echo "== 4. Rollback"
if [ -f "$LIVE/live.sql" ]; then E=$(q "SELECT id FROM public.entities WHERE type='place' LIMIT 1")
  "${DB[@]}" -c "INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility) VALUES ('99999999-0000-0000-0000-000000000001','99999999-0000-0000-0000-000000000002','$E','place',4,'{\"questionnaire\":{\"answers\":{\"attribute_ratings\":{\"room_comfort\":5}}}}','published','private')"
  set +e; ERR=$("${DB[@]}" -f $RB 2>&1); RC=$?; set -e
  echo "with one review storing a new rating -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*')"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "  refused, definitions and reviews untouched"
  "${DB[@]}" -c "DELETE FROM public.reviews WHERE id='99999999-0000-0000-0000-000000000001'"
fi
"${DB[@]}" -c "$U label='Rooms' $P AND id='room_comfort'"
set +e; ERR=$("${DB[@]}" -f $RB 2>&1); RC=$?; set -e; echo "with one definition altered since registration -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*')"
"${DB[@]}" -c "$U label='Room comfort' $P AND id='room_comfort'"
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
fns > "$OUT/fns-2.txt"; [ "$(defs | md5sum)" = "$D0" ] && cmp -s "$OUT/fns-0.txt" "$OUT/fns-2.txt" && echo "definitions and functions equal the baseline"
if [ -f "$LIVE/live.sql" ]; then signals "$OUT/live-2.json"; cmp -s "$OUT/live-0.json" "$OUT/live-2.json" && echo "real public data outputs equal the baseline"; "${DB[@]}" -c "TRUNCATE public.follows, public.review_updates, public.reviews, public.entities CASCADE"; fi
"${DB[@]}" -At -f $S/probe.sql > "$OUT/probe-2.json"; cmp -s "$OUT/probe-0.json" "$OUT/probe-2.json" && echo "probe equals the baseline again"
prev 354
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applied after rollback: identical to the first apply"
