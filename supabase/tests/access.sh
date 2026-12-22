#!/bin/bash
# Proves that the public key can read the weather tables but not change them.
# Usage: SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... supabase/tests/access.sh
set -u
: "${SUPABASE_URL:?}" "${SUPABASE_PUBLISHABLE_KEY:?}"
failed=0
call() { curl -s -m 20 -o /dev/null -w '%{http_code}' -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'Content-Type: application/json' "$@"; }
rows() { curl -s -m 20 -I -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'Prefer: count=exact' "$SUPABASE_URL/rest/v1/$1?select=*" | tr -d '\r' | sed -n 's/^content-range: .*\///ip'; }
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected $3, got $2"; failed=1; fi; }

for table in forecast_runs forecasts forecast_archive analyses; do
  api="$SUPABASE_URL/rest/v1/$table"
  column=checkpoint_id; [ $table = forecast_runs ] && column=id
  before=$(rows $table)
  check "read $table" "$(call "$api?select=*&limit=1")" 200
  check "insert into $table is refused" "$(call -X POST "$api" -d '{}')" 401
  check "update $table is refused" "$(call -X PATCH "$api?$column=not.is.null" -d "{\"$column\":null}")" 401
  check "delete from $table is refused" "$(call -X DELETE "$api?$column=not.is.null")" 401
  check "$table is unchanged" "$(rows $table)" "$before"
done
check "unfinished runs are hidden" "$(curl -s -m 20 -H "apikey: $SUPABASE_PUBLISHABLE_KEY" "$SUPABASE_URL/rest/v1/forecast_runs?complete=is.false")" "[]"
exit $failed
