#!/usr/bin/env bash
set -euo pipefail
# Requires a temporary PG17 socket at this path; no managed PG env is used.
PSQL=(psql -X -h /tmp/phase12b-pg/socket -p 55432 -U nobody -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c 'DROP DATABASE IF EXISTS phase12b_local' -c 'CREATE DATABASE phase12b_local'
"${PSQL[@]}" -d phase12b_local -f scripts/phase12b/local-bootstrap.sql
# Exact checked-in resolver definition matches the live read-only inspection.
"${PSQL[@]}" -d phase12b_local -f supabase/migrations/20260904085327_bee745e8-7656-4ad6-8d5d-9e5139d76f53.sql
"${PSQL[@]}" -d phase12b_local -f docs/phase12b/decision-signals.sql
"${PSQL[@]}" -d phase12b_local -f scripts/phase12b/assertions.sql
"${PSQL[@]}" -d phase12b_local -Atc "SELECT jsonb_agg(to_jsonb(d) ORDER BY entity_type,field,id) FROM private_decision_engine.canonical_definitions d" > /tmp/phase12b-pg/database-vocabulary.json
bun scripts/phase12b/check-database-parity.ts /tmp/phase12b-pg/database-vocabulary.json
