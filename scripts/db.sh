#!/usr/bin/env bash
# Starts and stops the PostgreSQL of compose.yaml.
#
#   scripts/db.sh up|down [name]      name is "dev" (default) or "test": two separate databases
#   scripts/db.sh psql [name] [...]   opens psql in the running database; further words go to psql
#
# The database opens no port. It puts its unix socket into .db/<name>, which only you can enter. The data lives in
# memory: "down" throws it away.
set -euo pipefail

usage() {
    echo "usage: scripts/db.sh up|down|psql [dev|test] [arguments of psql]" >&2
    exit 2
}

action=${1:-}
name=${2:-dev}
case $name in dev | test) ;; *) usage ;; esac

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

export DB_UID DB_GID DB_SLOT
DB_UID=$(id -u)
DB_GID=$(id -g)
DB_SLOT=$name
# The name carries a checksum of the path of this checkout: two copies of the repository do not share a container, so
# one does not replace the database of the other.
project="${COMPOSE_PROJECT_NAME:-attendance-import-api}-$name-$(printf '%s' "$ROOT" | cksum | cut -d ' ' -f 1)"

case $action in
    up)
        # A unix socket path holds 107 bytes at most.
        socket="$ROOT/.db/$name/.s.PGSQL.5432"
        if [ "${#socket}" -gt 107 ]; then
            echo "db.sh: this directory is too deep for a unix socket (${#socket} bytes, 107 at most): $socket" >&2
            exit 1
        fi
        mkdir -p "$ROOT/.db/$name"
        chmod 700 "$ROOT/.db"
        docker compose --project-name "$project" up --detach --wait db
        ;;
    down)
        docker compose --project-name "$project" down
        ;;
    psql)
        docker compose --project-name "$project" exec db psql -U app attendance "${@:3}"
        ;;
    *) usage ;;
esac
