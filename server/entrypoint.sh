#!/bin/sh
# Container entrypoint: bring the schema and required configuration up to date,
# then start serving. Both steps are idempotent, so a restart is safe.
set -e

echo "==> Applying migrations"
alembic upgrade head

echo "==> Seeding required configuration"
python -m app.cli seed

echo "==> Pre-flight"
python -m app.cli check || echo "WARNING: configuration problems reported above"

echo "==> Starting"
exec "$@"
