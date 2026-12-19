#!/usr/bin/env bash
# Apply migrations/*.sql to the local (miniflare) D1 database used by `astro dev` / `astro preview`.
# The local database file only exists after the app has handled one request that touches the DB, so
# run this after loading any /poll page once. Local-only convenience; production uses
# `cf d1 migrations apply <database-id>`. Re-running is safe: it skips if the schema is present.
set -euo pipefail
cd "$(dirname "$0")/.."
dir=.cloudflare/state/v3/d1/miniflare-D1DatabaseObject
shopt -s nullglob
applied=0
for db in "$dir"/*.sqlite; do
  [ "$(basename "$db")" = metadata.sqlite ] && continue
  if [ "$(sqlite3 "$db" "select count(*) from sqlite_master where name='polls'")" = 0 ]; then
    for f in migrations/*.sql; do sqlite3 "$db" < "$f"; done
    echo "migrated $db"; applied=1
  else
    echo "already migrated: $db"
  fi
done
[ "$applied" = 1 ] || [ -n "$(ls "$dir"/*.sqlite 2>/dev/null)" ] || { echo "no local D1 file yet: open a /poll page once, then rerun"; exit 1; }
