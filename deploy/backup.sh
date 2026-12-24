#!/bin/sh
# Saves the database and the uploaded photos. Run it from the project folder on the server, for example every night from cron:
#   sh deploy/backup.sh /srv/vhudzulo-backups
# Copy the results to a second place: a backup on the same server is lost with that server.
set -eu
umask 077
to="${1:?Give the folder to save backups in}"
at="$(date -u +%Y%m%dT%H%M%SZ)"
compose="docker compose -f deploy/compose.staging.yml --env-file .env.staging"
mkdir -p "$to"
# Written under a temporary name first, so a half-finished backup is never mistaken for a good one.
$compose exec -T db pg_dump -U vhudzulo --format=custom vhudzulo > "$to/$at.dump.part"
$compose exec -T web tar -C /data/uploads -czf - . > "$to/$at.photos.tar.gz.part"
mv "$to/$at.dump.part" "$to/$at.dump"
mv "$to/$at.photos.tar.gz.part" "$to/$at.photos.tar.gz"
echo "Saved $to/$at.dump and $to/$at.photos.tar.gz"
