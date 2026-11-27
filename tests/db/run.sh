#!/usr/bin/env bash
# Applies every migration to a throwaway database and runs the checks.
# Needs a local PostgreSQL 15+ server and a superuser connection (PG* variables).
set -euo pipefail
cd "$(dirname "$0")/../.."
db="cashcompass_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$db" "$@"; }
run -f tests/db/supabase_stub.sql
for migration in supabase/migrations/*.sql; do run -f "$migration" >/dev/null; done
run -f tests/db/checks.sql 2>&1 | sed -n 's/.*NOTICE:  //p;/ERROR/p'
echo "Database checks passed."
