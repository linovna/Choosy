#!/bin/sh
# Migrates the production database before the new version goes live: a failure stops the deployment.
# Directly, not through the connection pooler of Neon, which is only meant for short requests.
set -eu
if [ "${VERCEL_ENV:-}" = "production" ]; then
  DATABASE_URL="$DATABASE_URL_UNPOOLED" python -m alembic upgrade head
fi
