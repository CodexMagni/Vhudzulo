#!/bin/sh
# Proves that a backup can be restored, without touching the live database: it restores into a second database, counts, and removes it.
#   sh deploy/test-restore.sh /srv/vhudzulo-backups/20270107T160000Z.dump
set -eu
file="${1:?Give the .dump file to test}"
compose="docker compose -f deploy/compose.staging.yml --env-file .env.staging"
db="vhudzulo_restore_test"
clean() { $compose exec -T db dropdb -U vhudzulo --if-exists "$db"; }
trap clean EXIT
clean
$compose exec -T db createdb -U vhudzulo "$db"
$compose exec -T db pg_restore -U vhudzulo --exit-on-error --no-owner -d "$db" < "$file"
$compose exec -T db psql -U vhudzulo -d "$db" -c 'SELECT (SELECT count(*) FROM "User") AS people, (SELECT count(*) FROM "Property") AS listings, (SELECT count(*) FROM "AuditLog") AS audit_records, (SELECT max("createdAt") FROM "AuditLog") AS newest'
gzip -t "${file%.dump}.photos.tar.gz"
echo "The backup restores. Compare the numbers above with the live site."
