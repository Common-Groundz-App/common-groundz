#!/usr/bin/env bash
set -euo pipefail
# Isolated verification of the Step 3B draft. Starts a throwaway PostgreSQL 17
# cluster under /tmp; never contacts the shared database.
DIR=/tmp/step3b-pg; PORT=55433
# Resolve the real install so the server finds its own libraries.
PGBIN=$(dirname "$(readlink -f "$(command -v initdb)")"); export PATH="$PGBIN:$PATH"
if ! [ -S "$DIR/socket/.s.PGSQL.$PORT" ]; then
  rm -rf "$DIR"; mkdir -p "$DIR/socket"; chown -R nobody "$DIR"
  setpriv --reuid=nobody --clear-groups initdb -D "$DIR/data" -E UTF8 --locale=en_US.utf8 -U nobody >/dev/null
  setpriv --reuid=nobody --clear-groups pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR/socket -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
fi
PSQL=(psql -X -q -h "$DIR/socket" -p "$PORT" -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS step3b_local' -c 'CREATE DATABASE step3b_local'
DB=("${PSQL[@]}" -d step3b_local)
"${DB[@]}" -f scripts/phase12b/local-bootstrap.sql -f scripts/phase13/step3b/local-bootstrap-extra.sql
"${DB[@]}" -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql >/dev/null
"${DB[@]}" -f docs/phase12b/decision-signals.sql >/dev/null
echo "installed-before: $("${DB[@]}" -Atc "SELECT md5(prosrc) FROM pg_proc WHERE oid IN ('private_decision_engine.aggregate_scope(jsonb,text)'::regprocedure,'public.get_entity_decision_signals(uuid)'::regprocedure,'public.resolve_review_recommendation(jsonb,text,text,numeric)'::regprocedure) ORDER BY proname" | tr '\n' ' ')"
echo "== Phase 12B assertions on the CURRENT functions"
"${DB[@]}" -f scripts/phase12b/assertions.sql 2>&1 | rg -v '^psql:.*NOTICE' | tail -3
if [ -f /tmp/step3b/live.sql ]; then "${DB[@]}" -f /tmp/step3b/live.sql; "${DB[@]}" -Atc "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > /tmp/step3b/live-before.json; fi
echo "== Apply Step 3B draft in one transaction"
"${DB[@]}" -1 -f docs/phase13/step3b-migration.sql
if [ -f /tmp/step3b/live.sql ]; then "${DB[@]}" -Atc "SELECT jsonb_object_agg(id, public.get_entity_decision_signals(id)) FROM public.entities" > /tmp/step3b/live-after.json; "${DB[@]}" -c "TRUNCATE public.follows, public.review_updates, public.reviews, public.entities CASCADE"; fi
echo "== Phase 12B assertions on the NEW functions (one expectation updated, see below)"
# Intended change: a typed custom entry equal to a curated code/label ("strong_acting")
# now counts for that curated tag, so the Phase 12B fixture has 2 liked tags, not 1.
sed "s|AND jsonb_array_length(c#>'{curated,liked,tags}')=1);|AND jsonb_array_length(c#>'{curated,liked,tags}')=2 AND c#>>'{curated,liked,tags,1,id}'='strong_acting' AND c#>>'{curated,liked,tags,1,reviewers}'='4');|" scripts/phase12b/assertions.sql > "$DIR/assertions-12b.sql"
[ "$(diff scripts/phase12b/assertions.sql "$DIR/assertions-12b.sql" | rg -c '^>')" = 1 ]
"${DB[@]}" -f "$DIR/assertions-12b.sql" 2>&1 | rg -v '^psql:.*NOTICE' | tail -3
echo "== Step 3B assertions"
"${DB[@]}" -f scripts/phase13/step3b/assertions.sql 2>&1 | rg -v 'NOTICE:  PASS' | tail -15
if [ -f /tmp/step3b/live-after.json ]; then echo "== Real public data"; python3 scripts/phase13/step3b/live-parity.py compare; fi
