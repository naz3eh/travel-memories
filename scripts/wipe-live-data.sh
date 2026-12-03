#!/usr/bin/env bash
# Pre-launch wipe of the LIVE Supabase project.
# Backs up first, then deletes all non-demo user data, auth users and their
# Storage files. Keeps schema, migrations and the @demo/@sam/@maya seed.
# DO NOT RUN until told "wipe now".
#
# Required environment (values entered by the owner, never committed):
#   SUPABASE_DB_URL           postgres://postgres:[db-password]@db.<ref>.supabase.co:5432/postgres
#   SUPABASE_URL              https://<ref>.supabase.co
#   SUPABASE_SERVICE_ROLE_KEY  service-role key (bypasses RLS for Storage/Auth admin APIs)
set -euo pipefail

for var in SUPABASE_DB_URL SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY; do
  if [ -z "${!var:-}" ]; then echo "Missing $var"; exit 1; fi
done

DEMO_HANDLES="('demo','sam','maya')"
BACKUP_DIR="backups/prewipe-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "== 1/4 Backup: full pg_dump -> $BACKUP_DIR/full.dump =="
pg_dump "$SUPABASE_DB_URL" --format=custom --file="$BACKUP_DIR/full.dump"

echo "== 2/4 Backup: storage file list -> $BACKUP_DIR/storage-files.txt =="
psql "$SUPABASE_DB_URL" -At -c "select bucket_id || '/' || name from storage.objects order by 1" > "$BACKUP_DIR/storage-files.txt"
FILES_BEFORE=$(wc -l < "$BACKUP_DIR/storage-files.txt" | tr -d ' ')
PROFILES_BEFORE=$(psql "$SUPABASE_DB_URL" -At -c "select count(*) from public.profiles")

echo "== 3/4 Deleting non-demo Storage files =="
psql "$SUPABASE_DB_URL" -At -c "select distinct bucket_id from storage.objects" | while read -r bucket; do
  [ -n "$bucket" ] || continue
  while :; do
    remaining=$(psql "$SUPABASE_DB_URL" -At -c "
      select count(*) from storage.objects
      where bucket_id = '$bucket' and split_part(name, '/', 1) not in $DEMO_HANDLES")
    [ "$remaining" -eq 0 ] && break
    body=$(psql "$SUPABASE_DB_URL" -At -c "
      select jsonb_build_object('prefixes', jsonb_agg(name))::text from (
        select name from storage.objects
        where bucket_id = '$bucket' and split_part(name, '/', 1) not in $DEMO_HANDLES
        order by name limit 500) s")
    curl -fsS -X DELETE "$SUPABASE_URL/storage/v1/object/$bucket" \
      -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
      -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
      -H "Content-Type: application/json" -d "$body" > /dev/null
  done
done

echo "== 4/4 Deleting non-demo auth users and profile data =="
USER_IDS=$(psql "$SUPABASE_DB_URL" -At -c "
  select u.id from auth.users u
  where not exists (select 1 from public.profiles p where p.id = u.id and p.username in $DEMO_HANDLES)")
USERS_DELETED=0
for id in $USER_IDS; do
  curl -fsS -X DELETE "$SUPABASE_URL/auth/v1/admin/users/$id" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" > /dev/null
  USERS_DELETED=$((USERS_DELETED + 1))
done
# Auth-user deletion cascades into profiles and every profile-scoped table
# (countries, stamps, memories, flights/journeys, land borders, follows,
# handle aliases, deletion requests; leaderboard rows are computed). Remove
# any orphaned non-demo profile rows too.
psql "$SUPABASE_DB_URL" -q -c "delete from public.profiles where username not in $DEMO_HANDLES"

DEMO_LEFT=$(psql "$SUPABASE_DB_URL" -At -c "select count(*) from public.profiles where username in $DEMO_HANDLES")
PROFILES_LEFT=$(psql "$SUPABASE_DB_URL" -At -c "select count(*) from public.profiles")
USERS_LEFT=$(psql "$SUPABASE_DB_URL" -At -c "select count(*) from auth.users")
FILES_LEFT=$(psql "$SUPABASE_DB_URL" -At -c "select count(*) from storage.objects")

echo
echo "== Wipe summary =="
echo "  Backup:          $BACKUP_DIR (full.dump, storage-files.txt)"
echo "  Auth users:      $USERS_DELETED deleted, $USERS_LEFT left"
echo "  Profiles:        $((PROFILES_BEFORE - PROFILES_LEFT)) deleted, $DEMO_LEFT demo left"
echo "  Storage files:   $((FILES_BEFORE - FILES_LEFT)) deleted, $FILES_LEFT left"
[ "$DEMO_LEFT" -gt 0 ] || echo "  NOTE: no @demo/@sam/@maya profile rows found — demos are static app data; nothing to re-seed."
