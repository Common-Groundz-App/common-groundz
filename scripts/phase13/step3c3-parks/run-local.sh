#!/usr/bin/env bash
set -euo pipefail
# Isolated verification of the Step 3C.3 Checkpoint 2 draft (four parks & gardens tags) and its rollback.
# Throwaway PostgreSQL under /tmp; never writes to the shared database.
# Optional real public data first: mkdir -p /tmp/step3b && python3 scripts/phase13/step3b/live-parity.py fetch
DIR=/tmp/step3c3p-pg; PORT=55438; OUT=/tmp/step3c3p; LIVE=/tmp/step3b; S=scripts/phase13/step3c3-parks; mkdir -p "$OUT"
MIG=docs/phase13/step3c3-parks-migration.sql; RB=docs/phase13/step3c3-parks-rollback.sql
PGBIN=$(dirname "$(readlink -f "$(command -v initdb)")"); export PATH="$PGBIN:$PATH"
if ! [ -S "$DIR/socket/.s.PGSQL.$PORT" ]; then
  rm -rf "$DIR"; mkdir -p "$DIR/socket"; chown -R nobody "$DIR"
  setpriv --reuid=nobody --clear-groups initdb -D "$DIR/data" -E UTF8 --locale=en_US.utf8 -U nobody >/dev/null
  setpriv --reuid=nobody --clear-groups pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR/socket -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
fi
PSQL=(psql -X -q -h "$DIR/socket" -p "$PORT" -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS step3c3p_local' -c 'CREATE DATABASE step3c3p_local'
DB=("${PSQL[@]}" -d step3c3p_local)
q() { "${DB[@]}" -Atc "$1"; }
fns() { q "SELECT p.oid::regprocedure || ' ' || md5(p.prosrc) || ' ' || p.prosecdef || ' ' || coalesce(p.proconfig::text,'') || ' ' || coalesce(p.proacl::text,'') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private_decision_engine' OR p.proname IN ('get_entity_decision_signals','admin_set_decision_phrase_block','admin_list_decision_phrase_blocks','resolve_review_recommendation') ORDER BY 1"; }
defs() { q "SELECT entity_type||'|'||field||'|'||id||'|'||kind||'|'||label||'|'||coalesce(sentiment,'')||'|'||coalesce(emoji,'')||'|'||ordinal FROM private_decision_engine.canonical_definitions ORDER BY 1"; }
run() { "${DB[@]}" -f "$1" 2>&1 | rg -v 'NOTICE' | tail -3 | tr -s ' \n' ' '; echo; }
suites() { echo -n "  Phase 12B: "; run "$OUT/12b.sql"; echo -n "  Step 3B: "; run "$OUT/3b.sql"; echo -n "  Step 3B.1: "; run scripts/phase13/step3b1/assertions.sql; }
suiteprev() { echo -n "  Step 3C.2 Haircare: "; run "$OUT/haircare.sql"; echo -n "  Step 3C.2 Lodging: "; run "$OUT/lodging.sql"; echo -n "  Step 3C.3 Skincare: "; run scripts/phase13/step3c3-skincare/assertions.sql; }
signals() { q "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > "$1"; }
probe() { "${DB[@]}" -At -v block="$1" -f $S/promotion-probe.sql > "$2"; }
fails() { set +e; ERR=$("${DB[@]}" -1 -c "$1" -f $MIG 2>&1); RC=$?; set -e; echo "  $2 -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*' | cut -c1-150)"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$D0" ] || { echo "  UNEXPECTED"; exit 1; }; }
# Expectation edits already reviewed in Steps 3B and 3B.1 (see scripts/phase13/step3b1/run-local.sh).
sed "s|AND jsonb_array_length(c#>'{curated,liked,tags}')=1);|AND jsonb_array_length(c#>'{curated,liked,tags}')=2 AND c#>>'{curated,liked,tags,1,id}'='strong_acting' AND c#>>'{curated,liked,tags,1,reviewers}'='4');|;s|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=1);|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=2 AND v#>>'{curated,food_tags,tags,1,label}'='custom' AND v#>>'{curated,food_tags,tags,1,source}'='custom' AND v#>>'{curated,food_tags,tags,1,reviewers}'='1');|" scripts/phase12b/assertions.sql > "$OUT/12b.sql"
sed "s|VALUES ('food_tags','x')|VALUES ('bogus','x')|;s|('x',true,'food_tags')|('x',true,'bogus')|;s|jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|jsonb_array_length(c#>'{curated,food_tags,tags}')=2 AND c#>>'{curated,food_tags,tags,1,label}'='Smoky' AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|" scripts/phase13/step3b/assertions.sql > "$OUT/3b.sql"
# The Haircare and Lodging suites pin the totals they saw when written (342, 346); the live total is now 350.
# Skincare has since added one Highlight and three Watch-outs to the product lists the Haircare suite counts.
sed "s|canonical_definitions)=342|canonical_definitions)=350|;s|entity_type='product' AND field='liked')=8|entity_type='product' AND field='liked')=9|;s|entity_type='product' AND field='could_be_better')=8)|entity_type='product' AND field='could_be_better')=11)|" scripts/phase13/step3c2/assertions.sql > "$OUT/haircare.sql"
sed "s|canonical_definitions)=346|canonical_definitions)=350|" scripts/phase13/step3c2-lodging/assertions.sql > "$OUT/lodging.sql"

echo "== 1. Baseline: production state (Phase 12B + Steps 3B, 3B.1, 3C.1, 3C.2 Haircare and Lodging, 3C.3 Skincare as applied)"
"${DB[@]}" -f scripts/phase12b/local-bootstrap.sql -f scripts/phase13/step3b/local-bootstrap-extra.sql
"${DB[@]}" -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql >/dev/null
"${DB[@]}" -f docs/phase12b/decision-signals.sql >/dev/null
"${DB[@]}" -1 -f supabase/migrations/20261211074712_c6328d4e-8a27-4c18-a6ef-652e0d28b534.sql
"${DB[@]}" -1 -f supabase/migrations/20261211090032_1a26a192-bab9-4e31-a7c0-fa0b2696ab41.sql
"${DB[@]}" -1 -f supabase/migrations/20261213134027_27217187-941c-4f08-9961-5baf7921fcf2.sql
"${DB[@]}" -c "CREATE TABLE public.categories(id uuid PRIMARY KEY, name text NOT NULL, slug text, entity_type public.entity_type, parent_id uuid)" -c "INSERT INTO public.categories VALUES ('ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff','Beauty & Personal Care','beauty-personal-care','product',NULL),('14ea47ee-08f9-4025-ae04-837d4420f46a','Skincare','skincare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff'),('3b249ad9-3781-40e5-be37-72abce650a4a','Haircare','haircare','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff'),('123d6355-48e4-43c6-8876-347fe5024850','Personal Hygiene','personal-hygiene','product','ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff')"
"${DB[@]}" -1 -f supabase/migrations/20261213173512_86586fc8-1d95-41c2-9fb1-1db807e10c2b.sql
"${DB[@]}" -1 -f supabase/migrations/20261214072619_75537c8f-fc6c-45dd-ae96-0c0a4b6a553e.sql
"${DB[@]}" -1 -f supabase/migrations/20261215062544_0c847676-77d4-463b-a4a1-e6231cb7391c.sql
fns > "$OUT/fns-0.txt"; defs > "$OUT/defs-0.txt"; D0=$(defs | md5sum)
echo "definitions: $(wc -l < "$OUT/defs-0.txt") rows; aggregate_scope md5 $(q "SELECT md5(prosrc) FROM pg_proc WHERE oid='private_decision_engine.aggregate_scope(jsonb,text)'::regprocedure")"
suites; suiteprev
q "$(cat scripts/phase13/step3b1/parity-fixtures.sql)" > "$OUT/fx-0.json"
for b in none '*' could_be_better best_for; do probe "$b" "$OUT/probe-0-${b//\*/all}.json"; done
if [ -f "$LIVE/live.sql" ]; then "${DB[@]}" -f "$LIVE/live.sql"; signals "$OUT/live-0.json"; python3 - <<PY
import json; live=json.load(open('$LIVE/live-rpc.json')); loc=json.load(open('$OUT/live-0.json'))
bad=[i for i in live if live[i]!=loc[i]]; print(f'  live guest RPC == local baseline: {len(live)-len(bad)}/{len(live)} entities'); assert not bad
PY
fi

echo "== 2. Conflict guards on the baseline (each must fail and leave the definitions untouched)"
U="UPDATE private_decision_engine.canonical_definitions SET"; P="WHERE entity_type='place'"
I="INSERT INTO private_decision_engine.canonical_definitions(entity_type,field,id,kind,label,sentiment,emoji,ordinal) VALUES"
X="DELETE FROM private_decision_engine.canonical_definitions"
B="INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES"
fails "$I ('place','liked','pleasant_greenery','tag','Lush greenery','positive','🌳',11)" "same id with the rejected wording"
fails "$I ('place','liked','peaceful_atmosphere','tag','Peaceful atmosphere','neutral','🕊️',10)" "same id, different sentiment"
fails "$I ('place','liked','peaceful_atmosphere','tag','Peaceful atmosphere','positive','🕊️',14)" "same id, different position"
fails "$I ('place','could_be_better','too_crowded','tag','Too crowded','negative','🚶',10)" "same id, different icon"
fails "$I ('place','best_for','poor_facilities','tag','Poor facilities','neutral','x',20)" "same id under another field"
fails "$U label='poor  FACILITIES' $P AND field='could_be_better' AND id='dated_facilities'" "existing tag with the same label"
fails "$U label='Too crowded' $P AND field='best_for' AND id='solo'" "same label in another place field"
fails "$U ordinal=10 $P AND field='liked' AND id='helpful_staff'" "existing Highlight in the same position"
fails "$U ordinal=11 $P AND field='could_be_better' AND id='long_wait'" "existing Watch-out in the same position"
fails "$U label='Spotless' $P AND field='liked' AND id='very_clean'" "reused Very clean relabelled"
fails "$X $P AND field='liked' AND id='convenient_location'" "reused Convenient location missing"
fails "$U ordinal=13 $P AND field='liked' AND id='good_value'" "reused Good value moved"
fails "$U sentiment='neutral' $P AND field='could_be_better' AND id='hard_to_find'" "reused Hard to find changed sentiment"
fails "$X $P AND field='could_be_better' AND id='overpriced'" "reused Overpriced missing"
fails "$U label='Maintenance issues' $P AND field='could_be_better' AND id='poor_upkeep'" "reused Poorly maintained relabelled"
fails "$B ('*','too crowded','t')" "global block on a new label"
fails "$B ('could_be_better','poor facilities','t')" "Watch-outs block on a new label"
fails "$B ('liked','peaceful atmosphere','t')" "Highlights block on a new label"
fails "$B ('*','pleasant greenery','t')" "global block on another new label"
set +e; "${DB[@]}" -1 -c "$B ('best_for','too crowded','t'),('liked','too crowded','t'),('*','crowded','t')" -c "UPDATE private_decision_engine.canonical_definitions SET label='Peaceful atmosphere' WHERE entity_type='experience' AND field='liked' AND id='scenic'" -c "UPDATE public.categories SET slug='hair' WHERE id='3b249ad9-3781-40e5-be37-72abce650a4a'" -f $MIG -c "DO \$\$ BEGIN RAISE EXCEPTION 'probe ok'; END \$\$" 2>&1 | rg -o 'probe ok' | head -1 | sed 's/^/  a block in a field where the label is not a predefined tag, a block on different words, the same label on another type or a category change does not stop it: /'; set -e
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
echo -n "  Step 3C.3 Parks: "; "${DB[@]}" -f $S/assertions.sql 2>&1 | rg -v 'NOTICE:  PASS' | tail -6 | tr -s ' \n' ' '; echo
q "SELECT jsonb_agg(to_jsonb(d)) FROM private_decision_engine.canonical_definitions d" > "$OUT/defs.json"
echo -n "app registry vs database: "; bun scripts/phase12b/check-database-parity.ts "$OUT/defs.json"
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applying is a no-op"

echo "== 3b. Typed phrases that equal a new label: before vs after (5 reviewers, one place)"
for b in none best_for; do probe "$b" "$OUT/probe-1-$b.json"; done
python3 - <<PY
import json
NEW={'peaceful atmosphere','pleasant greenery','too crowded','poor facilities'}
def load(f): return json.load(open('$OUT/'+f))
def show(tag, scope):
    for field in ('liked','could_be_better','best_for'):
        rows=[f"{t['label']} [{t['source']}{'' if t['source']=='custom' else ' '+t['id']}] reviewers={t['reviewers']} shown={t['display_eligible']}"
              for t in scope['curated'][field]['tags'] if t['label'].lower() in NEW]
        print(f"  {tag} {field} (respondents {scope['curated'][field]['respondents']}): " + ('; '.join(rows) or 'none of the four phrases'))
def strip(scope):
    s=json.loads(json.dumps(scope))
    for f in s['curated']:
        if isinstance(s['curated'][f], dict) and 'tags' in s['curated'][f]:
            s['curated'][f]['tags']=[t for t in s['curated'][f]['tags'] if t['label'].lower() not in NEW]
    return s
b,a=load('probe-0-none.json'),load('probe-1-none.json'); show('before',b); show('after ',a)
assert strip(b)==strip(a); print('  everything else in the summary (other tags and their order, respondents, ratings, recommendation, repeat intent) identical')
for name,f in (('all fields','probe-0-all.json'),('Watch-outs only','probe-0-could_be_better.json')):
    s=load(f); t=[x for x in s['curated']['could_be_better']['tags'] if x['label'].lower()=='too crowded']
    print(f"  before, with \"too crowded\" blocked for {name}: Watch-outs entry shown={[x['display_eligible'] for x in t]} -> the change refuses to run (section 2), so this block cannot be bypassed")
b,a=load('probe-0-best_for.json'),load('probe-1-best_for.json')
for tag,s in (('before',b),('after ',a)):
    t=[x for x in s['curated']['best_for']['tags'] if x['label'].lower()=='too crowded']
    print(f"  {tag}, with \"too crowded\" blocked for Best For only: Best For entry shown={[x['display_eligible'] for x in t]}")
assert b['curated']['best_for']==a['curated']['best_for']; print('  Best For output identical before and after: that block keeps working')
PY

echo "== 4. Rollback"
if [ -f "$LIVE/live.sql" ]; then E=$(q "SELECT id FROM public.entities WHERE type='place' LIMIT 1")
  "${DB[@]}" -c "INSERT INTO public.reviews(id,user_id,entity_id,category,rating,metadata,status,visibility) VALUES ('99999999-0000-0000-0000-000000000001','99999999-0000-0000-0000-000000000002','$E','place',4,'{\"questionnaire\":{\"answers\":{\"could_be_better\":{\"selected\":[\"too_crowded\"]}}}}','published','private')"
  set +e; ERR=$("${DB[@]}" -f $RB 2>&1); RC=$?; set -e
  echo "with one review storing a new tag -> exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*')"; [ "$RC" != 0 ] && [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "  refused, definitions and reviews untouched"
  "${DB[@]}" -c "DELETE FROM public.reviews WHERE id='99999999-0000-0000-0000-000000000001'"
fi
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
fns > "$OUT/fns-2.txt"; [ "$(defs | md5sum)" = "$D0" ] && cmp -s "$OUT/fns-0.txt" "$OUT/fns-2.txt" && echo "definitions and functions equal the baseline"
if [ -f "$LIVE/live.sql" ]; then signals "$OUT/live-2.json"; cmp -s "$OUT/live-0.json" "$OUT/live-2.json" && echo "real public data outputs equal the baseline"; "${DB[@]}" -c "TRUNCATE public.follows, public.review_updates, public.reviews, public.entities CASCADE"; fi
probe none "$OUT/probe-2-none.json"; cmp -s "$OUT/probe-0-none.json" "$OUT/probe-2-none.json" && echo "typed-phrase probe equals the baseline again"
suites; suiteprev
"${DB[@]}" -f $RB 2>&1 | rg -o 'NOTICE:.*' || true
"${DB[@]}" -1 -f $MIG; [ "$(defs | md5sum)" = "$(md5sum < "$OUT/defs-1.txt")" ] && echo "re-applied after rollback: identical to the first apply"
echo "== done"
