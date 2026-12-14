#!/bin/sh
# Container entrypoint.
#
# Migrations and the configuration seed both run under a Postgres advisory lock,
# so starting ten replicas at once is safe: one applies the schema, the rest
# wait for it and then start serving against the current version.
set -e

echo "==> Applying migrations"
python -m app.cli migrate

echo "==> Seeding required configuration"
python -m app.cli seed

echo "==> Pre-flight"
python -m app.cli check || echo "WARNING: configuration problems reported above"

echo "==> Starting"
exec "$@"
