#!/bin/sh
# Migrates the database of the site, production or dev, before the new version goes live: a failure stops the deployment.
# Directly, not through the connection pooler of Neon, which is only meant for short requests.
set -eu
case "${VERCEL_ENV:-}" in
  production | preview)
    export DATABASE_URL="$DATABASE_URL_UNPOOLED"
    python -m alembic upgrade head
    # Without it, the site does as well: its first visitors take it from Deezer.
    python -m scripts.prepare_featured || echo "The featured music is not ready"
    ;;
esac
