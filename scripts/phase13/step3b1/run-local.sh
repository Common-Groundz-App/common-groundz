#!/usr/bin/env bash
set -euo pipefail
# Isolated verification of the Step 3B.1 draft and its rollback. Starts a
# throwaway PostgreSQL 17 cluster under /tmp; never writes to the shared database.
# Optional real public data: python3 scripts/phase13/step3b/live-parity.py fetch
DIR=/tmp/step3b-pg; PORT=55433; OUT=/tmp/step3b; S=scripts/phase13/step3b1; mkdir -p "$OUT"
LIVE_AGG=b04e221220a0527cba13389d3874da7d; LIVE_ADMIN=259d7ebcf6e4c910723588cd25d7aae4   # installed in production (Step 3B)
PGBIN=$(dirname "$(readlink -f "$(command -v initdb)")"); export PATH="$PGBIN:$PATH"
if ! [ -S "$DIR/socket/.s.PGSQL.$PORT" ]; then
  rm -rf "$DIR"; mkdir -p "$DIR/socket"; chown -R nobody "$DIR"
  setpriv --reuid=nobody --clear-groups initdb -D "$DIR/data" -E UTF8 --locale=en_US.utf8 -U nobody >/dev/null
  setpriv --reuid=nobody --clear-groups pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR/socket -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
fi
PSQL=(psql -X -q -h "$DIR/socket" -p "$PORT" -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS step3b1_local' -c 'CREATE DATABASE step3b1_local'
DB=("${PSQL[@]}" -d step3b1_local)
q() { "${DB[@]}" -Atc "$1"; }
md5s() { q "SELECT p.oid::regprocedure || ' ' || md5(p.prosrc) || ' ' || p.prosecdef || ' ' || coalesce(p.proconfig::text,'') || ' ' || coalesce(p.proacl::text,'') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private_decision_engine' OR p.proname IN ('get_entity_decision_signals','admin_set_decision_phrase_block','admin_list_decision_phrase_blocks','resolve_review_recommendation') ORDER BY 1"; }
fn() { q "SELECT md5(prosrc) FROM pg_proc WHERE oid='$1'::regprocedure"; }
AGG='private_decision_engine.aggregate_scope(jsonb,text)'; ADMIN='public.admin_set_decision_phrase_block(text,boolean,text,text)'
con() { q "SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname='blocked_phrases_field_check'"; }
state() { q "SELECT (SELECT count(*) FROM private_decision_engine.blocked_phrases) || ' blocks, ' || (SELECT count(*) FROM private_decision_engine.blocked_phrase_audit) || ' history rows'"; }
run() { "${DB[@]}" -f "$1" 2>&1 | rg -v 'NOTICE' | tail -3 | tr -s ' \n' ' '; echo; }
one() { [ "$(diff "$1" "$2" | rg -c '^>')" = "$3" ] || { echo "expected $3 changed lines in $2"; exit 1; }; }
# Expectation edits. 3B: the Phase 12B fixture line changed by Step 3B (already reviewed).
SED_12B_3B="s|AND jsonb_array_length(c#>'{curated,liked,tags}')=1);|AND jsonb_array_length(c#>'{curated,liked,tags}')=2 AND c#>>'{curated,liked,tags,1,id}'='strong_acting' AND c#>>'{curated,liked,tags,1,reviewers}'='4');|"
# 3B.1 aggregation: a typed food descriptor is now returned next to the predefined one.
SED_12B_AGG="s|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=1);|AND jsonb_array_length(v#>'{curated,food_tags,tags}')=2 AND v#>>'{curated,food_tags,tags,1,label}'='custom' AND v#>>'{curated,food_tags,tags,1,source}'='custom' AND v#>>'{curated,food_tags,tags,1,reviewers}'='1');|"
SED_3B_AGG="s|jsonb_array_length(c#>'{curated,food_tags,tags}')=1 AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|jsonb_array_length(c#>'{curated,food_tags,tags}')=2 AND c#>>'{curated,food_tags,tags,1,label}'='Smoky' AND c#>>'{curated,food_tags,tags,0,id}'='Spicy'|"
# 3B.1 blocklist: food_tags is now an accepted field, so the "invalid field" probes use another name.
SED_3B_FIELD="s|VALUES ('food_tags','x')|VALUES ('bogus','x')|;s|('x',true,'food_tags')|('x',true,'bogus')|"
A12=scripts/phase12b/assertions.sql; A3B=scripts/phase13/step3b/assertions.sql
sed "$SED_12B_3B" $A12 > "$OUT/12b-at-3b.sql"; one $A12 "$OUT/12b-at-3b.sql" 1
sed "$SED_12B_AGG" "$OUT/12b-at-3b.sql" > "$OUT/12b-at-3b1.sql"; one "$OUT/12b-at-3b.sql" "$OUT/12b-at-3b1.sql" 1
sed "$SED_3B_FIELD" $A3B > "$OUT/3b-field.sql"; one $A3B "$OUT/3b-field.sql" 2
sed "$SED_3B_AGG" "$OUT/3b-field.sql" > "$OUT/3b-at-3b1.sql"; one "$OUT/3b-field.sql" "$OUT/3b-at-3b1.sql" 1

echo "== 1. Baseline: production state (Phase 12B + Step 3B as applied)"
"${DB[@]}" -f scripts/phase12b/local-bootstrap.sql -f scripts/phase13/step3b/local-bootstrap-extra.sql
"${DB[@]}" -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql >/dev/null
"${DB[@]}" -f docs/phase12b/decision-signals.sql >/dev/null
"${DB[@]}" -1 -f supabase/migrations/20261211074712_c6328d4e-8a27-4c18-a6ef-652e0d28b534.sql
md5s > "$OUT/md5-3b.txt"; CON_3B=$(con)
[ "$(fn "$AGG")" = "$LIVE_AGG" ] && [ "$(fn "$ADMIN")" = "$LIVE_ADMIN" ] && echo "local baseline source md5 == production (aggregate_scope $LIVE_AGG, admin_set $LIVE_ADMIN)"
echo -n "Phase 12B assertions: "; run "$OUT/12b-at-3b.sql"; echo -n "Step 3B assertions (unmodified): "; run $A3B
q "$(cat $S/parity-fixtures.sql)" > "$OUT/fx-before.json"
if [ -f "$OUT/live.sql" ]; then "${DB[@]}" -f "$OUT/live.sql"; q "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > "$OUT/b1-before.json"; q "SELECT jsonb_object_agg(id, type) FROM public.entities" > "$OUT/b1-types.json"; fi

echo "== 2. Apply the Step 3B.1 draft in one transaction"
"${DB[@]}" -1 -f docs/phase13/step3b1-migration.sql
md5s > "$OUT/md5-3b1.txt"; echo "objects whose definition changed:"; diff "$OUT/md5-3b.txt" "$OUT/md5-3b1.txt" | rg '^>' | cut -d' ' -f2,3 || true
echo "function count unchanged: $(wc -l < "$OUT/md5-3b.txt") -> $(wc -l < "$OUT/md5-3b1.txt"); field constraint: $(con)"
q "$(cat $S/parity-fixtures.sql)" > "$OUT/fx-after.json"; python3 $S/compare.py compare-fixtures "$OUT/fx-before.json" "$OUT/fx-after.json"
if [ -f "$OUT/live.sql" ]; then q "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > "$OUT/b1-after.json"; echo "-- real public data"; python3 $S/compare.py compare-live; "${DB[@]}" -c "TRUNCATE public.follows, public.review_updates, public.reviews, public.entities CASCADE"; fi
echo -n "Phase 12B assertions (1 intended expectation change): "; run "$OUT/12b-at-3b1.sql"
echo -n "Step 3B assertions (3 intended expectation changes): "; run "$OUT/3b-at-3b1.sql"
echo -n "Step 3B.1 assertions: "; "${DB[@]}" -f $S/assertions.sql 2>&1 | rg -v 'NOTICE:  PASS' | tail -6 | tr -s ' \n' ' '; echo

echo "== 3. Rollback with no food blocks: part 1 (behaviour), then part 2 (schema)"
"${DB[@]}" -f docs/phase13/step3b1-rollback.sql
[ "$(fn "$AGG")" = "$LIVE_AGG" ] && echo "part 1: aggregate_scope source md5 back to Step 3B ($LIVE_AGG); admin_set still 3B.1: $([ "$(fn "$ADMIN")" != "$LIVE_ADMIN" ] && echo yes)"
echo -n "  Phase 12B assertions: "; run "$OUT/12b-at-3b.sql"; echo -n "  Step 3B assertions (field probes renamed only): "; run "$OUT/3b-field.sql"
"${DB[@]}" -f docs/phase13/step3b1-rollback-schema.sql
md5s > "$OUT/md5-rb.txt"; cmp -s "$OUT/md5-3b.txt" "$OUT/md5-rb.txt" && [ "$(con)" = "$CON_3B" ] && echo "part 2: every function (source, security, settings, grants) and the constraint equal the Step 3B baseline"
echo -n "  Phase 12B assertions: "; run "$OUT/12b-at-3b.sql"; echo -n "  Step 3B assertions (unmodified): "; run $A3B
q "$(cat $S/parity-fixtures.sql)" > "$OUT/fx-rb.json"; cmp -s "$OUT/fx-before.json" "$OUT/fx-rb.json" && echo "  synthetic outputs byte-identical to the baseline"

echo "== 4. Re-apply, then rollback while moderation records exist"
"${DB[@]}" -1 -f docs/phase13/step3b1-migration.sql; md5s > "$OUT/md5-re.txt"; cmp -s "$OUT/md5-3b1.txt" "$OUT/md5-re.txt" && echo "re-applied cleanly, identical to the first apply"
"${DB[@]}" -c "INSERT INTO private_decision_engine.blocked_phrases(field,normalized_phrase,reason) VALUES ('liked','keep liked','t'),('*','keep all','t'),('food_tags','keep food','t')"
echo "before rollback: $(state)"
"${DB[@]}" -f docs/phase13/step3b1-rollback.sql
[ "$(fn "$AGG")" = "$LIVE_AGG" ] && echo "part 1 with records: aggregation restored; $(state) (nothing deleted)"
set +e; ERR=$("${DB[@]}" -f docs/phase13/step3b1-rollback-schema.sql 2>&1); RC=$?; set -e
echo "part 2 with a food block: exit $RC: $(echo "$ERR" | rg -o 'ERROR:.*')"
[ "$RC" != 0 ] && [ "$(fn "$ADMIN")" != "$LIVE_ADMIN" ] && [ "$(con)" != "$CON_3B" ] && echo "  refused, nothing changed: $(state); admin validation and constraint still accept food_tags"
"${DB[@]}" -c "DELETE FROM private_decision_engine.blocked_phrases WHERE field='food_tags'"
echo "after the explicit, separate unblock of the food entry: $(state) (the unblock is recorded)"
"${DB[@]}" -f docs/phase13/step3b1-rollback-schema.sql
md5s > "$OUT/md5-rb2.txt"; cmp -s "$OUT/md5-3b.txt" "$OUT/md5-rb2.txt" && [ "$(con)" = "$CON_3B" ] && echo "part 2 then succeeds: all definitions equal the Step 3B baseline; $(state)"
q "SELECT 'remaining blocks: ' || string_agg(field||':'||normalized_phrase, ', ' ORDER BY field) FROM private_decision_engine.blocked_phrases"
q "SELECT 'history: ' || string_agg(action||' '||field||':'||normalized_phrase, ' | ' ORDER BY id) FROM private_decision_engine.blocked_phrase_audit"
echo "== done"
